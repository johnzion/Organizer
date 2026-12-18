import { useSyncExternalStore } from 'react'

// Hash routes: #/  #/people  #/p/<projectId>/<tab>
const read = () => window.location.hash.replace(/^#/, '') || '/'
export const useRoute = () =>
  useSyncExternalStore(cb => (addEventListener('hashchange', cb), () => removeEventListener('hashchange', cb)), read)
export const go = (path: string) => { window.location.hash = path; scrollTo({ top: 0 }) }
