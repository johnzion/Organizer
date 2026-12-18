import { useState } from 'react'
import { canEdit, getState, remove, save, setGoogleToken, update, useStore } from '../lib/store'
import { fmtDate, fmtDateY, today } from '../lib/format'
import { byProject } from '../lib/calc'
import { deleteEvent, GoogleAuthError, listEvents, templateLink, upsertEvent, type GEvent } from '../lib/gcal'
import { FormDialog, type Field } from '../components/Form'
import { Empty, fail, openModal, toast } from '../components/ui'
import { signInWithGoogle } from './Login'
import type { Meeting } from '../lib/types'

/** Emails of everyone on the project: directory entries and members with access, minus me. */
function teamEmails(pid: string) {
  const s = getState()
  const mine = s.user?.email?.toLowerCase()
  return [...new Set([...byProject(s.data.people, pid).map(p => p.email), ...byProject(s.data.project_members, pid).map(m => m.email)]
    .filter((e): e is string => !!e && e.toLowerCase() !== mine))]
}

function onGoogleError(e: unknown) {
  if (e instanceof GoogleAuthError) {
    setGoogleToken(null)
    toast('Η σύνδεση με το Google έληξε. Πατήστε «Σύνδεση Google Calendar» ξανά.')
  } else fail(e)
}

function meetingForm(pid: string, m?: Meeting) {
  const s = getState()
  const token = s.googleToken
  const emails = teamEmails(pid)
  const pname = s.data.projects.find(p => p.id === pid)?.name ?? ''
  const fields: Field[] = [
    { k: 'title', label: 'Σύσκεψη', required: true, full: true },
    { k: 'date', label: 'Ημερομηνία', type: 'date', required: true },
    { k: 'time', label: 'Ώρα', type: 'time' },
    { k: 'duration', label: 'Διάρκεια (λεπτά)', type: 'number' },
    { k: 'location', label: 'Τόπος' },
    { k: 'notes', label: 'Ατζέντα', type: 'textarea' },
  ]
  if (token) fields.push({
    k: 'invite', type: 'checkbox', label: m?.gcal_event_id ? 'Ενημέρωση στο Google Calendar και στους προσκεκλημένους' : 'Καταχώριση στο Google Calendar και πρόσκληση της ομάδας',
    hint: emails.length ? 'Θα σταλεί πρόσκληση σε: ' + emails.join(', ') : 'Δεν υπάρχουν email στην ομάδα του έργου. Θα μπει μόνο στο δικό σας ημερολόγιο.',
  })
  openModal(close => (
    <FormDialog title={m ? 'Επεξεργασία σύσκεψης' : 'Νέα σύσκεψη'} fields={fields} onClose={close}
      initial={m ? { ...m, invite: m.gcal_event_id ? 'true' : '' } : { date: today(), time: '09:00', duration: 60, invite: 'true' }}
      onSave={async v => {
        try {
          const row = await save('meetings', { ...(m ?? {}), project_id: pid, title: v.title, date: v.date, time: v.time || null,
            duration: Number(v.duration) || 60, location: v.location || null, notes: v.notes || null })
          if (row && token && v.invite === 'true') {
            try {
              const ev = await upsertEvent(token, row, pname, emails)
              await update('meetings', row.id, { gcal_event_id: ev.id, gcal_link: ev.link })
              toast(emails.length ? 'Η πρόσκληση στάλθηκε μέσω Google Calendar' : 'Καταχωρίστηκε στο Google Calendar')
            } catch (e) { onGoogleError(e) }
          }
        } catch (e) { fail(e) }
      }}
      onDelete={m ? () => {
        if (m.gcal_event_id && token) deleteEvent(token, m.gcal_event_id).catch(onGoogleError)
        remove('meetings', m.id).catch(fail)
      } : undefined} />
  ))
}

