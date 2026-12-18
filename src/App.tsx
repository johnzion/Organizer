import { useState } from 'react'
import { signOut, useStore, canEdit, reload } from './lib/store'
import { useRoute, go } from './lib/route'
import { projectProgress } from './lib/calc'
import { Icon, Logo } from './components/Icon'
import { Bar, ModalHost, Toast, openModal } from './components/ui'
import { Login } from './views/Login'
import { Home } from './views/Home'
import { Assignments } from './views/Assignments'
import { ProjectView } from './views/Project'
import { CatalogPicker } from './views/CatalogPicker'
import { itemForm, personForm, projectForm, taskForm } from './views/forms'

export default function App() {
  const s = useStore()
  const route = useRoute()
  const [search, setSearch] = useState('')

  if (s.mode === 'supabase' && s.status === 'signed_out') return <Login />
  if (s.mode === 'supabase' && !s.user) return <p className="sync" style={{ padding: 24 }}>Σύνδεση…</p>

  const parts = route.split('/').filter(Boolean) // ["p", id, tab] | ["people"] | []
  const view = parts[0] === 'p' ? 'project' : parts[0] === 'people' ? 'people' : 'home'
  const pid = view === 'project' ? parts[1] : ''
  const projects = [...s.data.projects].sort((a, b) => a.name.localeCompare(b.name, 'el'))
  const newProject = () => projectForm(undefined, id => go(`/p/${id}`))

  const projectSheet = () => openModal(close => (
    <form onSubmit={e => e.preventDefault()}>
      <div className="row"><h2>Έργα</h2><span className="sp" /><button type="button" className="ghost" onClick={close}>Κλείσιμο</button></div>
      <div className="sheet">
        {projects.map(p => {
          const v = projectProgress(s.data, p.id)
          return (
            <a key={p.id} className={'pitem' + (pid === p.id ? ' on' : '')} href={`#/p/${p.id}`} onClick={close} style={{ textDecoration: 'none', color: 'inherit' }}>
              {p.name}<small>{v}% ολοκλήρωση</small><Bar pct={v} />
            </a>
          )
        })}
        <button type="button" className="pri" onClick={() => { close(); newProject() }}><Icon name="plus" />Νέο έργο</button>
      </div>
    </form>
  ))

  const addSheet = () => {
    if (!pid || !canEdit(pid)) return newProject()
    const pick = (f: () => void) => () => { f() }
    openModal(close => (
      <form onSubmit={e => e.preventDefault()}>
        <div className="row"><h2>Προσθήκη στο έργο</h2><span className="sp" /><button type="button" className="ghost" onClick={close}>Κλείσιμο</button></div>
        <div className="sheet">
          <button type="button" className="pri" onClick={pick(() => openModal(c => <CatalogPicker pid={pid} onClose={c} />, { full: true }))}><Icon name="book" />Εργασίες από κατάλογο</button>
          <button type="button" onClick={pick(() => taskForm(pid))}><Icon name="list" />Νέα εργασία</button>
          <button type="button" onClick={pick(() => itemForm(pid))}><Icon name="box" />Νέο υλικό</button>
          <button type="button" onClick={pick(() => go(`/p/${pid}/meetings`))}><Icon name="cal" />Συσκέψεις</button>
          <button type="button" onClick={pick(() => personForm(pid))}><Icon name="users" />Νέο άτομο</button>
        </div>
      </form>
    ))
  }

  const syncText = s.mode === 'demo' ? 'Λειτουργία επίδειξης' : s.status === 'error' ? 'Σφάλμα σύνδεσης' : s.status === 'loading' ? 'Συγχρονισμός…' : 'Ζωντανά'

  return (
    <>
      {s.mode === 'demo' && <div className="banner">Λειτουργία επίδειξης: τα δεδομένα μένουν μόνο σε αυτόν τον browser. Συνδέστε το Supabase για κοινή χρήση (δείτε το README).</div>}
      {s.status === 'error' && <div className="banner">Δεν φορτώθηκαν τα δεδομένα: {s.error} <button className="link" onClick={reload}>Δοκιμή ξανά</button></div>}
      <header className="top">
        <a className="brand" href="#/" aria-label="Αρχική" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}><Logo /><span>Οργάνωση Έργων</span></a>
        <span className="sp" />
        <span className="sync" id="sync">{syncText}</span>
        <input className="search" type="search" placeholder="Αναζήτηση" aria-label="Αναζήτηση εργασιών, υλικών, ατόμων" value={search} onChange={e => setSearch(e.target.value)} />
        {s.mode === 'supabase' && <button className="ghost" title={'Αποσύνδεση ' + (s.user?.email ?? '')} aria-label="Αποσύνδεση" onClick={signOut} style={{ padding: '0 10px' }}><Icon name="out" /></button>}
      </header>
      <div className="wrap">
        <aside>
          <nav className="nav">
            <button className={view === 'home' ? 'on' : ''} onClick={() => go('/')}><Icon name="home" />Αρχική</button>
            <button className={view === 'people' ? 'on' : ''} onClick={() => go('/people')}><Icon name="users" />Αναθέσεις</button>
          </nav>
          <h3>Έργα</h3>
          <div className="plist">
            {projects.length ? projects.map(p => {
              const v = projectProgress(s.data, p.id)
              return (
                <a key={p.id} className={'pitem' + (pid === p.id ? ' on' : '')} href={`#/p/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  {p.name}<small>{[p.location || p.client, v + '% ολοκλήρωση'].filter(Boolean).join(' · ')}</small><Bar pct={v} />
                </a>
              )
            }) : <p className="sync">Δεν υπάρχουν έργα ακόμη.</p>}
          </div>
          <button className="pri" style={{ width: '100%' }} onClick={newProject}>Νέο έργο</button>
        </aside>
        <main>
          {view === 'home' && <Home />}
          {view === 'people' && <Assignments search={search} />}
          {view === 'project' && <ProjectView id={pid} tab={parts[2] || 'tasks'} search={search} />}
        </main>
      </div>
      <nav className="bottom" aria-label="Κύριο μενού">
        <button className={view === 'home' ? 'on' : ''} onClick={() => go('/')}><Icon name="home" />Αρχική</button>
        <button className={view === 'project' ? 'on' : ''} onClick={projectSheet}><Icon name="folder" />Έργα</button>
        <button className={view === 'people' ? 'on' : ''} onClick={() => go('/people')}><Icon name="users" />Αναθέσεις</button>
        <button className="add" onClick={addSheet}><Icon name="plus" />Προσθήκη</button>
      </nav>
      <ModalHost />
      <Toast />
    </>
  )
}
