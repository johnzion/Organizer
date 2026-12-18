import { useState } from 'react'
import { isOwner, remove, removeMember, save, setMemberRole, useStore } from '../lib/store'
import { ROLE } from '../lib/i18n'
import { byProject } from '../lib/calc'
import { Avatar, Empty, fail, toast } from '../components/ui'
import { personForm } from './forms'

export function TeamTab({ pid, search, edit }: { pid: string; search: string; edit: boolean }) {
  const { data, user, mode } = useStore()
  const owner = isOwner(pid)
  const members = byProject(data.project_members, pid)
  const invites = byProject(data.project_invites, pid)
  const q = search.toLowerCase()
  const people = byProject(data.people, pid).filter(p => !q || [p.name, p.company, p.role].some(x => (x || '').toLowerCase().includes(q)))
  const openTasks = (name: string) => byProject(data.tasks, pid).filter(t => t.assignee === name && t.status !== 'done').length
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'editor' | 'viewer'>('editor')
  const appLink = window.location.origin + window.location.pathname

  const invite = async (e: React.FormEvent) => {
    e.preventDefault()
    const mail = email.trim().toLowerCase()
    if (!mail) return
    if (members.some(m => m.email?.toLowerCase() === mail)) { toast('Αυτό το άτομο έχει ήδη πρόσβαση'); return }
    try {
      await save('project_invites', { project_id: pid, email: mail, role })
      setEmail('')
      toast('Η πρόσκληση καταχωρίστηκε. Στείλτε του το link της εφαρμογής.')
    } catch (err) { fail(err) }
  }

  return (
    <>
      <h2 style={{ marginBottom: 6 }}>Πρόσβαση στο έργο</h2>
      <p className="sync" style={{ margin: '0 0 12px' }}>
        <b>Συντάκτης</b>: αλλάζει εργασίες, υλικά, κόστος. <b>Θεατής</b>: βλέπει την πρόοδο και σχολιάζει, κατάλληλο για εξωτερικούς συνεργάτες και πελάτες.
      </p>
      <div className="list" style={{ marginBottom: 14 }}>
        {members.map(m => (
          <div className="card row" key={m.user_id}>
            <Avatar name={m.name || m.email} />
            <div style={{ flex: 1 }}><b>{m.name || m.email}</b>{m.user_id === user?.id && ' (εσείς)'}<br /><small className="sync">{m.email}</small></div>
            {owner && m.role !== 'owner' ? (
              <>
                <select value={m.role} aria-label="Ρόλος" style={{ width: 'auto' }} onChange={e => setMemberRole(pid, m.user_id, e.target.value as 'editor' | 'viewer').catch(fail)}>
                  <option value="editor">{ROLE.editor}</option><option value="viewer">{ROLE.viewer}</option>
                </select>
                <button className="link" onClick={() => removeMember(pid, m.user_id).catch(fail)}>Αφαίρεση</button>
              </>
            ) : <span className="pill">{ROLE[m.role]}</span>}
          </div>
        ))}
        {invites.map(i => (
          <div className="card row" key={i.id}>
            <Avatar name={i.email} />
            <div style={{ flex: 1 }}><b>{i.email}</b><br /><small className="sync">Εκκρεμεί: θα μπει μόλις συνδεθεί με αυτό το email</small></div>
            <span className="pill">{ROLE[i.role]}</span>
            {owner && <button className="link" onClick={() => remove('project_invites', i.id).catch(fail)}>Ακύρωση</button>}
          </div>
        ))}
      </div>
      {owner && (mode === 'demo' ? (
        <p className="note">Οι προσκλήσεις λειτουργούν όταν η εφαρμογή είναι συνδεδεμένη με το Supabase (δείτε το README).</p>
      ) : (
        <form className="card" onSubmit={invite} style={{ display: 'grid', gap: 10, marginBottom: 24 }}>
          <b>Πρόσκληση συνεργάτη</b>
          <div className="row">
            <input type="email" required placeholder="email@etaireia.gr" value={email} onChange={e => setEmail(e.target.value)} style={{ flex: '1 1 220px', width: 'auto' }} aria-label="Email" />
            <select value={role} onChange={e => setRole(e.target.value as 'editor' | 'viewer')} style={{ width: 'auto' }} aria-label="Ρόλος">
              <option value="editor">{ROLE.editor}</option><option value="viewer">{ROLE.viewer}</option>
            </select>
            <button className="pri">Πρόσκληση</button>
          </div>
          <small className="sync">Μετά στείλτε του το link της εφαρμογής: <b>{appLink}</b>{' '}
            <button type="button" className="link" onClick={() => navigator.clipboard.writeText(appLink).then(() => toast('Το link αντιγράφηκε'), () => {})}>Αντιγραφή</button>
          </small>
        </form>
      ))}

      <div className="row" style={{ marginBottom: 12 }}>
        <h2>Ομάδα και συνεργάτες</h2><span className="sp" />
        {edit && <button className="pri" onClick={() => personForm(pid)}>Νέο άτομο</button>}
      </div>
      <p className="sync" style={{ margin: '0 0 10px' }}>Κατάλογος ατόμων του έργου (τεχνίτες, προμηθευτές, υπεργολάβοι), ακόμη κι αν δεν χρησιμοποιούν την εφαρμογή. Τα ονόματα εμφανίζονται όταν αναθέτετε εργασίες και τα email τους μπαίνουν στις προσκλήσεις συσκέψεων.</p>
      {!people.length ? <Empty>Προσθέστε μηχανικούς, εργοδηγούς, ηλεκτρολόγους, υδραυλικούς, προμηθευτές και υπεργολάβους.</Empty> : (
        <table className="stack">
          <thead><tr><th>Όνομα</th><th>Εταιρεία</th><th>Ρόλος</th><th>Επικοινωνία</th><th>Τύπος</th><th>Ανοιχτές εργασίες</th></tr></thead>
          <tbody>
            {people.map(p => (
              <tr key={p.id} className={edit ? 'click' : ''} onClick={() => edit && personForm(pid, p.id)}>
                <td data-l="Όνομα"><span className="who"><Avatar name={p.name} />{p.name}</span></td>
                <td data-l="Εταιρεία">{p.company}</td>
                <td data-l="Ρόλος">{p.role}</td>
                <td data-l="Επικοινωνία">{[p.email, p.phone].filter(Boolean).join(' · ')}</td>
                <td data-l="Τύπος"><span className="pill">{p.kind || 'Συνάδελφος'}</span></td>
                <td data-l="Ανοιχτές εργασίες">{openTasks(p.name)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
