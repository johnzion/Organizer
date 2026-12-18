import type { ItemStatus, Role, TaskStatus } from './types'

export const LOCALE = 'el-GR'

export const TASK_STATUS: Record<TaskStatus, string> = {
  todo: 'Προς εκτέλεση',
  doing: 'Σε εξέλιξη',
  blocked: 'Μπλοκαρισμένη',
  done: 'Ολοκληρώθηκε',
}
export const TASK_STATUSES = Object.keys(TASK_STATUS) as TaskStatus[]

export const ITEM_STATUS: Record<ItemStatus, string> = {
  to_order: 'Προς παραγγελία',
  ordered: 'Παραγγέλθηκε',
  delivered: 'Παραδόθηκε',
  installed: 'Τοποθετήθηκε',
}
export const ITEM_STATUSES = Object.keys(ITEM_STATUS) as ItemStatus[]

export const ROLE: Record<Role, string> = {
  owner: 'Ιδιοκτήτης',
  editor: 'Συντάκτης',
  viewer: 'Θεατής',
}

export const AREAS = ['Εσωτερικοί χώροι', 'Εξωτερικοί χώροι', 'Γενικά']
export const KINDS = ['Συνάδελφος', 'Εξωτερικός συνεργάτης', 'Προμηθευτής', 'Υπεργολάβος']

export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
