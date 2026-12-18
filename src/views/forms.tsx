// Create/edit dialogs shared by several screens.
import { FormDialog, type Field } from '../components/Form'
import { fail, openModal, toast } from '../components/ui'
import { getState, remove, save } from '../lib/store'
import { AREAS, ITEM_STATUS, ITEM_STATUSES, KINDS, TASK_STATUS, TASK_STATUSES } from '../lib/i18n'
import { eur, num, today } from '../lib/format'
import { byProject, itemCost, projectMoney, taskCost } from '../lib/calc'
import { ALL_CATEGORIES } from '../lib/catalog'
import type { Item, Project, Task, TaskStatus } from '../lib/types'

const d = () => getState().data
const nul = (s: string) => (s === '' ? null : s)
const numOrNull = (s: string) => (s === '' ? null : num(s))

export const allNames = () =>
  [...new Set([...d().people.map(p => p.name), ...d().project_members.map(m => m.name || ''), ...d().tasks.map(t => t.assignee || '')])]
    .filter(Boolean).sort((a, b) => a.localeCompare(b, 'el'))

export const allCategories = (pid: string) =>
  [...new Set([...ALL_CATEGORIES, ...d().custom_works.map(c => c.sub), ...byProject(d().budgets, pid).map(b => b.category),
    ...byProject(d().tasks, pid).map(t => t.category || ''), ...byProject(d().items, pid).map(i => i.category || ''), 'Λοιπά'])].filter(Boolean)

export function warnBudget(pid: string) {
  setTimeout(() => {
    const m = projectMoney(d(), pid)
    if (m.over) toast('Προσοχή: το κόστος ξεπερνά τον προϋπολογισμό κατά ' + eur(m.planned - m.budget))
  }, 400)
}

function costPreview(pid: string, cost: number, prev: number) {
  const m = projectMoney(d(), pid)
  const after = m.planned - prev + cost
  return (
    <>Κόστος: <b>{eur(cost)}</b>
      {m.budget ? <> · Σύνολο έργου μετά: {eur(after)} από {eur(m.budget)}{after > m.budget && <b style={{ color: 'var(--red)' }}> · υπέρβαση</b>}</> : null}
    </>
  )
}

// ---------- project ----------
const projectFields: Field[] = [
  { k: 'name', label: 'Όνομα έργου', required: true, full: true },
  { k: 'client', label: 'Πελάτης' },
  { k: 'location', label: 'Τοποθεσία' },
  { k: 'start_date', label: 'Έναρξη', type: 'date' },
  { k: 'end_date', label: 'Παράδοση', type: 'date' },
  { k: 'budget', label: 'Προϋπολογισμός (€)', type: 'number' },
  { k: 'notes', label: 'Σημειώσεις', type: 'textarea' },
]

export function projectForm(p?: Project, onCreated?: (id: string) => void, onDeleted?: () => void) {
  openModal(close => (
    <FormDialog title={p ? 'Επεξεργασία έργου' : 'Νέο έργο'} fields={projectFields} initial={p ?? { start_date: today() }} onClose={close}
      onSave={async v => {
        try {
          const row = await save('projects', { ...(p ?? {}), name: v.name, client: nul(v.client), location: nul(v.location), start_date: nul(v.start_date),
            end_date: nul(v.end_date), budget: numOrNull(v.budget), notes: nul(v.notes) })
          if (!p && row) onCreated?.(row.id)
        } catch (e) { fail(e) }
      }}
      onDelete={p ? () => { remove('projects', p.id).then(onDeleted).catch(fail) } : undefined} />
  ))
}

// ---------- task ----------
export function fixProgress(status: TaskStatus, progress: number): { status: TaskStatus; progress: number } {
  progress = Math.max(0, Math.min(100, Math.round(progress)))
  if (status === 'done') return { status, progress: 100 }
  if (progress === 100) return { status: 'done', progress }
  if (progress > 0 && status === 'todo') return { status: 'doing', progress }
  return { status, progress }
}

export function taskForm(pid: string, t?: Task, defaults: Partial<Task> = {}) {
  const fields: Field[] = [
    { k: 'title', label: 'Εργασία', required: true, full: true },
    { k: 'assignee', label: 'Υπεύθυνος (ποιος την κάνει)', full: true, suggest: allNames() },
    { k: 'area', label: 'Χώρος', type: 'select', options: AREAS },
    { k: 'category', label: 'Κατηγορία', suggest: allCategories(pid) },
    { k: 'qty', label: 'Ποσότητα', type: 'number' },
    { k: 'unit', label: 'Μονάδα' },
    { k: 'labour', label: 'Τιμή εργασίας ανά μονάδα (€)', type: 'number' },
    { k: 'status', label: 'Κατάσταση', type: 'select', options: TASK_STATUSES.map(s => [s, TASK_STATUS[s]]) },
    { k: 'start_date', label: 'Έναρξη', type: 'date' },
    { k: 'due_date', label: 'Προθεσμία', type: 'date' },
    { k: 'progress', label: 'Πρόοδος %', type: 'number' },
    { k: 'notes', label: 'Λεπτομέρειες', type: 'textarea' },
  ]
  const initial = t ?? { area: AREAS[0], status: 'todo', progress: 0, ...defaults }
  openModal(close => (
    <FormDialog title={t ? 'Επεξεργασία εργασίας' : 'Νέα εργασία'} fields={fields} initial={initial} onClose={close}
      footer={v => costPreview(pid, taskCost({ qty: num(v.qty) || null, labour: num(v.labour) }), t ? taskCost(t) : 0)}
      onSave={async v => {
        try {
          await save('tasks', {
            ...(t ?? {}), project_id: pid, title: v.title, assignee: nul(v.assignee), area: nul(v.area), category: nul(v.category),
            qty: numOrNull(v.qty), unit: nul(v.unit), labour: numOrNull(v.labour), start_date: nul(v.start_date), due_date: nul(v.due_date),
            notes: nul(v.notes), ...fixProgress(v.status as TaskStatus, num(v.progress)),
          })
          warnBudget(pid)
        } catch (e) { fail(e) }
      }}
      onDelete={t ? () => {
        // materials not yet ordered go with the task; ordered ones stay on the materials list
        d().items.filter(i => i.task_id === t.id && i.status === 'to_order').forEach(i => remove('items', i.id).catch(fail))
        remove('tasks', t.id).catch(fail)
      } : undefined} />
  ))
}

