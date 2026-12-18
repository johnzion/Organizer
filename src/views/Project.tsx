import { useStore, canEdit } from '../lib/store'
import { daysBetween, eur, fmtDateY, isLate, today } from '../lib/format'
import { byProject, installedShare, projectMoney, projectProgress } from '../lib/calc'
import { Icon, type IconName } from '../components/Icon'
import { Bar } from '../components/ui'
import { go } from '../lib/route'
import { projectForm } from './forms'
import { TasksTab } from './TasksTab'
import { ItemsTab } from './ItemsTab'
import { BudgetTab } from './BudgetTab'
import { TimelineTab } from './TimelineTab'
import { MeetingsTab } from './MeetingsTab'
import { TeamTab } from './TeamTab'

export const TABS: [key: string, label: string, icon: IconName][] = [
  ['tasks', 'Εργασίες', 'list'], ['items', 'Υλικά', 'box'], ['budget', 'Κόστος', 'euro'],
  ['timeline', 'Χρονοδιάγραμμα', 'gantt'], ['meetings', 'Συσκέψεις', 'cal'], ['team', 'Ομάδα', 'users'],
]

export function ProjectView({ id, tab, search }: { id: string; tab: string; search: string }) {
  const { data, status } = useStore()
  const p = data.projects.find(x => x.id === id)
  if (!p) return <p className="sync">{status === 'loading' ? 'Φόρτωση…' : 'Το έργο δεν βρέθηκε ή δεν έχετε πρόσβαση.'}</p>
  if (!TABS.some(t => t[0] === tab)) tab = 'tasks'

  const ts = byProject(data.tasks, id)
  const v = projectProgress(data, id), inst = installedShare(data, id), m = projectMoney(data, id)
  const done = ts.filter(t => t.status === 'done').length
  const late = ts.filter(t => isLate(t.due_date, t.status === 'done')).length
  const left = p.end_date ? daysBetween(today(), p.end_date) : null
  const edit = canEdit(id)
  const dates = p.start_date && p.end_date ? `${fmtDateY(p.start_date)} έως ${fmtDateY(p.end_date)}`
    : p.start_date ? `Έναρξη ${fmtDateY(p.start_date)}` : p.end_date ? `Παράδοση ${fmtDateY(p.end_date)}` : ''

  return (
    <>
      <section className="hero">
        <div className="field">
          <small>Συνολική πρόοδος</small>
          <div className="num">{v}%</div>
          <Bar pct={v} />
          <p style={{ margin: '10px 0 0', fontSize: 14 }}>{done} από {ts.length} εργασίες ολοκληρώθηκαν · τοποθετημένα υλικά {inst}%</p>
          <p style={{ margin: '6px 0 0', fontSize: 14, fontWeight: 600 }}>
            Κόστος {eur(m.planned)}{m.budget ? ` από ${eur(m.budget)} (${m.pct}%)` : ''}{m.over ? ' · ΥΠΕΡΒΑΣΗ' : ''}
          </p>
        </div>
        <div className="info">
          <div className="row">
            <h1>{p.name}</h1><span className="sp" />
            {edit && <button className="ghost" onClick={() => projectForm(p, undefined, () => go('/'))}>Επεξεργασία</button>}
          </div>
          <div className="meta">
            {p.client && <span>Πελάτης: {p.client}</span>}
            {p.location && <span>{p.location}</span>}
            {dates && <span>{dates}</span>}
          </div>
          <div className="kpis">
            <div className="kpi"><div className="num">{ts.length - done}</div><small>ανοιχτές εργασίες</small></div>
            <div className="kpi"><div className={'num' + (late ? ' late' : '')}>{late}</div><small>εκπρόθεσμες</small></div>
            <div className="kpi"><div className={'num' + (left !== null && left < 0 ? ' late' : '')}>{left ?? '–'}</div><small>ημέρες ως παράδοση</small></div>
          </div>
          {p.notes && <p className="sync" style={{ margin: 0 }}>{p.notes}</p>}
          {!edit && <p className="note" style={{ margin: 0 }}>Έχετε πρόσβαση μόνο για προβολή και σχόλια.</p>}
        </div>
      </section>
      <nav className="tabs" role="tablist">
        {TABS.map(([k, l, i]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { window.location.hash = `/p/${id}/${k}` }}>
            <Icon name={i} />{l}
          </button>
        ))}
      </nav>
      {tab === 'tasks' && <TasksTab pid={id} search={search} edit={edit} />}
      {tab === 'items' && <ItemsTab pid={id} search={search} edit={edit} />}
      {tab === 'budget' && <BudgetTab pid={id} edit={edit} />}
      {tab === 'timeline' && <TimelineTab pid={id} />}
      {tab === 'meetings' && <MeetingsTab pid={id} edit={edit} />}
      {tab === 'team' && <TeamTab pid={id} search={search} edit={edit} />}
    </>
  )
}
