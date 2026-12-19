import { useState } from 'react'
import {
  ArrowRight, BusFront, Check, ClipboardList, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api, getErrorMessage } from '../api'
import { useAuth } from '../auth-context'

const demoEmail = 'admin@agencyflow.test'
const demoPassword = 'DemoPass2026!'
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const emailInvalid = (email.length > 0 || submitted) && !emailPattern.test(email)
  const passwordMissing = submitted && password.length === 0

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setError('')
    setNotice('')
    if (!emailPattern.test(email) || password.length === 0) return

    setBusy(true)
    try {
      const user = await signIn(email, password)
      navigate(user.role?.slug === 'super_admin' ? '/super-admin' : '/', { replace: true })
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  function fillDemo() {
    setEmail(demoEmail)
    setPassword(demoPassword)
    setSubmitted(false)
    setError('')
    setNotice('')
  }

  return (
    <main className="agency-register-page agency-login-shell">
      <div className="agency-register-card agency-login-card">
        <section className="agency-register-form-panel agency-login-form-panel" aria-labelledby="login-title">
          <Link to="/login" className="agency-register-brand" aria-label="AgencyFlow">
            <span className="agency-register-brand-mark"><BusFront size={19} /></span>
            <span>Agency<span>Flow</span></span>
          </Link>

          <header className="agency-register-header">
            <p className="agency-register-eyebrow">ESPACE AGENCE</p>
            <h1 id="login-title">Ravi de vous revoir</h1>
            <p>Connectez-vous pour suivre les opérations de votre agence.</p>
          </header>

          {error && <div className="agency-register-alert" role="alert">{error}</div>}
          {notice && <div className="agency-login-notice" role="status">{notice}</div>}

          <form className="agency-login-form" noValidate onSubmit={(event) => void submit(event)}>
            <label className="field">
              <span>Adresse e-mail</span>
              <div className="input-icon">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setError('')
                    setNotice('')
                  }}
                  placeholder="vous@agence.com"
                  className={emailInvalid ? 'is-invalid' : ''}
                  aria-invalid={emailInvalid}
                  aria-describedby={emailInvalid ? 'login-email-hint' : undefined}
                />
              </div>
              {emailInvalid && <p className="agency-login-hint" id="login-email-hint">Adresse e-mail invalide.</p>}
            </label>

            <label className="field">
              <span>Mot de passe</span>
              <div className="input-icon agency-login-password-wrap">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="login-password"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setError('')
                    setNotice('')
                  }}
                  placeholder="••••••••"
                  className={passwordMissing ? 'is-invalid' : ''}
                  aria-invalid={passwordMissing}
                  aria-describedby={passwordMissing ? 'login-password-hint' : undefined}
                />
                <button
                  className="agency-login-password-toggle"
                  type="button"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  aria-label={passwordVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-pressed={passwordVisible}
                >
                  {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {passwordMissing && <p className="agency-login-hint" id="login-password-hint">Veuillez renseigner votre mot de passe.</p>}
            </label>

            <div className="agency-login-options">
              <button
                type="button"
                onClick={async () => {
                  setError('')
                  if (!email.trim()) {
                    setSubmitted(true)
                    setNotice('Saisissez votre adresse e-mail avant de demander une réinitialisation.')
                    return
                  }
                  try {
                    await api.post('/auth/forgot-password', { email: email.trim() })
                    setNotice('Si ce compte existe, un lien de réinitialisation a été envoyé.')
                  } catch (reason) {
                    setError(getErrorMessage(reason))
                  }
                }}
              >
                Mot de passe oublié ?
              </button>
            </div>

            <button className="agency-register-submit agency-login-submit" type="submit" disabled={busy}>
              {busy ? 'Connexion en cours…' : <>Se connecter <ArrowRight size={17} /></>}
            </button>
          </form>

          <p className="agency-register-login">Vous n’avez pas encore d’espace ? <Link to="/register">Créer une agence</Link></p>

          <div className="agency-login-demo">
            <span className="agency-login-demo-icon"><ShieldCheck size={17} /></span>
            <span className="agency-login-demo-copy">
              <strong>Compte de démonstration</strong>
              <span>{demoEmail}</span>
              <span>
                <button type="button" onClick={fillDemo}>Remplir les identifiants</button>
                <span className="agency-login-demo-hint"> · accès de démonstration</span>
              </span>
            </span>
          </div>
        </section>

        <aside className="agency-register-aside agency-login-aside" aria-label="Fonctionnalités AgencyFlow">
          <div className="agency-register-aside-top">
            <span className="agency-register-aside-symbol"><BusFront size={22} /></span>
            <span>Gestion du transport interurbain</span>
          </div>
          <div className="agency-register-aside-content">
            <p className="agency-register-aside-kicker">VOTRE AGENCE, EN UN SEUL ESPACE</p>
            <h2>Les opérations<br />sous contrôle.</h2>
            <p className="agency-register-aside-intro">Retrouvez l’essentiel de votre activité et prenez vos décisions en toute clarté.</p>
            <ul className="agency-register-benefits">
              <li>
                <span className="agency-register-benefit-icon"><BusFront size={17} /></span>
                <span><strong>Voyages et flotte</strong><small>Départs, véhicules et chauffeurs.</small></span>
                <Check className="agency-register-benefit-check" size={16} aria-hidden="true" />
              </li>
              <li>
                <span className="agency-register-benefit-icon"><ClipboardList size={17} /></span>
                <span><strong>Réservations</strong><small>Billets et passagers au même endroit.</small></span>
                <Check className="agency-register-benefit-check" size={16} aria-hidden="true" />
              </li>
              <li>
                <span className="agency-register-benefit-icon"><Users size={17} /></span>
                <span><strong>Équipe agence</strong><small>Un accès adapté à chaque rôle.</small></span>
                <Check className="agency-register-benefit-check" size={16} aria-hidden="true" />
              </li>
            </ul>
          </div>
          <div className="agency-register-aside-footer">
            <ShieldCheck size={17} />
            <span>Un espace dédié aux opérations de votre agence.</span>
          </div>
        </aside>
      </div>
    </main>
  )
}
