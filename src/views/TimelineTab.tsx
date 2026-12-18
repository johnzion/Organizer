import { useStore } from '../lib/store'
import { addDays, daysBetween, fmtDate, today } from '../lib/format'
import { byProject, taskProgress } from '../lib/calc'
import { Empty } from '../components/ui'

export function TimelineTab({ pid }: { pid: string }) {
  const { data } = useStore()
  const p = data.projects.find(x => x.id === pid)!
  const ts = byProject(data.tasks, pid).filter(t => t.start_date || t.due_date)
  const is = byProject(data.items, pid).filter(i => i.order_by || i.delivery || i.install)
  const ms = byProject(data.meetings, pid).filter(m => m.date)
  if (!ts.length && !is.length && !ms.length) return <Empty>Βάλτε ημερομηνίες σε εργασίες, υλικά ή συσκέψεις για να δείτε το χρονοδιάγραμμα.</Empty>

  const ds = [p.start_date, p.end_date, today(), ...ts.flatMap(t => [t.start_date, t.due_date]), ...is.flatMap(i => [i.order_by, i.delivery, i.install]), ...ms.map(m => m.date)]
    .filter(Boolean).sort() as string[]
  const a = addDays(ds[0], -3), b = addDays(ds[ds.length - 1], 3), span = Math.max(1, daysBetween(a, b))
  const x = (d: string) => Math.max(0, Math.min(100, (daysBetween(a, d) / span) * 100))
  const step = span > 240 ? 30 : span > 90 ? 14 : span > 30 ? 7 : 2
  const ticks: string[] = []
  for (let d = a; d <= b; d = addDays(d, step)) ticks.push(d)
  const Today = () => <span className="today" style={{ left: x(today()) + '%' }} title="Σήμερα" />
  const sorted = [...ts].sort((u, v) => (u.start_date || u.due_date)!.localeCompare((v.start_date || v.due_date)!))

  return (
    <>
      <h2 style={{ marginBottom: 12 }}>Χρονοδιάγραμμα</h2>
      <div className="scroll">
        <div className="gantt" style={{ minWidth: 560 }}>
          <div className="grow"><span /><div className="ghead">{ticks.map(d => <span key={d} style={{ left: x(d) + '%' }}>{fmtDate(d)}</span>)}</div></div>
          {sorted.length > 0 && <div className="gsec">Εργασίες</div>}
          {sorted.map(t => {
            const s = (t.start_date || t.due_date)!, e = (t.due_date || t.start_date)!
            const l = x(s), w = Math.max(1.2, x(e) - l)
            return (
              <div className="grow" key={t.id}>
                <span className="lab" title={t.title}>{t.title}{t.assignee && <small className="sync"> {t.assignee}</small>}</span>
                <div className="track"><Today />
                  <span className={'gb' + (t.status === 'blocked' ? ' blocked' : '')} style={{ left: l + '%', width: w + '%' }} title={`${t.title}: ${taskProgress(t)}%, ${fmtDate(s)} έως ${fmtDate(e)}`}>
                    <i style={{ width: taskProgress(t) + '%' }} />
                  </span>
                </div>
              </div>
            )
          })}
          {is.length > 0 && <div className="gsec">Υλικά</div>}
          {is.map(i => (
            <div className="grow" key={i.id}>
              <span className="lab" title={i.name}>{i.name}</span>
              <div className="track"><Today />
                {i.order_by && <span className="dot" style={{ left: x(i.order_by) + '%', background: 'transparent', border: '2px solid var(--ink)' }} title={'Παραγγελία έως ' + fmtDate(i.order_by)} />}
                {i.delivery && <span className="dot" style={{ left: x(i.delivery) + '%' }} title={'Παράδοση ' + fmtDate(i.delivery)} />}
                {i.install && <span className="dot inst" style={{ left: x(i.install) + '%' }} title={'Τοποθέτηση ' + fmtDate(i.install)} />}
              </div>
            </div>
          ))}
          {ms.length > 0 && (
            <>
              <div className="gsec">Συσκέψεις</div>
              <div className="grow"><span className="lab">Συσκέψεις</span>
                <div className="track"><Today />{ms.map(m => <span key={m.id} className="dot meet" style={{ left: x(m.date) + '%' }} title={`${m.title} ${fmtDate(m.date)} ${m.time || ''}`} />)}</div>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="legend">
        <span><i style={{ border: '1.5px solid var(--ink)' }} />Εργασία, γεμίζει με την πρόοδο</span>
        <span><i style={{ border: '2px solid var(--ink)', transform: 'rotate(45deg)' }} />Παραγγελία έως</span>
        <span><i style={{ background: 'var(--ink)', transform: 'rotate(45deg)' }} />Παράδοση</span>
        <span><i style={{ background: 'var(--green)', transform: 'rotate(45deg)' }} />Τοποθέτηση</span>
        <span><i style={{ background: 'var(--amber)', borderRadius: '50%' }} />Σύσκεψη</span>
        <span><i style={{ background: 'var(--red)', width: 2 }} />Σήμερα</span>
      </div>
    </>
  )
}
