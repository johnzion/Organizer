import { useState } from 'react'
import { Logo } from '../components/Icon'
import { GOOGLE_SCOPES, supabase } from '../lib/supabase'

export function signInWithGoogle() {
  return supabase!.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname,
      scopes: GOOGLE_SCOPES,
      queryParams: { access_type: 'offline', prompt: 'consent' },
    },
  })
}

export function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState('')

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
    if (error) setErr(error.message)
    else setSent(true)
  }

  return (
    <div className="login">
      <div className="box">
        <div className="row"><Logo size={36} /><h1 style={{ fontSize: 28 }}>Οργάνωση Έργων</h1></div>
        <p style={{ margin: 0 }}>Εργασίες, υλικά, κόστος και πρόοδος για κάθε εργοτάξιο, μαζί με την ομάδα σας.</p>
        <button className="pri" onClick={() => signInWithGoogle()}>Σύνδεση με Google</button>
        <p className="sync" style={{ margin: 0, color: '#62625f' }}>Με Google συνδέεται και το ημερολόγιό σας για τις συσκέψεις.</p>
        <hr style={{ border: 0, borderTop: '1px solid #e3e3e0', width: '100%' }} />
        {sent ? (
          <p style={{ margin: 0 }}>Σας στείλαμε σύνδεσμο στο <b>{email}</b>. Ανοίξτε τον από αυτή τη συσκευή.</p>
        ) : (
          <form onSubmit={sendLink} style={{ display: 'grid', gap: 10 }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>Ή με email
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="onoma@etaireia.gr" autoComplete="email" />
            </label>
            <button className="ghost">Αποστολή συνδέσμου</button>
          </form>
        )}
        {err && <p className="err">{err}</p>}
      </div>
    </div>
  )
}