// ---------- item ----------
export function itemForm(pid: string, i?: Item) {
  const fields: Field[] = [
    { k: 'name', label: 'Υλικό ή αγορά', required: true, full: true },
    { k: 'category', label: 'Κατηγορία', suggest: allCategories(pid) },
    { k: 'qty', label: 'Ποσότητα', type: 'number' },
    { k: 'unit', label: 'Μονάδα' },
    { k: 'unit_price', label: 'Τιμή μονάδας (€)', type: 'number' },
    { k: 'supplier', label: 'Προμηθευτής', suggest: allNames() },
    { k: 'installer', label: 'Τοποθετεί', suggest: allNames() },
    { k: 'order_by', label: 'Παραγγελία έως', type: 'date' },
    { k: 'delivery', label: 'Παράδοση', type: 'date' },
    { k: 'install', label: 'Τοποθέτηση', type: 'date' },
    { k: 'status', label: 'Κατάσταση', type: 'select', options: ITEM_STATUSES.map(s => [s, ITEM_STATUS[s]]) },
    { k: 'notes', label: 'Σημειώσεις', type: 'textarea' },
  ]
  openModal(close => (
    <FormDialog title={i ? 'Επεξεργασία υλικού' : 'Νέο υλικό'} fields={fields} initial={i ?? { category: 'Λοιπά', status: 'to_order' }} onClose={close}
      footer={v => costPreview(pid, itemCost({ qty: num(v.qty) || null, unit_price: num(v.unit_price) }), i ? itemCost(i) : 0)}
      onSave={async v => {
        try {
          await save('items', {
            ...(i ?? {}), project_id: pid, name: v.name, category: v.category || 'Λοιπά', qty: numOrNull(v.qty), unit: nul(v.unit),
            unit_price: numOrNull(v.unit_price), supplier: nul(v.supplier), installer: nul(v.installer), order_by: nul(v.order_by),
            delivery: nul(v.delivery), install: nul(v.install), status: v.status as Item['status'], notes: nul(v.notes),
          })
          warnBudget(pid)
        } catch (e) { fail(e) }
      }}
      onDelete={i ? () => remove('items', i.id).catch(fail) : undefined} />
  ))
}

// ---------- person (project directory) ----------
export function personForm(pid: string, id?: string) {
  const p = id ? d().people.find(x => x.id === id) : undefined
  const fields: Field[] = [
    { k: 'name', label: 'Όνομα', required: true },
    { k: 'company', label: 'Εταιρεία' },
    { k: 'role', label: 'Ειδικότητα ή ρόλος' },
    { k: 'kind', label: 'Τύπος', type: 'select', options: KINDS },
    { k: 'email', label: 'Email', type: 'email' },
    { k: 'phone', label: 'Τηλέφωνο', type: 'tel' },
  ]
  openModal(close => (
    <FormDialog title={p ? 'Επεξεργασία ατόμου' : 'Νέο άτομο'} fields={fields} initial={p ?? { kind: KINDS[0] }} onClose={close}
      onSave={async v => {
        try {
          await save('people', { ...(p ?? {}), project_id: pid, name: v.name, company: nul(v.company), role: nul(v.role), kind: nul(v.kind),
            email: nul(v.email), phone: nul(v.phone) })
        } catch (e) { fail(e) }
      }}
      onDelete={p ? () => remove('people', p.id).catch(fail) : undefined} />
  ))
}

// ---------- category budget ----------
export function budgetForm(pid: string, category?: string) {
  const b = byProject(d().budgets, pid).find(x => x.category === category)
  openModal(close => (
    <FormDialog title="Όριο κατηγορίας" initial={b ?? { category }} onClose={close}
      fields={[{ k: 'category', label: 'Κατηγορία', required: true, full: true, suggest: allCategories(pid) }, { k: 'amount', label: 'Όριο (€)', type: 'number', required: true }]}
      onSave={async v => {
        const ex = b ?? byProject(d().budgets, pid).find(x => x.category === v.category)
        try { await save('budgets', { ...(ex ?? {}), project_id: pid, category: v.category, amount: num(v.amount) }) } catch (e) { fail(e) }
      }}
      onDelete={b ? () => remove('budgets', b.id).catch(fail) : undefined} />
  ))
}
