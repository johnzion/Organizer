// One place that holds all data the signed-in user can see, keeps it live, and writes changes.
// Supabase mode: rows come from Postgres (filtered by RLS) and stay live through Realtime.
// Demo mode (no env vars): rows live in localStorage so the app can be tried without a backend.

import { useSyncExternalStore } from 'react'
import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { TABLES, type Data, type TableName, type Tables } from './types'
import { uuid } from './format'

export interface User { id: string; email: string; name: string }

export interface State {
  mode: 'supabase' | 'demo'
  status: 'signed_out' | 'loading' | 'ready' | 'error'
  user: User | null
  data: Data
  error?: string
  googleToken: string | null
}

const empty = (): Data => Object.fromEntries(TABLES.map(t => [t, []])) as unknown as Data

let state: State = {
  mode: supabase ? 'supabase' : 'demo',
  status: supabase ? 'loading' : 'ready',
  user: supabase ? null : { id: 'demo', email: 'demo@example.com', name: 'Εσείς' },
  data: empty(),
  googleToken: sessionStorage.getItem('google_token'),
}
const listeners = new Set<() => void>()
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch }
  listeners.forEach(l => l())
}
const setTable = <K extends TableName>(t: K, rows: Tables[K][]) => {
  set({ data: { ...state.data, [t]: rows } })
  if (state.mode === 'demo') saveDemo()
}

export const useStore = () =>
  useSyncExternalStore(cb => (listeners.add(cb), () => listeners.delete(cb)), () => state)
export const getState = () => state

// ---------------------------------------------------------------------------
// Local row helpers (also used to apply our own writes immediately)
// ---------------------------------------------------------------------------

const rowKey = (t: TableName, r: any) => (t === 'project_members' ? `${r.project_id}:${r.user_id}` : r.id)

function upsertLocal<K extends TableName>(t: K, row: Tables[K]) {
  const rows = state.data[t] as Tables[K][]
  const k = rowKey(t, row)
  const i = rows.findIndex(r => rowKey(t, r) === k)
  setTable(t, i < 0 ? [...rows, row] : rows.map((r, j) => (j === i ? { ...r, ...row } : r)))
}
function removeLocal(t: TableName, key: string) {
  setTable(t, (state.data[t] as any[]).filter(r => rowKey(t, r) !== key) as any)
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type Row<K extends TableName> = Tables[K]

export async function save<K extends TableName>(t: K, row: Partial<Row<K>>): Promise<Row<K> | null> {
  const full = { ...row, id: (row as any).id ?? uuid() } as Row<K>
  if (!supabase) {
    upsertLocal(t, full)
    if (t === 'projects' && !state.data.project_members.some(m => m.project_id === full.id)) {
      upsertLocal('project_members', { project_id: (full as any).id, user_id: 'demo', role: 'owner', name: 'Εσείς', email: state.user?.email })
    }
    return full
  }
  // Existing rows are updated (only the changed columns pass RLS as an UPDATE), new rows inserted.
  const exists = (state.data[t] as any[]).some(r => r.id === (full as any).id)
  const { id, created_at, created_by, ...rest } = full as any
  void created_at; void created_by
  const q = exists
    ? supabase.from(t).update(rest).eq('id', id).select().single()
    : supabase.from(t).insert(full as any).select().single()
  const { data, error } = await q
  if (error) throw error
  upsertLocal(t, data as Row<K>)
  return data as Row<K>
}

export async function update<K extends TableName>(t: K, id: string, patch: Partial<Row<K>>) {
  const cur = (state.data[t] as any[]).find(r => r.id === id)
  if (cur) upsertLocal(t, { ...cur, ...patch })
  if (!supabase) return
  const { error } = await supabase.from(t).update(patch as any).eq('id', id)
  if (error) {
    if (cur) upsertLocal(t, cur)
    throw error
  }
}

export async function remove(t: TableName, id: string) {
  removeLocal(t, id)
  if (!supabase) return
  const { error } = await supabase.from(t).delete().eq('id', id)
  if (error) throw error
}

export async function removeMember(project_id: string, user_id: string) {
  removeLocal('project_members', `${project_id}:${user_id}`)
  if (!supabase) return
  const { error } = await supabase.from('project_members').delete().match({ project_id, user_id })
  if (error) throw error
}

export async function setMemberRole(project_id: string, user_id: string, role: 'editor' | 'viewer') {
  const cur = state.data.project_members.find(m => m.project_id === project_id && m.user_id === user_id)
  if (cur) upsertLocal('project_members', { ...cur, role })
  if (!supabase) return
  const { error } = await supabase.from('project_members').update({ role }).match({ project_id, user_id })
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Demo mode persistence
// ---------------------------------------------------------------------------

const DEMO_KEY = 'site-organizer-demo-v1'
function saveDemo() {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(state.data)) } catch { /* storage full or blocked */ }
}
function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY) || '{}')
    const d = empty()
    for (const t of TABLES) if (Array.isArray(saved[t])) (d as any)[t] = saved[t]
    set({ data: d, status: 'ready' })
  } catch { set({ status: 'ready' }) }
}

