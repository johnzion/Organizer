import { useState } from 'react'
import { useStore } from '../lib/store'
import { fmtDate, isLate } from '../lib/format'
import { plural } from '../lib/i18n'
import { taskProgress } from '../lib/calc'
import { Avatar, Bar, Empty, StatusPill } from '../components/ui'
import type { Task } from '../lib/types'

const ORDER = { blocked: 0, doing: 1, todo: 2, done: 3 } as const

export function Assignments({ search }: { search: string }) {
  const { data } = useStore()
  const [onlyOpen, setOnlyOpen] = useState(true)
  const live = new Set(data.projects.map(p => p.id))
  const q = search.toLowerCase()
  let ts = data.tasks.filter(t => live.has(t.project_id) && (!q || [t.title, t.assignee, t.category].some(x => (x || '').toLowerCase().includes(q))))
  if (onlyOpen) ts = ts.filter(t => t.status !== 'done')

  const groups = new Map<string, Task[]>()
  ts.forEach(t => groups.set(t.assignee || '', [...(groups.get(t.assignee || '') || []), t]))
  const keys = [...groups.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : groups.get(b)!.length - groups.get(a)!.length || a.localeCompare(b, 'el')))
  const dir = new Map(data.people.map(p => [p.name, p]))
  const pname = (id: string) => data.projects.find(p => p.id === id)?.name ?? ''

  return (
    <>
      <h1 style={{ marginBottom: 6 }}>Αναθέσεις</h1>
      <p className="sync" style={{ margin: '0 0 12px' }}>Ποιος έχει ποια εργασία, σε όλα τα έργα. Πατήστε μια εργασία για να ανοίξει στο έργο της.</p>
      <div className="chips">
        <button className={'chip' + (onlyOpen ? ' on' : '')} onClick={() => setOnlyOpen(true)}>Μόνο ανοιχτές</button>
        <button className={'chip' + (!onlyOpen ? ' on' : '')} onClick={() => setOnlyOpen(false)}>Όλες</button>
      </div>
      {!keys.length ? <Empty>Δεν υπάρχουν εργασίες. Αναθέστε εργασίες συμπληρώνοντας «Υπεύθυνος».</Empty> : (
        <div className="grid2">
          {keys.map(k => {
            const g = groups.get(k)!.sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.due_date || '9').localeCompare(b.due_date || '9'))
            const late = g.filter(t => isLate(t.due_date, t.status === 'done')).length
            const avg = Math.round(g.reduce((s, t) => s + taskProgress(t), 0) / g.length)
            const p = dir.get(k)
            return (
              <section className="card person" key={k || '-'}>
                <div className="head">
                  <Avatar name={k} large />
                  <div style={{ flex: 1 }}>
                    <h3>{k || 'Χωρίς υπεύθυνο'}</h3>
                    <small className="sync">{[p?.role, p?.company, p?.phone].filter(Boolean).join(' · ')}</small>
                  </div>
                  <div style={{ textAlign: 'right' }}><div className="num" style={{ fontSize: 24 }}>{g.length}</div><small className="sync">{plural(g.length, 'εργασία', 'εργασίες')}</small></div>
                </div>
                <div>
                  <small className="sync">Μέση πρόοδος {avg}%{late > 0 && <span className="late"> · {late} εκπρόθεσμες</span>}</small>
                  <Bar pct={avg} />
                </div>
                <div>
                  {g.map(t => (
                    <a className="ptask" key={t.id} href={`#/p/${t.project_id}/tasks`} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <span><b style={{ fontWeight: 600 }}>{t.title}</b><br /><small>{pname(t.project_id)}</small>
                        {t.due_date && <small className={isLate(t.due_date, t.status === 'done') ? 'late' : ''}> · έως {fmtDate(t.due_date)}</small>}</span>
                      <span style={{ textAlign: 'right' }}><StatusPill s={t.status} /><br /><small>{taskProgress(t)}%</small></span>
                    </a>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
