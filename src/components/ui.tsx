import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { initials } from '../lib/format'
import { TASK_STATUS } from '../lib/i18n'
import type { TaskStatus } from '../lib/types'

// ---------- toast ----------
let toastMsg = ''
const toastSubs = new Set<() => void>()
let toastTimer: ReturnType<typeof setTimeout> | undefined
export function toast(msg: string) {
  toastMsg = msg
  toastSubs.forEach(f => f())
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastMsg = ''; toastSubs.forEach(f => f()) }, 3000)
}
export function Toast() {
  const msg = useSyncExternalStore(cb => (toastSubs.add(cb), () => toastSubs.delete(cb)), () => toastMsg)
  return <div className={'toast' + (msg ? ' on' : '')} role="status">{msg}</div>
}

/** Shows a readable message for a failed save. */
export function fail(e: any) {
  const m = String(e?.message || e)
  if (/row-level security|permission/i.test(m)) toast('Δεν έχετε δικαίωμα να αλλάξετε αυτό το έργο')
  else toast('Η αποθήκευση απέτυχε: ' + m)
}

// ---------- modal ----------
type Render = (close: () => void) => ReactNode
let modal: { render: Render; full?: boolean } | null = null
const modalSubs = new Set<() => void>()
export function openModal(render: Render, opts?: { full?: boolean }) {
  modal = { render, full: opts?.full }
  modalSubs.forEach(f => f())
}
export function closeModal() {
  modal = null
  modalSubs.forEach(f => f())
}
export function ModalHost() {
  const m = useSyncExternalStore(cb => (modalSubs.add(cb), () => modalSubs.delete(cb)), () => modal)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (m && !d.open) d.showModal()
    if (!m && d.open) d.close()
  }, [m])
  return (
    <dialog ref={ref} id={m?.full ? 'cat' : 'dlg'} onClose={() => modal && closeModal()} onCancel={() => closeModal()}>
      {m?.render(closeModal)}
    </dialog>
  )
}

// ---------- small pieces ----------
export const Bar = ({ pct, over, big }: { pct: number; over?: boolean; big?: boolean }) => (
  <span className={'bar' + (over ? ' overb' : '')} style={big ? { height: 14 } : undefined}>
    <i style={{ width: Math.max(0, Math.min(100, pct)) + '%' }} />
  </span>
)

export const Avatar = ({ name, large }: { name?: string | null; large?: boolean }) => (
  <span className={'av' + (large ? ' lg' : '')}>{name ? initials(name) : '?'}</span>
)

export const StatusPill = ({ s }: { s: TaskStatus }) => (
  <span className={'pill ' + ({ done: 'done', blocked: 'blocked', doing: 'prog', todo: '' } as const)[s]}>{TASK_STATUS[s]}</span>
)

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>

/** Button that asks for a second click before doing something destructive. */
export function ConfirmButton({ onConfirm, children }: { onConfirm: () => void; children: ReactNode }) {
  const [armed, setArmed] = useState(false)
  return (
    <button type="button" className="ghost" style={{ color: 'var(--red)' }} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? 'Πατήστε ξανά για διαγραφή' : children}
    </button>
  )
}
