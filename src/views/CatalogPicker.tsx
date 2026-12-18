// Full-screen picker: choose renovation jobs, set quantities and prices, add them with their materials.
import { useMemo, useState } from 'react'
import { CATALOG, INDOOR, OUTDOOR, jobKey, type CatalogJob } from '../lib/catalog'
import { getState, save, useStore } from '../lib/store'
import { eur, num, round2 } from '../lib/format'
import { plural } from '../lib/i18n'
import { Icon } from '../components/Icon'
import { fail, toast } from '../components/ui'
import { allNames, warnBudget } from './forms'
import { go } from '../lib/route'

interface Job { key: string; area: string; sub: string; job: CatalogJob; custom?: boolean }
interface Sel { on: boolean; qty: string; labour: string; mats: { on: boolean; price: string }[]; job: Job }

function useJobs() {
  const { data } = useStore()
  return useMemo(() => {
    const list: Job[] = []
    for (const area of [INDOOR, OUTDOOR])
      for (const [sub, jobs] of Object.entries(CATALOG[area])) jobs.forEach((job, i) => list.push({ key: jobKey(area, sub, i), area, sub, job }))
    for (const c of data.custom_works)
      list.push({ key: 'c-' + c.id, area: c.area, sub: c.sub, custom: true, job: [c.name, c.unit, num(c.labour), (c.mats || []).map(m => [m.n, m.u, num(m.q), num(m.p)])] })
    return list
  }, [data.custom_works])
}

const cost = (s: Sel) => {
  const q = num(s.qty)
  const lab = q * num(s.labour)
  const mat = s.job.job[3].reduce((t, m, i) => t + (s.mats[i].on ? q * m[2] * num(s.mats[i].price) : 0), 0)
  return { lab, mat, tot: lab + mat }
}

