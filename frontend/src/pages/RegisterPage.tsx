import { useEffect, useState } from 'react'
import {
  ArrowRight, BusFront, Check, ClipboardList, LockKeyhole, Mail, MapPin, Phone,
  ShieldCheck, UserRound, Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth-context'
import { api, getErrorMessage } from '../api'

type Plan = { slug: string; name: string; price_xaf: number }

const benefits = [
  { icon: BusFront, title: 'Voyages et flotte', detail: 'Organisez les départs et les véhicules.' },
  { icon: ClipboardList, title: 'Réservations', detail: 'Retrouvez billets et passagers au même endroit.' },
  { icon: Users, title: 'Équipe agence', detail: 'Préparez les accès de votre équipe.' },
]

export default function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState<Plan[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [values, setValues] = useState({
    agency_name: '', agency_email: '', agency_phone: '', city: '',
    name: '', email: '', phone: '', password: '', password_confirmation: '', plan: 'starter',
  })

  useEffect(() => {
    api.get<Plan[]>('/billing/plans')
      .then(({ data }) => setPlans(data))
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
  }, [])

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
    setError('')
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signUp(values)
      navigate('/', { replace: true })
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="agency-register-page">
      <div className="agency-register-card">
        <section className="agency-register-form-panel" aria-labelledby="register-title">
          <Link to="/login" className="agency-register-brand" aria-label="AgencyFlow">
            <span className="agency-register-brand-mark"><BusFront size={19} /></span>
            <span>Agency<span>Flow</span></span>
          </Link>

          <header className="agency-register-header">
            <p className="agency-register-eyebrow">OUVRIR UN ESPACE AGENCE</p>
            <h1 id="register-title">Créez votre compte</h1>
            <p>Renseignez les informations de votre agence et de son administrateur.</p>
          </header>

          {error && <div className="agency-register-alert" role="alert">{error}</div>}

          <form className="agency-register-form" onSubmit={(event) => void submit(event)}>
            <div className="agency-register-section-heading">
              <span>01</span>
              <div><h2>Votre agence</h2><p>Les coordonnées de votre entreprise</p></div>
            </div>
            <label className="field">
              <span>Nom de l’agence</span>
              <div className="input-icon"><BusFront size={17} /><input autoComplete="organization" required value={values.agency_name} onChange={(event) => update('agency_name', event.target.value)} placeholder="Ex. Agence Express" /></div>
            </label>
            <div className="form-two-col">
              <label className="field">
                <span>E-mail de l’agence</span>
                <div className="input-icon"><Mail size={17} /><input type="email" autoComplete="email" value={values.agency_email} onChange={(event) => update('agency_email', event.target.value)} placeholder="contact@agence.com" /></div>
              </label>
              <label className="field">
                <span>Téléphone de l’agence</span>
                <div className="input-icon"><Phone size={17} /><input type="tel" autoComplete="tel" value={values.agency_phone} onChange={(event) => update('agency_phone', event.target.value)} placeholder="+237 6XX XXX XXX" /></div>
              </label>
            </div>
            <label className="field">
              <span>Ville principale</span>
              <div className="input-icon"><MapPin size={17} /><input autoComplete="address-level2" value={values.city} onChange={(event) => update('city', event.target.value)} placeholder="Douala" /></div>
            </label>

            <div className="agency-register-section-heading agency-register-section-spaced">
              <span>02</span>
              <div><h2>Administrateur principal</h2><p>La personne responsable de cet espace</p></div>
            </div>
            <div className="form-two-col">
              <label className="field">
                <span>Nom complet</span>
                <div className="input-icon"><UserRound size={17} /><input autoComplete="name" required value={values.name} onChange={(event) => update('name', event.target.value)} placeholder="Votre nom" /></div>
              </label>
              <label className="field">
                <span>Adresse e-mail</span>
                <div className="input-icon"><Mail size={17} /><input type="email" autoComplete="email" required value={values.email} onChange={(event) => update('email', event.target.value)} placeholder="vous@agence.com" /></div>
              </label>
            </div>
            <div className="form-two-col">
              <label className="field">
                <span>Mot de passe <span className="agency-register-hint">(10 caractères minimum)</span></span>
                <div className="input-icon"><LockKeyhole size={17} /><input type="password" autoComplete="new-password" minLength={10} required value={values.password} onChange={(event) => update('password', event.target.value)} /></div>
              </label>
              <label className="field">
                <span>Confirmer le mot de passe</span>
                <div className="input-icon"><LockKeyhole size={17} /><input type="password" autoComplete="new-password" minLength={10} required value={values.password_confirmation} onChange={(event) => update('password_confirmation', event.target.value)} /></div>
              </label>
            </div>

            <div className="agency-register-section-heading agency-register-section-spaced">
              <span>03</span>
              <div><h2>Votre formule</h2><p>Choisissez l’offre pour commencer</p></div>
            </div>
            <label className="field">
              <span>Abonnement</span>
              <select value={values.plan} onChange={(event) => update('plan', event.target.value)} required disabled={plans.length === 0}>
                {plans.length === 0 && <option value="">Chargement des formules…</option>}
                {plans.map((plan) => (
                  <option value={plan.slug} key={plan.slug}>
                    {plan.name} · {new Intl.NumberFormat('fr-CM').format(plan.price_xaf)} FCFA / mois
                  </option>
                ))}
              </select>
            </label>

            <button className="agency-register-submit" type="submit" disabled={busy || plans.length === 0}>
              {busy ? 'Création en cours…' : <>Créer mon espace <ArrowRight size={17} /></>}
            </button>
          </form>

          <p className="agency-register-login">Vous avez déjà un compte ? <Link to="/login">Se connecter</Link></p>
        </section>

        <aside className="agency-register-aside" aria-label="À propos d’AgencyFlow">
          <div className="agency-register-aside-top">
            <span className="agency-register-aside-symbol"><BusFront size={22} /></span>
            <span>Gestion du transport interurbain</span>
          </div>

          <div className="agency-register-aside-content">
            <p className="agency-register-aside-kicker">BIENVENUE CHEZ AGENCYFLOW</p>
            <h2>Votre activité,<br />mieux coordonnée.</h2>
            <p className="agency-register-aside-intro">Un espace dédié pour suivre les opérations de votre agence, simplement.</p>

            <ul className="agency-register-benefits">
              {benefits.map(({ icon: Icon, title, detail }) => (
                <li key={title}>
                  <span className="agency-register-benefit-icon"><Icon size={17} /></span>
                  <span><strong>{title}</strong><small>{detail}</small></span>
                  <Check className="agency-register-benefit-check" size={16} aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>

          <div className="agency-register-aside-footer">
            <ShieldCheck size={17} />
            <span>Vos données restent séparées dans l’espace de votre agence.</span>
          </div>
        </aside>
      </div>
    </main>
  )
}