// ---------------------------------------------------------------------------
// Supabase: auth, loading, realtime
// ---------------------------------------------------------------------------

let channel: RealtimeChannel | null = null

async function loadAll() {
  if (!supabase) return
  set({ status: 'loading' })
  try {
    await supabase.rpc('accept_invites')
    const results = await Promise.all(TABLES.map(t => supabase!.from(t).select('*').limit(10000)))
    const d = empty()
    results.forEach((r, i) => {
      if (r.error) throw r.error
      ;(d as any)[TABLES[i]] = r.data
    })
    set({ data: d, status: 'ready', error: undefined })
  } catch (e: any) {
    set({ status: 'error', error: e?.message || String(e) })
  }
}

function subscribe() {
  if (!supabase || channel) return
  channel = supabase.channel('all-changes')
  for (const t of TABLES) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, payload => {
      if (payload.eventType === 'DELETE') {
        removeLocal(t, rowKey(t, payload.old))
      } else {
        upsertLocal(t, payload.new as any)
        // Someone added me to a project: fetch everything so its existing rows appear.
        if (t === 'project_members' && payload.eventType === 'INSERT' && (payload.new as any).user_id === state.user?.id &&
            !state.data.projects.some(p => p.id === (payload.new as any).project_id)) loadAll()
      }
    })
  }
  channel.subscribe()
}

function onSession(session: Session | null) {
  if (!session) {
    channel?.unsubscribe(); channel = null
    set({ user: null, status: 'signed_out', data: empty() })
    return
  }
  if (session.provider_token) {
    sessionStorage.setItem('google_token', session.provider_token)
    set({ googleToken: session.provider_token })
  }
  const u = session.user
  const name = (u.user_metadata?.full_name || u.user_metadata?.name || u.email?.split('@')[0] || '') as string
  const changed = state.user?.id !== u.id
  set({ user: { id: u.id, email: u.email || '', name } })
  if (changed) { loadAll(); subscribe() }
}

export function init() {
  if (!supabase) { loadDemo(); return }
  supabase.auth.getSession().then(({ data }) => onSession(data.session))
  supabase.auth.onAuthStateChange((_e, session) => onSession(session))
}

export const reload = loadAll

export function setGoogleToken(token: string | null) {
  if (token) sessionStorage.setItem('google_token', token)
  else sessionStorage.removeItem('google_token')
  set({ googleToken: token })
}

export async function signOut() {
  setGoogleToken(null)
  if (supabase) await supabase.auth.signOut()
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export function roleIn(projectId: string) {
  const s = state
  return s.data.project_members.find(m => m.project_id === projectId && m.user_id === s.user?.id)?.role ?? null
}
export const canEdit = (projectId: string) => ['owner', 'editor'].includes(roleIn(projectId) ?? '')
export const isOwner = (projectId: string) => roleIn(projectId) === 'owner'
