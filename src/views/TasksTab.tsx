import { useState } from 'react'
import { getState, save, update, useStore } from '../lib/store'
import { eur, fmtDate, fmtDateTime, isLate } from '../lib/format'
import { AREAS, TASK_STATUS, TASK_STATUSES, plural } from '../lib/i18n'
import { byProject, itemCost, taskArea, taskCategory, taskCost, taskProgress } from '../lib/calc'
import { Avatar, Empty, StatusPill, fail, openModal } from '../components/ui'
import { Icon } from '../components/Icon'
import { fixProgress, taskForm } from './forms'
import { CatalogPicker } from './CatalogPicker'
import type { Task, TaskStatus } from '../lib/types'

const ORDER = { blocked: 0, doing: 1, todo: 2, done: 3 } as const

export function TasksTab({ pid, search, edit }: { pid: string; search: string; edit: boolean }) {
  const { data } = useStore()
  const [area, setArea] = useState('')
  const [who, setWho] = useState('')
  const all = byProject(data.tasks, pid)
  const q = search.toLowerCase()
  let ts = all.filter(t => !q || [t.title, t.category, t.assignee, t.notes].some(x => (x || '').toLowerCase().includes(q)))
  if (area) ts = ts.filter(t => taskArea(t) === area)
  if (who) ts = ts.filter(t => (who === '-' ? !t.assignee : t.assignee === who))

  const groups = new Map<string, Task[]>()
  ts.forEach(t => { const k = taskArea(t) + ' › ' + taskCategory(t); groups.set(k, [...(groups.get(k) || []), t]) })
  const keys = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'el'))
  const areas = AREAS.filter(a => all.some(t => taskArea(t) === a))
  const whos = [...new Set(all.map(t => t.assignee).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'el'))

  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <h2>Εργασίες</h2><span className="sp" />
        {edit && <button className="ghost" onClick={() => openModal(close => <CatalogPicker pid={pid} onClose={close} />, { full: true })}><Icon name="book" />Από κατάλογο</button>}
        {edit && <button className="pri" onClick={() => taskForm(pid, undefined, { area: area || AREAS[0], assignee: who && who !== '-' ? who : null })}>Νέα εργασία</button>}
      </div>
      {all.length > 0 && (
        <>
          <div className="chips">
            <button className={'chip' + (!area ? ' on' : '')} onClick={() => setArea('')}>Όλοι οι χώροι <small>{all.length}</small></button>
            {areas.map(a => <button key={a} className={'chip' + (area === a ? ' on' : '')} onClick={() => setArea(a)}>{a} <small>{all.filter(t => taskArea(t) === a).length}</small></button>)}
          </div>
          <div className="chips">
            <button className={'chip' + (!who ? ' on' : '')} onClick={() => setWho('')}>Όλοι οι υπεύθυνοι</button>
            {whos.map(w => <button key={w} className={'chip' + (who === w ? ' on' : '')} onClick={() => setWho(w)}>{w} <small>{all.filter(t => t.assignee === w && t.status !== 'done').length}</small></button>)}
            <button className={'chip' + (who === '-' ? ' on' : '')} onClick={() => setWho('-')}>Χωρίς υπεύθυνο <small>{all.filter(t => !t.assignee).length}</small></button>
          </div>
        </>
      )}
      {!ts.length ? (
        <Empty>{all.length ? 'Καμία εργασία με αυτά τα φίλτρα.' : 'Δεν υπάρχουν εργασίες. Πατήστε «Από κατάλογο» για να διαλέξετε εργασίες ανακαίνισης με κόστος και υλικά.'}</Empty>
      ) : keys.map(k => {
        const g = groups.get(k)!.sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.due_date || '9').localeCompare(b.due_date || '9'))
        const pr = Math.round(g.reduce((s, t) => s + taskProgress(t), 0) / g.length)
        const cost = g.reduce((s, t) => s + taskCost(t) + data.items.filter(i => i.task_id === t.id).reduce((x, i) => x + itemCost(i), 0), 0)
        return (
          <div key={k}>
            <div className="grp"><h3>{k}</h3><small className="sync">{pr}% · {eur(cost)}</small></div>
            <div className="list">{g.map(t => <TaskCard key={t.id} t={t} edit={edit} />)}</div>
          </div>
        )
      })}
    </>
  )
}

