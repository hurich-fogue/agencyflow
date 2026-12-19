import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, getErrorMessage } from '../api'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const emailFromLink = useMemo(() => params.get('email') ?? '', [params])
  const token = useMemo(() => params.get('token') ?? '', [params])
  const [email, setEmail] = useState(emailFromLink)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!token) {
      setError('Ce lien de réinitialisation est invalide.')
      return
    }
    if (password !== confirmation) {
      setError('La confirmation du mot de passe ne correspond pas.')
      return
    }
    setBusy(true)
    try {
      await api.post('/auth/reset-password', { email, token, password, password_confirmation: confirmation })
      setNotice('Votre mot de passe a été réinitialisé.')
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-page">
    <section className="auth-card">
      <div className="auth-heading"><p className="eyebrow">RÉINITIALISATION SÉCURISÉE</p><h1>Nouveau mot de passe</h1></div>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      <form className="form-stack" onSubmit={(event) => void submit(event)}>
        <label className="field">Adresse e-mail<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label className="field">Nouveau mot de passe (12 caractères minimum)<input type="password" required minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <label className="field">Confirmer le mot de passe<input type="password" required minLength={12} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Réinitialisation…' : 'Réinitialiser le mot de passe'}</button>
      </form>
      <p className="auth-switch"><Link to="/login">Retour à la connexion</Link></p>
    </section>
  </main>
}