export function CatalogPicker({ pid, onClose }: { pid: string; onClose: () => void }) {
  const jobs = useJobs()
  const { data } = useStore()
  const [area, setArea] = useState(INDOOR)
  const subs = [...new Set(jobs.filter(j => j.area === area).map(j => j.sub))]
  const [sub, setSub] = useState(subs[0])
  const curSub = subs.includes(sub) ? sub : subs[0]
  const [sel, setSel] = useState<Record<string, Sel>>({})
  const [assignee, setAssignee] = useState('')
  const [custom, setCustom] = useState(false)
  const [busy, setBusy] = useState(false)

  const selFor = (j: Job): Sel => {
    if (sel[j.key]) return sel[j.key]
    const ov = data.price_overrides.find(p => p.work_key === j.key)
    return { on: false, qty: '', labour: String(ov?.labour ?? j.job[2]), mats: j.job[3].map(m => ({ on: true, price: String(ov?.mats?.[m[0]] ?? m[3]) })), job: j }
  }
  const patch = (j: Job, p: Partial<Sel>) => setSel(s => ({ ...s, [j.key]: { ...selFor(j), ...p } }))
  const chosen = Object.values(sel).filter(s => s.on)
  const totals = chosen.reduce((a, s) => { const c = cost(s); return { lab: a.lab + c.lab, mat: a.mat + c.mat } }, { lab: 0, mat: 0 })

  const add = async () => {
    const missing = chosen.find(s => !num(s.qty))
    if (missing) { toast(`Συμπληρώστε ποσότητα στην εργασία «${missing.job.job[0]}»`); return }
    setBusy(true)
    const who = assignee.trim() || null
    try {
      for (const s of chosen) {
        const [name, unit, , mats] = s.job.job
        const q = num(s.qty)
        const task = await save('tasks', {
          project_id: pid, title: name, area: s.job.area, category: s.job.sub, qty: q, unit, labour: num(s.labour),
          assignee: who, status: 'todo', progress: 0, catalog_key: s.job.key,
        })
        for (const [i, m] of mats.entries()) {
          if (!s.mats[i].on) continue
          await save('items', {
            project_id: pid, task_id: task!.id, name: m[0], category: s.job.sub, qty: round2(q * m[2]), unit: m[1],
            unit_price: num(s.mats[i].price), installer: who, status: 'to_order',
          })
        }
        // remember this user's prices when they differ from what was offered
        const mine = { labour: num(s.labour), mats: Object.fromEntries(mats.map((m, i) => [m[0], num(s.mats[i].price)])) }
        const ov = getState().data.price_overrides.find(p => p.work_key === s.job.key)
        const base = ov ? { labour: num(ov.labour), mats: ov.mats } : { labour: s.job.job[2], mats: Object.fromEntries(mats.map(m => [m[0], m[3]])) }
        if (JSON.stringify(mine) !== JSON.stringify({ labour: base.labour, mats: Object.fromEntries(mats.map(m => [m[0], num(base.mats[m[0]])])) }))
          await save('price_overrides', { ...(ov ?? {}), work_key: s.job.key, ...mine })
      }
      toast(`Προστέθηκαν ${chosen.length} ${plural(chosen.length, 'εργασία', 'εργασίες')} με τα υλικά τους`)
      warnBudget(pid)
      onClose()
      go(`/p/${pid}/tasks`)
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  if (custom) return <CustomJobForm area={area} sub={curSub} onDone={(a, s) => { setCustom(false); if (a) { setArea(a); setSub(s!) } }} />

  return (
    <>
      <div className="ch">
        <div className="row"><h2>Κατάλογος εργασιών</h2><span className="sp" /><button className="ghost" onClick={onClose}>Κλείσιμο</button></div>
        <div className="seg">
          {[INDOOR, OUTDOOR].map(a => <button key={a} className={area === a ? 'on' : ''} onClick={() => { setArea(a); setSub('') }}>{a}</button>)}
        </div>
        <div className="chips">
          {subs.map(s => {
            const n = chosen.filter(x => x.job.area === area && x.job.sub === s).length
            return <button key={s} className={'chip' + (curSub === s ? ' on' : '')} onClick={() => setSub(s)}>{s}{n > 0 && <small> ✓ {n}</small>}</button>
          })}
        </div>
      </div>
      <div className="cb">
        {jobs.filter(j => j.area === area && j.sub === curSub).map(j => {
          const s = selFor(j), c = cost(s), [name, unit, , mats] = j.job
          const matPerUnit = mats.reduce((a, m) => a + m[2] * m[3], 0)
          return (
            <div key={j.key} className={'work' + (s.on ? ' on' : '')}>
              <label className="wh">
                <input type="checkbox" checked={s.on} onChange={e => patch(j, { on: e.target.checked })} />
                <span style={{ flex: 1 }}>
                  <b>{name}</b>
                  <small>Εργασία {eur(num(s.labour))} ανά {unit}{mats.length > 0 && ` · υλικά περίπου ${eur(matPerUnit)} ανά ${unit}`}{j.custom && ' · δική σας'}</small>
                </span>
                {s.on && <span className="money">{eur(c.tot)}</span>}
              </label>
              {s.on && (
                <div className="wd">
                  <div className="two">
                    <label className="sync">Ποσότητα ({unit})
                      <input type="number" step="any" inputMode="decimal" placeholder="π.χ. 40" value={s.qty} autoFocus onChange={e => patch(j, { qty: e.target.value })} />
                    </label>
                    <label className="sync">Εργασία € ανά {unit}
                      <input type="number" step="any" inputMode="decimal" value={s.labour} onChange={e => patch(j, { labour: e.target.value })} />
                    </label>
                  </div>
                  {mats.length ? (
                    <>
                      <div className="sync">Υλικά που χρειάζονται, με τιμή μονάδας:</div>
                      {mats.map((m, i) => (
                        <div className="mat" key={m[0]}>
                          <input type="checkbox" checked={s.mats[i].on} aria-label={'Συμπερίληψη ' + m[0]}
                            onChange={e => patch(j, { mats: s.mats.map((x, k) => (k === i ? { ...x, on: e.target.checked } : x)) })} />
                          <span>{m[0]}</span>
                          <span className="mq">{num(s.qty) ? `${round2(num(s.qty) * m[2]).toLocaleString('el-GR')} ${m[1]}` : `${m[2].toLocaleString('el-GR')} ${m[1]} ανά ${unit}`}</span>
                          <input type="number" step="any" inputMode="decimal" value={s.mats[i].price} aria-label={`Τιμή ${m[0]} ανά ${m[1]}`}
                            onChange={e => patch(j, { mats: s.mats.map((x, k) => (k === i ? { ...x, price: e.target.value } : x)) })} />
                        </div>
                      ))}
                    </>
                  ) : <div className="sync">Χωρίς υλικά.</div>}
                  <div className="sync">Εργασία {eur(c.lab)} · Υλικά {eur(c.mat)}</div>
                </div>
              )}
            </div>
          )
        })}
        <button className="ghost" style={{ width: '100%' }} onClick={() => setCustom(true)}><Icon name="plus" />Δική μου εργασία σε «{curSub}»</button>
        <p className="sync">Οι τιμές είναι ενδεικτικές. Αλλάξτε τες και η εφαρμογή θα θυμάται τις δικές σας για την επόμενη φορά.</p>
      </div>
      <div className="cf">
        <div style={{ flex: '1 1 180px' }}>
          <b>{chosen.length} {plural(chosen.length, 'εργασία', 'εργασίες')} · {eur(totals.lab + totals.mat)}</b><br />
          <small className="sync">Εργασία {eur(totals.lab)} · Υλικά {eur(totals.mat)}</small>
        </div>
        <datalist id="dl-cat-assignee">{allNames().map(n => <option key={n} value={n} />)}</datalist>
        <input list="dl-cat-assignee" placeholder="Υπεύθυνος (προαιρετικά)" value={assignee} onChange={e => setAssignee(e.target.value)} style={{ maxWidth: 230 }} aria-label="Υπεύθυνος για τις εργασίες" autoComplete="off" />
        <button className="pri" disabled={!chosen.length || busy} onClick={add}>{busy ? 'Προσθήκη…' : 'Προσθήκη στο έργο'}</button>
      </div>
    </>
  )
}

function CustomJobForm({ area, sub, onDone }: { area: string; sub: string; onDone: (area?: string, sub?: string) => void }) {
  const [v, setV] = useState({ area, sub, name: '', unit: 'm²', labour: '', mats: '' })
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV(s => ({ ...s, [k]: e.target.value }))
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const mats = v.mats.split('\n').map(l => l.split(';').map(x => x.trim())).filter(a => a[0])
      .map(a => ({ n: a[0], u: a[1] || 'τεμ.', q: num(a[2]) || 1, p: num(a[3]) }))
    try {
      await save('custom_works', { area: v.area, sub: v.sub.trim() || 'Λοιπά', name: v.name.trim(), unit: v.unit.trim() || 'τεμ.', labour: num(v.labour), mats })
      toast('Η εργασία μπήκε στον κατάλογό σας')
      onDone(v.area, v.sub.trim() || 'Λοιπά')
    } catch (err) { fail(err) }
  }
  return (
    <form onSubmit={submit} style={{ padding: 20, display: 'grid', gap: 12, alignContent: 'start', overflowY: 'auto' }}>
      <h2>Δική μου εργασία</h2>
      <div className="two">
        <label>Χώρος<select value={v.area} onChange={set('area')}><option>{INDOOR}</option><option>{OUTDOOR}</option></select></label>
        <label>Κατηγορία<input required value={v.sub} onChange={set('sub')} /></label>
        <label style={{ gridColumn: '1/-1' }}>Όνομα εργασίας<input required value={v.name} onChange={set('name')} autoFocus /></label>
        <label>Μονάδα<input value={v.unit} onChange={set('unit')} /></label>
        <label>Εργασία € ανά μονάδα<input type="number" step="any" inputMode="decimal" value={v.labour} onChange={set('labour')} /></label>
      </div>
      <label>Υλικά, ένα ανά γραμμή: όνομα; μονάδα; ποσότητα ανά μονάδα εργασίας; τιμή
        <textarea value={v.mats} onChange={set('mats')} placeholder={'Πλακίδια; m²; 1.1; 20\nΚόλλα; kg; 5; 0.5'} />
      </label>
      <div className="row"><span className="sp" /><button type="button" className="ghost" onClick={() => onDone()}>Άκυρο</button><button className="pri">Αποθήκευση στον κατάλογο</button></div>
    </form>
  )
}
