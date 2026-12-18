import { useStore } from '../lib/store'
import { addDays, eur, fmtDate, isLate, today } from '../lib/format'
import { plural } from '../lib/i18n'
import { projectMoney, projectProgress } from '../lib/calc'
import { Bar } from '../components/ui'
import { go } from '../lib/route'
import { projectForm } from './forms'

export function Home() {
  const { data, status } = useStore()
  const ps = data.projects
  if (status === 'loading') return <p className="sync">Φόρτωση έργων…</p>
  const newProject = () => projectForm(undefined, id => go(`/p/${id}`))

  if (!ps.length)
    return (
      <div className="home">
        <div className="lead">
          <div className="field">
            <h1>Κάθε εργοτάξιο, κάθε εργασία, σε έναν πίνακα.</h1>
            <p>Διαλέξτε εργασίες από τον κατάλογο ανακαίνισης, αναθέστε τες, παρακολουθήστε αγορές, κόστος και πρόοδο.</p>
          </div>
          <div className="info">
            <h2>Ξεκινήστε το πρώτο σας έργο</h2>
            <p className="sync">Δημιουργήστε ένα έργο και πατήστε «Από κατάλογο» για να προσθέσετε εργασίες εσωτερικών ή εξωτερικών χώρων με τα υλικά και το κόστος τους. Αν σας προσκάλεσαν σε έργο, θα εμφανιστεί εδώ μόλις συνδεθείτε με το ίδιο email.</p>
            <div className="row"><button className="pri" onClick={newProject}>Νέο έργο</button></div>
          </div>
        </div>
      </div>
    )

  const live = new Set(ps.map(p => p.id))
  const ts = data.tasks.filter(t => live.has(t.project_id))
  const avg = Math.round(ps.reduce((s, p) => s + projectProgress(data, p.id), 0) / ps.length)
  const late = ts.filter(t => isLate(t.due_date, t.status === 'done')).length
  const unassigned = ts.filter(t => !t.assignee && t.status !== 'done').length
  const pname = (id: string) => ps.find(p => p.id === id)?.name ?? ''

  const t0 = today(), t14 = addDays(t0, 14)
  const ev: { d: string; what: string; title: string; pid: string; late?: boolean }[] = []
  ts.forEach(t => { if (t.due_date && t.status !== 'done' && t.due_date <= t14) ev.push({ d: t.due_date, what: 'Προθεσμία', title: t.title + (t.assignee ? ' · ' + t.assignee : ''), pid: t.project_id, late: t.due_date < t0 }) })
  data.items.forEach(i => {
    if (!live.has(i.project_id)) return
    if (i.order_by && i.status === 'to_order' && i.order_by <= t14) ev.push({ d: i.order_by, what: 'Παραγγελία', title: i.name, pid: i.project_id, late: i.order_by < t0 })
    if (i.install && i.status !== 'installed' && i.install >= t0 && i.install <= t14) ev.push({ d: i.install, what: 'Τοποθέτηση', title: i.name, pid: i.project_id })
  })
  data.meetings.forEach(m => { if (live.has(m.project_id) && m.date >= t0 && m.date <= t14) ev.push({ d: m.date, what: 'Σύσκεψη' + (m.time ? ' ' + m.time : ''), title: m.title, pid: m.project_id }) })
  ev.sort((a, b) => a.d.localeCompare(b.d))

  return (
    <div className="home">
      <div className="lead">
        <div className="field">
          <small>Μέση πρόοδος σε {ps.length} {plural(ps.length, 'έργο', 'έργα')}</small>
          <div className="num">{avg}%</div>
          <span className="bar" style={{ background: 'rgba(0,0,0,.15)', height: 14 }}><i style={{ width: avg + '%', background: '#0b0b0b' }} /></span>
        </div>
        <div className="info">
          <h2>Επόμενες 14 ημέρες</h2>
          <div className="kpis">
            <div className="kpi"><div className="num">{ts.filter(t => t.status !== 'done').length}</div><small>ανοιχτές εργασίες</small></div>
            <div className="kpi"><div className={'num' + (late ? ' late' : '')}>{late}</div><small>εκπρόθεσμες</small></div>
            <button className="kpi" style={{ all: 'unset', cursor: 'pointer' }} onClick={() => go('/people')}>
              <div className={'num' + (unassigned ? ' late' : '')}>{unassigned}</div><small>χωρίς υπεύθυνο</small>
            </button>
          </div>
          <div>
            {ev.length ? ev.slice(0, 8).map((e, i) => (
              <div className="up" key={i}>
                <span className={'d' + (e.late ? ' late' : '')}>{fmtDate(e.d)}</span>
                <span>{e.what}: {e.title}<small>{pname(e.pid)}</small></span>
              </div>
            )) : <p className="sync">Τίποτα προγραμματισμένο τις επόμενες δύο εβδομάδες.</p>}
          </div>
        </div>
      </div>
      <div className="row"><h2>Έργα</h2><span className="sp" /><button className="ghost" onClick={newProject}>Νέο έργο</button></div>
      <div className="grid2">
        {ps.map(p => {
          const v = projectProgress(data, p.id), m = projectMoney(data, p.id)
          return (
            <a key={p.id} className="card pitem" href={`#/p/${p.id}`} style={{ textDecoration: 'none' }}>
              <h3>{p.name}</h3>
              <small>{[p.client, p.location].filter(Boolean).join(' · ')}</small>
              <small style={{ marginTop: 8 }}>Πρόοδος {v}%</small>
              <Bar pct={v} />
              <small style={{ marginTop: 6 }} className={m.over ? 'over' : ''}>Κόστος {eur(m.planned)}{m.budget ? ` από ${eur(m.budget)}` : ''}</small>
              {m.budget > 0 && <Bar pct={m.pct} over={m.over} />}
            </a>
          )
        })}
      </div>
    </div>
  )
}
