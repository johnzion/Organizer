import { useStore } from '../lib/store'
import { eur, fmtDate, isLate } from '../lib/format'
import { ITEM_STATUS, ITEM_STATUSES } from '../lib/i18n'
import { byProject, itemCost, projectMoney } from '../lib/calc'
import { Empty } from '../components/ui'
import { itemForm } from './forms'

export function ItemsTab({ pid, search, edit }: { pid: string; search: string; edit: boolean }) {
  const { data } = useStore()
  const all = byProject(data.items, pid)
  const q = search.toLowerCase()
  const is = all
    .filter(i => !q || [i.name, i.supplier, i.installer, i.notes, i.category].some(x => (x || '').toLowerCase().includes(q)))
    .sort((a, b) => ITEM_STATUSES.indexOf(a.status) - ITEM_STATUSES.indexOf(b.status) || (a.category || '').localeCompare(b.category || '', 'el') || (a.install || '9').localeCompare(b.install || '9'))
  const m = projectMoney(data, pid)
  const taskName = (id?: string | null) => data.tasks.find(t => t.id === id)?.title ?? ''

  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <h2>Υλικά και αγορές</h2><span className="sp" />
        {edit && <button className="pri" onClick={() => itemForm(pid)}>Νέο υλικό</button>}
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        {ITEM_STATUSES.map(s => {
          const n = all.filter(i => i.status === s).length
          return <span key={s} className={'pill' + (s === 'installed' && n ? ' done' : '')}>{ITEM_STATUS[s]} {n}</span>
        })}
        <span className="sp" /><span className="money">Υλικά {eur(m.materials)}</span>
      </div>
      {!is.length ? (
        <Empty>{q ? 'Κανένα υλικό δεν ταιριάζει με την αναζήτηση.' : 'Δεν υπάρχουν υλικά. Προστίθενται αυτόματα όταν διαλέγετε εργασίες από τον κατάλογο, ή πατήστε «Νέο υλικό».'}</Empty>
      ) : (
        <>
          <div className="scroll">
            <table className="stack">
              <thead><tr><th>Υλικό</th><th>Για εργασία</th><th>Κόστος</th><th>Προμηθευτής</th><th>Παραγγελία έως</th><th>Τοποθέτηση</th><th>Κατάσταση</th></tr></thead>
              <tbody>
                {is.map(i => (
                  <tr key={i.id} className={edit ? 'click' : ''} onClick={() => edit && itemForm(pid, i)}>
                    <td data-l="Υλικό"><b>{i.name}</b>{i.qty ? <small className="sync"> × {i.qty} {i.unit}</small> : null}<br /><small className="sync">{i.category}</small></td>
                    <td data-l="Για εργασία">{taskName(i.task_id)}</td>
                    <td data-l="Κόστος" className="money">{itemCost(i) ? eur(itemCost(i)) : ''}{i.unit_price && i.qty ? <><br /><small className="sync">{eur(i.unit_price)}/{i.unit || 'τεμ.'}</small></> : null}</td>
                    <td data-l="Προμηθευτής">{i.supplier}</td>
                    <td data-l="Παραγγελία έως" className={isLate(i.order_by, i.status !== 'to_order') ? 'late' : ''}>{fmtDate(i.order_by)}</td>
                    <td data-l="Τοποθέτηση" className={isLate(i.install, i.status === 'installed') ? 'late' : ''}>{fmtDate(i.install)}{i.installer && <><br /><small className="sync">{i.installer}</small></>}</td>
                    <td data-l="Κατάσταση"><span className={'pill' + (i.status === 'installed' ? ' done' : '')}>{ITEM_STATUS[i.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {edit && <p className="sync">Πατήστε μια γραμμή για επεξεργασία (τιμή, προμηθευτή, ημερομηνίες, κατάσταση). Οι κόκκινες ημερομηνίες είναι εκπρόθεσμες.</p>}
        </>
      )}
    </>
  )
}
