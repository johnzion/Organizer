import { useStore } from '../lib/store'
import { eur, num } from '../lib/format'
import { byProject, itemCost, projectMoney, taskCategory, taskCost } from '../lib/calc'
import { Bar, Empty } from '../components/ui'
import { budgetForm, projectForm } from './forms'

export function BudgetTab({ pid, edit }: { pid: string; edit: boolean }) {
  const { data } = useStore()
  const m = projectMoney(data, pid)
  const p = data.projects.find(x => x.id === pid)!
  const items = byProject(data.items, pid), tasks = byProject(data.tasks, pid), limits = byProject(data.budgets, pid)
  const cats = [...new Set([...limits.map(b => b.category), ...tasks.map(taskCategory), ...items.map(i => i.category || 'Λοιπά')])]
  const rows = cats.map(c => {
    const lab = tasks.filter(t => taskCategory(t) === c).reduce((s, t) => s + taskCost(t), 0)
    const mat = items.filter(i => (i.category || 'Λοιπά') === c).reduce((s, i) => s + itemCost(i), 0)
    return { c, limit: num(limits.find(b => b.category === c)?.amount), lab, mat, total: lab + mat }
  }).sort((a, b) => b.total - a.total || b.limit - a.limit)
  const max = Math.max(1, ...rows.map(r => r.total))

  return (
    <>
      {m.budget ? (
        <section className="hero">
          <div className="field">
            <small>Κόστος έναντι προϋπολογισμού</small>
            <div className="num">{m.pct}%</div>
            <Bar pct={m.pct} over={m.over} />
            <p style={{ margin: '10px 0 0', fontSize: 14, fontWeight: 600 }}>{m.over ? `Υπέρβαση κατά ${eur(m.planned - m.budget)}` : `Απομένουν ${eur(m.left)}`}</p>
          </div>
          <div className="info">
            <div className="row"><h2>Προϋπολογισμός {eur(m.budget)}</h2><span className="sp" />{edit && <button className="ghost" onClick={() => projectForm(p)}>Αλλαγή</button>}</div>
            <div className="kpis">
              <div className="kpi"><div className="num">{eur(m.labour)}</div><small>εργασίες</small></div>
              <div className="kpi"><div className="num">{eur(m.materials)}</div><small>υλικά</small></div>
              <div className="kpi"><div className={'num' + (m.over ? ' late' : '')}>{eur(m.planned)}</div><small>σύνολο</small></div>
            </div>
            <p className="sync" style={{ margin: 0 }}>Κάθε εργασία ή υλικό με τιμή μετράει αμέσως εδώ. Έχουν ήδη δεσμευτεί περίπου {eur(m.committed)}: τα παραγγελμένα υλικά και η εργασία που έχει γίνει, ανάλογα με την πρόοδο.</p>
          </div>
        </section>
      ) : (
        <div className="note" style={{ marginBottom: 16 }}>
          <b>Κόστος έργου {eur(m.planned)}</b> (εργασίες {eur(m.labour)}, υλικά {eur(m.materials)}). Ορίστε συνολικό προϋπολογισμό για να βλέπετε ζωντανά αν είστε μέσα στο πλάνο.
          {edit && <div className="row" style={{ marginTop: 10 }}><button className="pri" onClick={() => projectForm(p)}>Ορισμός προϋπολογισμού</button></div>}
        </div>
      )}
      <div className="row" style={{ marginBottom: 6 }}>
        <h2>Ανά κατηγορία</h2><span className="sp" />
        {edit && <button className="ghost" onClick={() => budgetForm(pid)}>Όριο κατηγορίας</button>}
      </div>
      {!rows.length ? <Empty>Προσθέστε εργασίες από τον κατάλογο για να δείτε την ανάλυση κόστους.</Empty> : (
        <>
          {rows.map(r => {
            const over = !!r.limit && r.total > r.limit
            return (
              <div key={r.c} className="brow" role="button" tabIndex={0} onClick={() => edit && budgetForm(pid, r.c)} onKeyDown={e => e.key === 'Enter' && edit && budgetForm(pid, r.c)}>
                <span><b>{r.c}</b><br /><small className="sync">εργασία {eur(r.lab)} · υλικά {eur(r.mat)}{r.limit ? ` · όριο ${eur(r.limit)}` : ''}</small></span>
                <Bar pct={(r.total / (r.limit || max)) * 100} over={over} />
                <span className={'money' + (over ? ' over' : '')}>{eur(r.total)}</span>
              </div>
            )
          })}
          {edit && <p className="sync">Πατήστε μια κατηγορία για να βάλετε όριο. Η μπάρα γίνεται κόκκινη όταν το ξεπερνά.</p>}
        </>
      )}
    </>
  )
}
