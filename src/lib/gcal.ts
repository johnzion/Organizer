// Google Calendar through the Google sign-in token (scope calendar.events).
// The token comes from Supabase's Google sign-in and lasts about an hour; on 401 the user signs in again.

import type { Meeting } from './types'
import { pad2 } from './time'

const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

export class GoogleAuthError extends Error {}

export interface GEvent { id: string; title: string; date: string; time: string; location: string; link?: string }

async function call(token: string, url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers || {}) } })
  if (r.status === 401 || r.status === 403) throw new GoogleAuthError('google_auth')
  if (!r.ok) throw new Error(`Google Calendar ${r.status}`)
  return r.status === 204 ? null : r.json()
}

export async function listEvents(token: string, days = 30): Promise<GEvent[]> {
  const min = new Date(), max = new Date(Date.now() + days * 864e5)
  const q = new URLSearchParams({ timeMin: min.toISOString(), timeMax: max.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '100' })
  const j = await call(token, `${API}?${q}`)
  return (j.items || []).map((e: any) => {
    const s: string = e.start?.dateTime || e.start?.date || ''
    const allDay = /^\d{4}-\d{2}-\d{2}$/.test(s)
    const d = new Date(s)
    return {
      id: e.id,
      title: e.summary || '(χωρίς τίτλο)',
      date: allDay ? s : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
      time: allDay ? '' : `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
      location: e.location || '',
      link: e.htmlLink,
    }
  })
}

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone

function range(m: Pick<Meeting, 'date' | 'time' | 'duration'>) {
  const [h, mi] = (m.time || '09:00').split(':').map(Number)
  const [y, mo, d] = m.date.split('-').map(Number)
  const start = new Date(y, mo - 1, d, h, mi)
  const end = new Date(start.getTime() + (m.duration || 60) * 60000)
  const f = (x: Date) => `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}T${pad2(x.getHours())}:${pad2(x.getMinutes())}:00`
  return { start: f(start), end: f(end) }
}

/** Creates or updates the event; Google emails the invite to every attendee. */
export async function upsertEvent(token: string, m: Meeting, projectName: string, attendees: string[]) {
  const { start, end } = range(m)
  const body = {
    summary: m.title,
    location: m.location || undefined,
    description: [projectName, m.notes].filter(Boolean).join('\n\n'),
    start: { dateTime: start, timeZone: tz() },
    end: { dateTime: end, timeZone: tz() },
    attendees: attendees.map(email => ({ email })),
  }
  const url = m.gcal_event_id ? `${API}/${encodeURIComponent(m.gcal_event_id)}?sendUpdates=all` : `${API}?sendUpdates=all`
  const j = await call(token, url, { method: m.gcal_event_id ? 'PATCH' : 'POST', body: JSON.stringify(body) })
  return { id: j.id as string, link: j.htmlLink as string }
}

export async function deleteEvent(token: string, id: string) {
  await call(token, `${API}/${encodeURIComponent(id)}?sendUpdates=all`, { method: 'DELETE' })
}

/** Works without sign-in: opens Google Calendar with the event pre-filled. */
export function templateLink(m: Meeting, projectName: string) {
  const { start, end } = range(m)
  const c = (s: string) => s.replace(/[-:]/g, '')
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: m.title, dates: `${c(start)}/${c(end)}`,
    details: [projectName, m.notes].filter(Boolean).join('\n'), location: m.location || '',
  })
  return `https://calendar.google.com/calendar/render?${q}`
}