export function MeetingsTab({ pid, edit }: { pid: string; edit: boolean }) {
  const { data, googleToken, mode } = useStore()
  const [events, setEvents] = useState<GEvent[] | null>(null)
  const [loading, setLoading] = useState(false)
  const pname = data.projects.find(p => p.id === pid)?.name ?? ''
  const ms = byProject(data.meetings, pid).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))
  const up = ms.filter(m => m.date >= today()), past = ms.filter(m => m.date < today())

  const load = async () => {
    if (!googleToken) return
    setLoading(true)
    try { setEvents(await listEvents(googleToken)) } catch (e) { onGoogleError(e) } finally { setLoading(false) }
  }
  const importEvent = (e: GEvent) =>
    save('meetings', { project_id: pid, title: e.title, date: e.date, time: e.time || null, location: e.location || null, gcal_event_id: e.id, gcal_link: e.link || null })
      .then(() => toast('Η σύσκεψη προστέθηκε στο έργο')).catch(fail)

  const Row = ({ m }: { m: Meeting }) => (
    <div className="card">
      <div className="row">
        <div>
          <b>{m.title}</b>
          <div className="sync">{fmtDateY(m.date)}{m.time && ' · ' + m.time}{m.location && ' · ' + m.location}</div>
          {m.notes && <div className="sync">{m.notes}</div>}
        </div>
        <span className="sp" />
        {m.gcal_link ? <a href={m.gcal_link} target="_blank" rel="noopener">Άνοιγμα στο Google Calendar</a>
          : <a href={templateLink(m, pname)} target="_blank" rel="noopener">Προσθήκη στο Google Calendar</a>}
        {edit && <button className="link" onClick={() => meetingForm(pid, m)}>Επεξεργασία</button>}
      </div>
    </div>
  )

  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <h2>Συσκέψεις</h2><span className="sp" />
        {edit && <button className="pri" onClick={() => meetingForm(pid)}>Νέα σύσκεψη</button>}
      </div>
      <div className="list">{up.length ? up.map(m => <Row key={m.id} m={m} />) : <Empty>Δεν υπάρχουν προγραμματισμένες συσκέψεις.</Empty>}</div>
      {past.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary className="sync">Παλαιότερες συσκέψεις ({past.length})</summary>
          <div className="list" style={{ marginTop: 8 }}>{past.map(m => <Row key={m.id} m={m} />)}</div>
        </details>
      )}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="row">
          <h3>Το Google Calendar σας</h3><span className="sp" />
          {googleToken ? <button className="ghost" onClick={load} disabled={loading}>{events ? 'Ανανέωση' : 'Επόμενες 30 ημέρες'}</button>
            : mode === 'supabase' && <button className="ghost" onClick={() => signInWithGoogle()}>Σύνδεση Google Calendar</button>}
        </div>
        {mode === 'demo' ? <p className="sync">Στη λειτουργία επίδειξης το Google Calendar δεν είναι διαθέσιμο. Το «Προσθήκη στο Google Calendar» λειτουργεί σε κάθε σύσκεψη.</p>
          : !googleToken ? <p className="sync">Συνδεθείτε με Google για να βλέπετε τις συσκέψεις σας εδώ και να στέλνετε προσκλήσεις στην ομάδα του έργου.</p>
          : loading ? <p className="sync">Φόρτωση ημερολογίου…</p>
          : events && (events.length ? events.map(e => (
            <div className="up" key={e.id}>
              <span className="d">{fmtDate(e.date)}</span>
              <span>{e.title}<small>{e.time || 'Ολοήμερο'}{e.location && ' · ' + e.location}</small>
                {canEdit(pid) && !data.meetings.some(m => m.gcal_event_id === e.id) && <button className="link" onClick={() => importEvent(e)}>Προσθήκη σε αυτό το έργο</button>}
              </span>
            </div>
          )) : <p className="sync">Καμία εκδήλωση τις επόμενες 30 ημέρες.</p>)}
      </div>
    </>
  )
}