function TaskCard({ t, edit }: { t: Task; edit: boolean }) {
  const { data, user } = useStore()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<number | null>(null)
  const [text, setText] = useState('')
  const pr = draft ?? taskProgress(t)
  const comments = data.comments.filter(c => c.task_id === t.id).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
  const mats = data.items.filter(i => i.task_id === t.id)
  const late = isLate(t.due_date, t.status === 'done')
  const cost = taskCost(t)

  const setStatus = (s: TaskStatus) => update('tasks', t.id, { status: s, progress: s === 'done' ? 100 : t.status === 'done' ? 90 : taskProgress(t) }).catch(fail)
  const commitProgress = () => {
    if (draft === null) return
    const fixed = fixProgress(t.status === 'done' ? 'doing' : t.status, draft)
    setDraft(null)
    update('tasks', t.id, fixed).catch(fail)
  }
  const post = async (e: React.FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    try { await save('comments', { project_id: t.project_id, task_id: t.id, body, author_name: getState().user?.name, created_at: new Date().toISOString() }) }
    catch (err) { fail(err); setText(body) }
  }

  return (
    <article className="card task">
      <div>
        <div className="t">{t.title}</div>
        <div className="sub">
          {t.assignee ? <span className="who"><Avatar name={t.assignee} />{t.assignee}</span>
            : edit ? <button className="link late" style={{ padding: 0, minHeight: 28 }} onClick={() => taskForm(t.project_id, t)}>Ανάθεση σε…</button> : <span>Χωρίς υπεύθυνο</span>}
          {t.qty ? <span>{t.qty} {t.unit}</span> : null}
          {cost > 0 && <span>Εργασία {eur(cost)}</span>}
          {mats.length > 0 && <span>{mats.length} {plural(mats.length, 'υλικό', 'υλικά')} {eur(mats.reduce((s, i) => s + itemCost(i), 0))}</span>}
          {t.start_date ? <span>{fmtDate(t.start_date)} έως {fmtDate(t.due_date)}</span> : t.due_date ? <span className={late ? 'late' : ''}>Έως {fmtDate(t.due_date)}</span> : null}
          {late && <span className="late">Εκπρόθεσμη</span>}
        </div>
        {t.notes && <div className="sub" style={{ marginTop: 4 }}>{t.notes}</div>}
      </div>
      <div className="row" style={{ alignItems: 'start' }}>
        {edit && (
          <>
            <select aria-label="Κατάσταση" value={t.status} onChange={e => setStatus(e.target.value as TaskStatus)} style={{ width: 'auto', minHeight: 38, padding: '4px 8px' }}>
              {TASK_STATUSES.map(s => <option key={s} value={s}>{TASK_STATUS[s]}</option>)}
            </select>
            <button className="link" onClick={() => taskForm(t.project_id, t)}>Επεξεργασία</button>
          </>
        )}
      </div>
      <div className="prog">
        <input type="range" min={0} max={100} step={5} value={pr} disabled={!edit} aria-label={'Πρόοδος: ' + t.title}
          onChange={e => setDraft(+e.target.value)} onPointerUp={commitProgress} onKeyUp={commitProgress} onBlur={commitProgress} />
        <output>{pr}%</output>
        <StatusPill s={t.status} />
      </div>
      <div className="cmts">
        <button className="link" style={{ justifySelf: 'start' }} onClick={() => setOpen(o => !o)}>
          {comments.length ? `${comments.length} ${plural(comments.length, 'σχόλιο', 'σχόλια')}` : 'Προσθήκη σχολίου'}
        </button>
        {open && (
          <>
            {comments.map(c => (
              <div className="cmt" key={c.id}>
                <b>{c.author_id === user?.id || !c.author_id ? 'Εσείς' : c.author_name || 'Μέλος'}</b> <small>{fmtDateTime(c.created_at)}</small><br />{c.body}
              </div>
            ))}
            <form className="cmtform" onSubmit={post}>
              <input value={text} onChange={e => setText(e.target.value)} placeholder="Γράψτε ένα σχόλιο" aria-label="Σχόλιο" autoFocus maxLength={4000} />
              <button className="ghost">Αποστολή</button>
            </form>
          </>
        )}
      </div>
    </article>
  )
}
