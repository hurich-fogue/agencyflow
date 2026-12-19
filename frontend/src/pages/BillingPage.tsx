import { useEffect, useState } from 'react'
import { BadgeCheck, Star } from 'lucide-react'
import { api, getErrorMessage } from '../api'
import { BillingSkeleton } from '../components/Skeleton'

type Plan = { id: number; slug: string; name: string; price_xaf: number; duration_days: number; features: string[] }
type Subscription = { status: string; starts_at: string; ends_at: string; plan: Plan } | null
type BillingPayment = { reference: string; amount_xaf: number; method: string; paid_at: string | null; status: string; subscription?: { plan?: Plan } }
type PaymentPage = { data: BillingPayment[] }

const money = (value: number) => new Intl.NumberFormat('fr-CM').format(value) + ' FCFA'

const planDifferences = [
  { label: 'Modules opérationnels', starter: 'Essentiels', business: 'Tous', premium: 'Tous' },
  { label: 'Rapports', starter: 'Indicateurs essentiels', business: 'Rapports avancés', premium: 'Rapports avancés + consolidation' },
  { label: 'Utilisateurs', starter: 'Jusqu’à 3', business: 'Jusqu’à 15', premium: 'Illimité' },
  { label: 'Messagerie interne', starter: '—', business: 'Incluse', premium: 'Incluse' },
  { label: 'Support', starter: 'Standard', business: 'Prioritaire', premium: 'Accompagnement dédié' },
]

export default function BillingPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [subscription, setSubscription] = useState<Subscription>(null)
  const [payments, setPayments] = useState<BillingPayment[]>([])
  const [method, setMethod] = useState('mobile_money')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    Promise.all([
      api.get<Plan[]>('/billing/plans'),
      api.get<Subscription>('/billing/subscription'),
      api.get<PaymentPage>('/billing/payments'),
    ])
      .then(([plansResult, subscriptionResult, paymentResult]) => {
        setPlans(plansResult.data)
        setSubscription(subscriptionResult.data)
        setPayments(paymentResult.data.data)
      })
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])

  async function subscribe(plan: Plan) {
    setBusy(plan.slug)
    setError('')
    setNotice('')
    try {
      await api.post('/billing/subscribe', { plan: plan.slug, method })
      const [currentResult, paymentResponse] = await Promise.all([
        api.get<Subscription>('/billing/subscription'),
        api.get<PaymentPage>('/billing/payments'),
      ])
      setSubscription(currentResult.data)
      const paymentResult = paymentResponse.data
      setPayments(paymentResult.data)
      setNotice(`Votre demande pour la formule ${plan.name} est enregistrée. L’accès sera activé après confirmation du paiement.`)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading"><div><p className="eyebrow">OFFRES ET FACTURATION</p><h1>Abonnement</h1><p className="page-subtitle">Choisissez une formule adaptée à votre activité.</p></div></div>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success"><BadgeCheck size={17} />{notice}</div>}
      {loading ? <BillingSkeleton /> : <>
        {subscription && <section className="current-plan"><div className="current-plan-icon"><BadgeCheck size={22} /></div><div><span className="eyebrow">FORMULE ACTUELLE</span><h2>{subscription.plan?.name ?? 'Abonnement'}</h2><p>Expire le {new Date(subscription.ends_at).toLocaleDateString('fr-CM')} · {subscription.status}</p></div><strong>{money(subscription.plan?.price_xaf ?? 0)}<small> / mois</small></strong></section>}
        <label className="field payment-method"><span>Moyen de paiement</span><select value={method} onChange={(event) => setMethod(event.target.value)}><option value="mobile_money">Mobile Money</option><option value="cash">Espèces</option><option value="bank_transfer">Virement bancaire</option><option value="card">Carte</option></select></label>
        <div className="plans-grid">{plans.map((plan, index) => {
          const current = subscription?.plan?.slug === plan.slug
          return <article className={`plan-card${index === 1 ? ' plan-featured' : ''}`} key={plan.slug}>
            {index === 1 && <span className="plan-tag"><Star size={13} fill="currentColor" /> Populaire</span>}
            <h2>{plan.name}</h2><p>Pour les agences qui souhaitent structurer leur activité.</p>
            <div className="plan-price">{money(plan.price_xaf)}<span> / mois</span></div>
            <ul>{plan.features?.map((feature) => <li key={feature}><BadgeCheck size={16} />{feature}</li>)}</ul>
            <button className={`button ${current ? 'button-secondary' : 'button-primary'} button-full`} disabled={current || busy !== ''} onClick={() => void subscribe(plan)}>
              {busy === plan.slug ? 'Activation…' : current ? 'Formule actuelle' : 'Choisir cette formule'}
            </button>
          </article>
        })}</div>
        {plans.length > 0 && <section className="table-card plan-comparison">
          <div className="table-toolbar">
            <div><h3>Comparer les offres</h3><span className="page-subtitle">Les principales différences entre Starter, Business et Premium.</span></div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Fonctionnalité</th>{plans.map((plan) => <th key={plan.slug}>{plan.name}</th>)}</tr></thead>
              <tbody>{planDifferences.map((difference) => <tr key={difference.label}>
                <td><strong>{difference.label}</strong></td>
                {plans.map((plan) => <td key={plan.slug}>{difference[plan.slug as 'starter' | 'business' | 'premium'] ?? '—'}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
        </section>}
        {payments.length ? <section className="table-card billing-history"><div className="table-toolbar"><div><h3>Historique des paiements</h3><span className="page-subtitle">Transactions liées à vos abonnements</span></div></div><div className="table-scroll"><table><thead><tr><th>Formule</th><th>Référence</th><th>Date</th><th>Moyen</th><th>Montant</th><th>Statut</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.reference}><td>{payment.subscription?.plan?.name ?? '—'}</td><td>{payment.reference}</td><td>{payment.paid_at ? new Date(payment.paid_at).toLocaleDateString('fr-CM') : '—'}</td><td>{payment.method.replaceAll('_', ' ')}</td><td>{money(payment.amount_xaf)}</td><td><span className={`status-badge status-${payment.status}`}>{payment.status === 'pending' ? 'En attente' : payment.status === 'completed' ? 'Confirmé' : 'Refusé'}</span></td></tr>)}</tbody></table></div></section> : null}
      </>}
    </div>
  )
}
