import type { Data, Item, Task } from './types'
import { num } from './format'

export const taskProgress = (t: Task) => (t.status === 'done' ? 100 : Math.max(0, Math.min(100, t.progress || 0)))

/** Labour cost of a task: quantity × price per unit (or the price alone when there is no quantity). */
export const taskCost = (t: Pick<Task, 'qty' | 'labour'>) => {
  const q = num(t.qty), u = num(t.labour)
  return q ? q * u : u
}

export const itemCost = (i: Pick<Item, 'qty' | 'unit_price'>) => {
  const q = num(i.qty), u = num(i.unit_price)
  return q ? q * u : u
}

export const byProject = <T extends { project_id: string }>(rows: T[], pid: string) => rows.filter(r => r.project_id === pid)

export const projectProgress = (d: Data, pid: string) => {
  const ts = byProject(d.tasks, pid)
  return ts.length ? Math.round(ts.reduce((s, t) => s + taskProgress(t), 0) / ts.length) : 0
}

export const installedShare = (d: Data, pid: string) => {
  const is = byProject(d.items, pid)
  return is.length ? Math.round((is.filter(i => i.status === 'installed').length / is.length) * 100) : 0
}

export interface Money {
  budget: number
  labour: number
  materials: number
  planned: number
  committed: number
  left: number
  pct: number
  over: boolean
}

export function projectMoney(d: Data, pid: string): Money {
  const p = d.projects.find(x => x.id === pid)
  const items = byProject(d.items, pid), tasks = byProject(d.tasks, pid)
  const budget = num(p?.budget) || byProject(d.budgets, pid).reduce((s, b) => s + num(b.amount), 0)
  const materials = items.reduce((s, i) => s + itemCost(i), 0)
  const labour = tasks.reduce((s, t) => s + taskCost(t), 0)
  const planned = materials + labour
  const committed =
    items.filter(i => i.status !== 'to_order').reduce((s, i) => s + itemCost(i), 0) +
    tasks.reduce((s, t) => s + (taskCost(t) * taskProgress(t)) / 100, 0)
  return {
    budget, labour, materials, planned, committed,
    left: budget - planned,
    pct: budget ? Math.round((planned / budget) * 100) : 0,
    over: !!budget && planned > budget,
  }
}

export const taskArea = (t: Task) => t.area || 'Γενικά'
export const taskCategory = (t: Task) => t.category || 'Χωρίς κατηγορία'
