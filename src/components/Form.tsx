import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { ConfirmButton } from './ui'

export interface Field {
  k: string
  label: string
  type?: 'text' | 'number' | 'date' | 'time' | 'email' | 'tel' | 'select' | 'textarea' | 'checkbox'
  hint?: string
  options?: (string | [value: string, label: string])[]
  required?: boolean
  full?: boolean
  suggest?: string[] // shown as a datalist
}

type Values = Record<string, string>

interface Props {
  title: string
  fields: Field[]
  initial?: object
  onSave: (v: Values) => void | Promise<void>
  onDelete?: () => void
  onClose: () => void
  footer?: (v: Values) => ReactNode // live preview, e.g. cost
  submitLabel?: string
}

const toStr = (v: unknown) => (v === null || v === undefined ? '' : String(v))

export function FormDialog({ title, fields, initial = {}, onSave, onDelete, onClose, footer, submitLabel }: Props) {
  const [v, setV] = useState<Values>(() => Object.fromEntries(fields.map(f => [f.k, toStr((initial as Record<string, unknown>)[f.k])])))
  const [busy, setBusy] = useState(false)
  const lists = useMemo(() => fields.filter(f => f.suggest), [fields])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try { await onSave(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]))); onClose() }
    finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit}>
      <h2>{title}</h2>
      {lists.map(f => (
        <datalist key={f.k} id={'dl-' + f.k}>{f.suggest!.map(s => <option key={s} value={s} />)}</datalist>
      ))}
      <div className="two">
        {fields.map((f, i) => {
          const common = {
            id: 'f-' + f.k, name: f.k, value: v[f.k], required: f.required, autoFocus: i === 0,
            onChange: (e: any) => setV(s => ({ ...s, [f.k]: e.target.value })),
          }
          const style = f.full || f.type === 'textarea' || f.type === 'checkbox' ? { gridColumn: '1/-1' } : undefined
          if (f.type === 'checkbox')
            return (
              <label key={f.k} style={{ ...style, display: 'flex', gap: 10, alignItems: 'flex-start', color: 'var(--ink)' }}>
                <input type="checkbox" id={'f-' + f.k} checked={v[f.k] === 'true'} style={{ width: 22, height: 22, minHeight: 22, flex: 'none', accentColor: 'var(--green)' }}
                  onChange={e => setV(s => ({ ...s, [f.k]: e.target.checked ? 'true' : '' }))} />
                <span>{f.label}{f.hint && <small className="sync" style={{ display: 'block' }}>{f.hint}</small>}</span>
              </label>
            )
          return (
            <label key={f.k} style={style}>
              {f.label}
              {f.type === 'select' ? (
                <select {...common}>
                  {f.options!.map(o => {
                    const [val, lab] = Array.isArray(o) ? o : [o, o]
                    return <option key={val} value={val}>{lab}</option>
                  })}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea {...common} />
              ) : (
                <input {...common} type={f.type || 'text'} list={f.suggest ? 'dl-' + f.k : undefined}
                  autoComplete={f.suggest ? 'off' : undefined}
                  step={f.type === 'number' ? 'any' : undefined} inputMode={f.type === 'number' ? 'decimal' : undefined} />
              )}
            </label>
          )
        })}
      </div>
      {footer && <p className="note" style={{ margin: 0 }}>{footer(v)}</p>}
      <div className="row">
        {onDelete && <ConfirmButton onConfirm={() => { onDelete(); onClose() }}>Διαγραφή</ConfirmButton>}
        <span className="sp" />
        <button type="button" className="ghost" onClick={onClose}>Άκυρο</button>
        <button className="pri" disabled={busy}>{submitLabel || 'Αποθήκευση'}</button>
      </div>
    </form>
  )
}
