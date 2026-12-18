// Row types mirror the tables in supabase/migrations/0001_init.sql.

export type TaskStatus = 'todo' | 'doing' | 'blocked' | 'done'
export type ItemStatus = 'to_order' | 'ordered' | 'delivered' | 'installed'
export type Role = 'owner' | 'editor' | 'viewer'

export interface Project {
  id: string
  name: string
  client?: string | null
  location?: string | null
  start_date?: string | null
  end_date?: string | null
  budget?: number | null
  notes?: string | null
  created_by?: string
  created_at?: string
}

export interface Member {
  id?: string // local mode only
  project_id: string
  user_id: string
  role: Role
  email?: string | null
  name?: string | null
}

export interface Invite {
  id: string
  project_id: string
  email: string
  role: Exclude<Role, 'owner'>
}

export interface Task {
  id: string
  project_id: string
  title: string
  area?: string | null
  category?: string | null
  qty?: number | null
  unit?: string | null
  labour?: number | null
  assignee?: string | null
  status: TaskStatus
  progress: number
  start_date?: string | null
  due_date?: string | null
  notes?: string | null
  catalog_key?: string | null
  created_at?: string
}

export interface Item {
  id: string
  project_id: string
  task_id?: string | null
  name: string
  category?: string | null
  qty?: number | null
  unit?: string | null
  unit_price?: number | null
  supplier?: string | null
  installer?: string | null
  order_by?: string | null
  delivery?: string | null
  install?: string | null
  status: ItemStatus
  notes?: string | null
  created_at?: string
}

export interface Meeting {
  id: string
  project_id: string
  title: string
  date: string
  time?: string | null
  duration?: number | null
  location?: string | null
  notes?: string | null
  gcal_event_id?: string | null
  gcal_link?: string | null
}

export interface Comment {
  id: string
  project_id: string
  task_id: string
  body: string
  author_id?: string
  author_name?: string | null
  created_at?: string
}

export interface Person {
  id: string
  project_id: string
  name: string
  company?: string | null
  role?: string | null
  kind?: string | null
  email?: string | null
  phone?: string | null
}

export interface Budget {
  id: string
  project_id: string
  category: string
  amount: number
}

export interface PriceOverride {
  id: string
  user_id?: string
  work_key: string
  labour: number
  mats: Record<string, number>
}

export interface CustomMat { n: string; u: string; q: number; p: number }

export interface CustomWork {
  id: string
  owner_id?: string
  area: string
  sub: string
  name: string
  unit: string
  labour: number
  mats: CustomMat[]
}

export interface Tables {
  projects: Project
  project_members: Member
  project_invites: Invite
  tasks: Task
  items: Item
  meetings: Meeting
  comments: Comment
  people: Person
  budgets: Budget
  price_overrides: PriceOverride
  custom_works: CustomWork
}

export type TableName = keyof Tables
export type Data = { [K in TableName]: Tables[K][] }

export const TABLES: TableName[] = [
  'projects', 'project_members', 'project_invites', 'tasks', 'items',
  'meetings', 'comments', 'people', 'budgets', 'price_overrides', 'custom_works',
]
