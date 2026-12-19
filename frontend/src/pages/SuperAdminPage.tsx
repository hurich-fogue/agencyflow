import { useEffect, useState } from 'react'
import { Building2, ChevronLeft, ChevronRight, Clock3, LogOut, Search, ShieldCheck, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api, getErrorMessage } from '../api'
import { useAuth } from '../auth-context'
import { SuperAdminSkeleton } from '../components/Skeleton'

type Agency = {
  id: number; name: string; email: string | null; city: string | null; status: string; users_count: number
  subscriptions: { status: string; ends_at: string; plan?: { name: string; price_xaf: number } }[]
}
type PendingPayment = {
  id: number; reference: string; amount_xaf: number; method: string; status: string; created_at: string
  agency?: { name: string }; subscription?: { plan?: { name: string } }
}
type Result = {
  stats: { agencies: number; active_agencies: number; suspended_agencies: number; agency_users: number; expiring_subscriptions: number; monthly_recurring_revenue_xaf: number }
  agencies_list: { data: Agency[]; current_page: number; last_page: number; total: number }
  pending_payments: PendingPayment[]
  recent_subscription_payments: PendingPayment[]
}

export default function SuperAdminPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [agencySearch, setAgencySearch] = useState('')
  const [agencyStatus, setAgencyStatus] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    const timeout = window.setTimeout(() => {
      setLoading(true)
      setError('')
      api.get<Result>('/super-admin/agencies', {
        params: {
          page,
          per_page: 10,
          ...(agencySearch.trim() ? { search: agencySearch.trim() } : {}),
          ...(agencyStatus ? { status: agencyStatus } : {}),
        },
      })
        .then(({ data: result }) => {
          if (active) setData(result)
        })
        .catch((reason: unknown) => {
          if (active) setError(getErrorMessage(reason))
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, agencySearch.trim() ? 250 : 0)
    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [agencySearch, agencyStatus, page, refreshKey])

  async function setStatus(agency: Agency) {
    const status = agency.status === 'active' ? 'suspended' : 'active'
    if (!window.confirm(`${status === 'suspended' ? 'Suspendre' : 'Réactiver'} l’agence « ${agency.name} » ?`)) return
    try {
      await api.patch(`/super-admin/agencies/${agency.id}/status`, { status })
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function processPayment(payment: PendingPayment, status: 'completed' | 'failed') {
    const message = status === 'completed' ? 'Confirmer la réception de ce paiement ?' : 'Refuser cette demande de paiement ?'
    if (!window.confirm(message)) return
    setError('')
    try {
      await api.patch(`/super-admin/subscription-payments/${payment.id}/status`, { status })
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function logout() {
    await signOut()
    navigate('/login')
  }

  return <main className="platform-page">
    <header className="platform-topbar"><div className="brand-row"><div className="brand-mark"><ShieldCheck size={21} /></div><span className="brand-name">Agency<span>Flow</span> <small>PLATFORM</small></span></div><div className="profile-summary"><div className="profile-avatar">SA</div><div className="profile-copy"><strong>{user?.name}</strong><span>Super administrateur</span></div><button className="icon-button" onClick={() => void logout()} aria-label="Déconnexion"><LogOut size={18} /></button></div></header>
    <div className="platform-content">
      <div className="page-heading"><div><p className="eyebrow">ESPACE PLATEFORME</p><h1>Administration SaaS</h1><p className="page-subtitle">Vue d’ensemble des agences et de leurs abonnements.</p></div></div>
      {error && <div className="alert alert-error">{error}</div>}
      {loading ? <SuperAdminSkeleton /> : data && <>
        <div className="stats-grid platform-stats">
          <article className="stat-card"><div className="stat-icon blue"><Building2 size={19} /></div><p className="stat-label">Agences</p><strong className="stat-value">{data.stats.agencies}</strong><span className="stat-detail">Comptes enregistrés</span></article>
          <article className="stat-card"><div className="stat-icon green"><ShieldCheck size={19} /></div><p className="stat-label">Actives</p><strong className="stat-value">{data.stats.active_agencies}</strong><span className="stat-detail">Accès disponibles</span></article>
          <article className="stat-card"><div className="stat-icon orange"><Users size={19} /></div><p className="stat-label">Suspendues</p><strong className="stat-value">{data.stats.suspended_agencies}</strong><span className="stat-detail">Nécessitent une action</span></article>
          <article className="stat-card"><div className="stat-icon purple"><Building2 size={19} /></div><p className="stat-label">Revenu mensuel actif</p><strong className="stat-value">{new Intl.NumberFormat('fr-CM').format(data.stats.monthly_recurring_revenue_xaf)} FCFA</strong><span className="stat-detail">Abonnements non expirés</span></article>
          <article className="stat-card"><div className="stat-icon teal"><Users size={19} /></div><p className="stat-label">Utilisateurs d’agence</p><strong className="stat-value">{data.stats.agency_users}</strong><span className="stat-detail">Comptes rattachés aux agences</span></article>
          <article className="stat-card"><div className="stat-icon orange"><Clock3 size={19} /></div><p className="stat-label">Expirent sous 7 jours</p><strong className="stat-value">{data.stats.expiring_subscriptions}</strong><span className="stat-detail">Abonnements à surveiller</span></article>
        </div>
        <section className="table-card platform-table">
          <div className="table-toolbar platform-agency-toolbar">
            <div><h3>Agences clientes</h3><span className="page-subtitle">{data.agencies_list.total} agence(s) · activation et abonnements</span></div>
            <div className="platform-agency-filters">
              <label className="search-field"><Search size={16} /><input aria-label="Rechercher une agence" value={agencySearch} onChange={(event) => { setAgencySearch(event.target.value); setPage(1) }} placeholder="Nom, e-mail ou ville" /></label>
              <select aria-label="Filtrer par statut" className="platform-status-filter" value={agencyStatus} onChange={(event) => { setAgencyStatus(event.target.value); setPage(1) }}>
                <option value="">Tous les statuts</option><option value="active">Actives</option><option value="suspended">Suspendues</option>
              </select>
            </div>
          </div>
          <div className="table-scroll"><table><thead><tr><th>Agence</th><th>Ville</th><th>Utilisateurs</th><th>Abonnement</th><th>Expiration</th><th>Statut</th><th>Action</th></tr></thead><tbody>
            {data.agencies_list.data.map((agency) => {
              const subscription = agency.subscriptions[0]
              return <tr key={agency.id}><td><strong>{agency.name}</strong><small className="table-secondary">{agency.email ?? '—'}</small></td><td>{agency.city ?? '—'}</td><td>{agency.users_count}</td><td>{subscription?.plan?.name ?? '—'}</td><td>{subscription?.ends_at ? new Date(subscription.ends_at).toLocaleDateString('fr-CM') : '—'}</td><td><span className={`status-badge status-${agency.status}`}>{agency.status === 'active' ? 'Active' : 'Suspendue'}</span></td><td><button className={`button button-small ${agency.status === 'active' ? 'button-danger-soft' : 'button-secondary'}`} onClick={() => void setStatus(agency)}>{agency.status === 'active' ? 'Suspendre' : 'Réactiver'}</button></td></tr>
            })}
            {!data.agencies_list.data.length && <tr><td colSpan={7}><div className="empty-table">Aucune agence ne correspond à ces filtres.</div></td></tr>}
          </tbody></table></div>
          <div className="table-pagination"><span>Page {data.agencies_list.current_page} sur {data.agencies_list.last_page}</span><div><button className="icon-button" disabled={page <= 1 || loading} aria-label="Page précédente" onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={17} /></button><button className="icon-button" disabled={page >= data.agencies_list.last_page || loading} aria-label="Page suivante" onClick={() => setPage((current) => current + 1)}><ChevronRight size={17} /></button></div></div>
        </section>
        <section className="table-card platform-table">
          <div className="table-toolbar"><div><h3>Paiements d’abonnement à traiter</h3><span className="page-subtitle">La confirmation active la formule payée.</span></div></div>
          {data.pending_payments.length ? <div className="table-scroll"><table><thead><tr><th>Agence</th><th>Formule</th><th>Référence</th><th>Moyen</th><th>Montant</th><th>Actions</th></tr></thead><tbody>{data.pending_payments.map((payment) => <tr key={payment.id}><td>{payment.agency?.name ?? '—'}</td><td>{payment.subscription?.plan?.name ?? '—'}</td><td>{payment.reference}</td><td>{payment.method.replaceAll('_', ' ')}</td><td>{new Intl.NumberFormat('fr-CM').format(payment.amount_xaf)} FCFA</td><td><div className="row-actions"><button className="button button-small button-primary" onClick={() => void processPayment(payment, 'completed')}>Confirmer</button><button className="button button-small button-danger-soft" onClick={() => void processPayment(payment, 'failed')}>Refuser</button></div></td></tr>)}</tbody></table></div> : <div className="empty-table">Aucun paiement d’abonnement en attente.</div>}
        </section>
        <section className="table-card platform-table">
          <div className="table-toolbar"><div><h3>Historique récent des abonnements</h3><span className="page-subtitle">Les 20 derniers paiements, tous statuts confondus.</span></div></div>
          {data.recent_subscription_payments.length ? <div className="table-scroll"><table><thead><tr><th>Agence</th><th>Formule</th><th>Référence</th><th>Moyen</th><th>Montant</th><th>Statut</th><th>Date</th></tr></thead><tbody>{data.recent_subscription_payments.map((payment) => <tr key={payment.id}><td>{payment.agency?.name ?? '—'}</td><td>{payment.subscription?.plan?.name ?? '—'}</td><td>{payment.reference}</td><td>{payment.method.replaceAll('_', ' ')}</td><td>{new Intl.NumberFormat('fr-CM').format(payment.amount_xaf)} FCFA</td><td><span className={`status-badge status-${payment.status}`}>{payment.status === 'completed' ? 'Payé' : payment.status === 'pending' ? 'En attente' : payment.status === 'failed' ? 'Refusé' : payment.status}</span></td><td>{new Date(payment.created_at).toLocaleDateString('fr-CM')}</td></tr>)}</tbody></table></div> : <div className="empty-table">Aucun paiement d’abonnement enregistré.</div>}
        </section>
      </>}
    </div>
  </main>
}
