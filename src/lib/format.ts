import { LOCALE } from './i18n'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Today's local date as YYYY-MM-DD (never toISOString, which is UTC). */
export const today = () => iso(new Date())

export const parseDate = (s?: string | null) => {
  if (!s) return null
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return y ? new Date(y, m - 1, d) : null
}

export const addDays = (s: string, n: number) => {
  const d = parseDate(s)!
  d.setDate(d.getDate() + n)
  return iso(d)
}

export const daysBetween = (a: string, b: string) =>
  Math.round((parseDate(b)!.getTime() - parseDate(a)!.getTime()) / 864e5)

export const fmtDate = (s?: string | null) =>
  parseDate(s)?.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) ?? ''

export const fmtDateY = (s?: string | null) =>
  parseDate(s)?.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }) ?? ''

export const fmtDateTime = (s?: string | null) =>
  s ? new Date(s).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

const EUR = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const eur = (n?: number | null) => EUR.format(Number(n) || 0)

/** Parses user input like "12,5" or "12.5". */
export const num = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export const round2 = (n: number) => Math.round(n * 100) / 100

export const initials = (name?: string | null) =>
  String(name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()

export const isLate = (date?: string | null, done?: boolean) => !!date && !done && date < today()

export const uuid = () => crypto.randomUUID()
