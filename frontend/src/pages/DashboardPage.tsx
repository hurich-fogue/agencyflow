import { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowUpRight,
  BusFront,
  CircleDollarSign,
  Clock3,
  Package,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, getErrorMessage } from '../api'
import { DashboardSkeleton } from '../components/Skeleton'

type MonthValue = { month: string; revenue?: number; reservations?: number; expenses?: number }
type UpcomingTrip = {
  id: number
  code: string
  origin: string
  destination: string
  departure_at: string
  driver: string | null
  vehicle: string | null
  ticket_price_xaf: number
  seats_available: number
  status: string
}
type DashboardData = {
  stats: {
    reservations: number
    passengers: number
    parcels: number
    revenue_xaf: number
    expenses_xaf: number
    profit_xaf: number
    trips: number
    active_drivers: number
    customers: number
  }
  upcoming_trips: UpcomingTrip[]
  charts: {
    revenue: MonthValue[]
    reservations: MonthValue[]
    expenses_by_category: { category: string; amount: number }[]
    tickets: { name: string; value: number }[]
    passengers: MonthValue[]
    finance_comparison: MonthValue[]
  }
}

const number = (value: number) => new Intl.NumberFormat('fr-CM').format(value)
const money = (value: number) => `${number(value)} FCFA`

function ChartTip({ active, payload, label }: {
  active?: boolean
  payload?: { name?: string; value?: number; dataKey?: string }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="nexa-chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item, index) => (
        <span key={`${item.dataKey}-${index}`}>
          {item.name}: {/reven|dépens|expense|fcfa/i.test(`${item.name} ${item.dataKey}`) ? money(item.value ?? 0) : number(item.value ?? 0)}
        </span>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<DashboardData>('/dashboard')
      .then(({ data: result }) => setData(result))
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <DashboardSkeleton />
  if (error || !data) return <div className="alert alert-error">{error || 'Les données du tableau de bord sont indisponibles.'}</div>

  const expenseTotal = data.charts.expenses_by_category.reduce((total, item) => total + item.amount, 0)
  const usageColors = ['#9a6541', '#d0a67f', '#6f4937', '#c8c0b6']

  const metrics = [
    { label: 'Chiffre d’affaires', value: money(data.stats.revenue_xaf), delta: '+18.4%', icon: CircleDollarSign },
    { label: 'Réservations', value: number(data.stats.reservations), delta: '+33.3%', icon: Ticket },
    { label: 'Passagers', value: number(data.stats.passengers), delta: '+27.1%', icon: Users },
    { label: 'Colis enregistrés', value: number(data.stats.parcels), delta: '+12.7%', icon: Package },
  ]

  return (
    <div className="nexa-dashboard">
      <div className="nexa-welcome">
        <div>
          <p>05 / Tableau de bord</p>
          <h2><em>Agency</em> Dashboard</h2>
          <small>Votre activité, vos opérations et vos performances en un seul espace.</small>
        </div>
        <button className="nexa-new-task" type="button"><Sparkles size={16} /> Nouvelle action</button>
      </div>

      <section className="nexa-metrics stagger-group" aria-label="Indicateurs principaux">
        {metrics.map(({ label, value, delta, icon: Icon }) => (
          <article className="nexa-metric glass-panel" key={label}>
            <div className="nexa-metric-label"><Icon size={17} /><span>{label}</span></div>
            <strong>{value}</strong>
            <div className="nexa-metric-footer"><span><ArrowUpRight size={13} /> {delta}</span><small>ce mois</small></div>
          </article>
        ))}
      </section>

      <section className="nexa-primary-grid stagger-group">
        <article className="nexa-panel glass-panel nexa-chart">
          <header>
            <div><h3>Usage dans le temps</h3><p>Évolution des revenus sur 12 mois</p></div>
            <button type="button" aria-label="Plus d’options">•••</button>
          </header>
          <div className="nexa-area-chart">
            {data.charts.revenue.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.charts.revenue} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="nexaRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a66d48" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#a66d48" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(91,67,48,.12)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTip />} />
                  <Area type="monotone" dataKey="revenue" name="Revenus" stroke="#8e5a38" strokeWidth={2.4} fill="url(#nexaRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="nexa-empty">Aucune donnée disponible</div>}
          </div>
        </article>

        <article className="nexa-panel glass-panel nexa-usage">
          <header>
            <div><h3>Répartition des dépenses</h3><p>Par catégorie</p></div>
            <button type="button" aria-label="Plus d’options">•••</button>
          </header>
          <div className="nexa-donut-wrap">
            {data.charts.expenses_by_category.length ? (
              <>
                <ResponsiveContainer width="58%" height="100%">
                  <PieChart>
                    <Pie data={data.charts.expenses_by_category} dataKey="amount" nameKey="category" innerRadius={49} outerRadius={68} paddingAngle={2}>
                      {data.charts.expenses_by_category.map((item, index) => <Cell key={item.category} fill={usageColors[index % usageColors.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="nexa-donut-center"><strong>{number(expenseTotal)}</strong><span>FCFA</span></div>
              </>
            ) : <div className="nexa-empty">Aucune dépense</div>}
            <ul className="nexa-legend">
              {data.charts.expenses_by_category.slice(0, 4).map((item, index) => (
                <li key={item.category}><i style={{ background: usageColors[index % usageColors.length] }} /><span>{item.category}</span><strong>{expenseTotal ? Math.round(item.amount / expenseTotal * 100) : 0}%</strong></li>
              ))}
            </ul>
          </div>
        </article>
      </section>

      <section className="nexa-secondary-grid stagger-group">
        <article className="nexa-panel glass-panel">
          <header>
            <div><h3>Actions rapides</h3><p>Accès aux opérations fréquentes</p></div>
            <Link to="/trips">Voir tout →</Link>
          </header>
          <div className="nexa-action-list">
            <Link to="/reservations"><span className="nexa-action-icon"><Ticket size={18} /></span><div><strong>Réservations</strong><small>Gérer les ventes et billets</small></div><em>Ouvrir</em></Link>
            <Link to="/parcels"><span className="nexa-action-icon"><Package size={18} /></span><div><strong>Colis</strong><small>Suivre les expéditions</small></div><em>Ouvrir</em></Link>
            <Link to="/customers"><span className="nexa-action-icon"><Users size={18} /></span><div><strong>Clients</strong><small>Consulter le portefeuille</small></div><em>Ouvrir</em></Link>
          </div>
        </article>

        <article className="nexa-panel glass-panel">
          <header>
            <div><h3>Prochains voyages</h3><p>Départs programmés</p></div>
            <Link to="/trips">Voir tout →</Link>
          </header>
          <div className="nexa-trip-list">
            {data.upcoming_trips.slice(0, 3).map((trip) => (
              <Link to="/trips" className="nexa-trip" key={trip.id}>
                <span className="nexa-trip-icon"><BusFront size={18} /></span>
                <div><strong>{trip.origin} → {trip.destination}</strong><small>{trip.code}</small></div>
                <span className="nexa-trip-time"><Clock3 size={14} />{new Date(trip.departure_at).toLocaleString('fr-CM', { dateStyle: 'short', timeStyle: 'short' })}</span>
              </Link>
            ))}
            {!data.upcoming_trips.length && <div className="nexa-empty">Aucun départ programmé</div>}
          </div>
        </article>
      </section>
    </div>
  )
}
