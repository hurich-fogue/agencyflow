import { useEffect, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  ArrowDownRight, ArrowUpRight, BusFront, ChartNoAxesCombined, CircleDollarSign,
  MapPin, Package, Ticket, Users, Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, getErrorMessage } from '../api'
import { DashboardSkeleton } from '../components/Skeleton'

type MonthValue = { month: string; revenue?: number; reservations?: number; passengers?: number; expenses?: number }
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
    reservations: number; passengers: number; parcels: number; revenue_xaf: number
    expenses_xaf: number; profit_xaf: number; trips: number; active_drivers: number; customers: number
  }
  upcoming_trips: UpcomingTrip[]
  charts: {
    revenue: MonthValue[]
    reservations: MonthValue[]
    expenses_by_category: { category: string; amount: number }[]
    tickets: { name: string; value: number }[]
    driver_performance: { driver: string; trips: number; passengers: number }[]
    passengers: MonthValue[]
    finance_comparison: MonthValue[]
    destinations: { destination: string; bookings: number; passengers: number }[]
  }
}

const money = (value: number) => new Intl.NumberFormat('fr-CM', { maximumFractionDigits: 0 }).format(value) + ' FCFA'
const count = (value: number) => new Intl.NumberFormat('fr-CM', { maximumFractionDigits: 0 }).format(value)

function ChartTip({ active, payload, label }: {
  active?: boolean
  payload?: { name?: string; value?: number; color?: string; dataKey?: string }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="hum-chart-tooltip">
      <strong>{label ?? payload[0].name}</strong>
      {payload.map((item, index) => {
        const isMoney = /revenues?|recettes?|dépenses?|amount|expenses?/i.test(`${item.name ?? ''} ${item.dataKey ?? ''}`)
        return <span key={`${item.name ?? 'value'}-${index}`}>{item.name}: {isMoney ? money(item.value ?? 0) : count(item.value ?? 0)}</span>
      })}
    </div>
  )
}

function ChartCard({ title, subtitle, children, className = '' }: {
  title: string
  subtitle?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`card border-0 ${className}`} data-reveal>
      <div className="card-header flex flex-wrap items-center justify-between gap-4 border-0 px-5 pt-5 pb-0">
        <div>
          <h2 className="card-title mb-1 text-lg">{title}</h2>
          {subtitle && <p className="mb-0 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function EmptyChart() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-5 text-center text-sm text-muted">
      <ChartNoAxesCombined size={25} />
      <span>Les données apparaîtront dès les premières opérations.</span>
    </div>
  )
}

function Sparkline({ values, color, label }: { values: number[]; color: string; label: string }) {
  const max = Math.max(0, ...values)
  const peak = values.indexOf(max)
  return (
    <div className="flex w-full max-w-36 min-w-0 flex-col justify-end" role="img" aria-label={`Évolution de ${label} sur 12 mois`}>
      <div className="flex h-24 items-end justify-between gap-1">
        {values.map((value, index) => (
          <span
            className={`w-1.5 min-w-0 shrink rounded-full bg-${color} ${index === peak ? '' : 'opacity-25'}`}
            style={{ height: `${max ? Math.max(4, (value / max) * 100) : 4}%` }}
            title={`${label} · ${value}`}
            key={`${label}-${index}`}
          />
        ))}
      </div>
      <div className="mt-1.5 border-t-2 border-dotted border-subtle" />
    </div>
  )
}

function StatCard({ title, value, detail, icon: Icon, color, values }: {
  title: string
  value: string
  detail: string
  icon: typeof Ticket
  color: string
  values: number[]
}) {
  return (
    <article className="card border-0" data-reveal>
      <div className="card-body flex items-stretch justify-between gap-4 p-5">
        <div className="flex min-w-0 shrink-0 flex-col justify-between gap-5">
          <p className="mb-0 flex items-center gap-2 text-sm font-medium text-default">
            <Icon className="text-muted" size={18} />
            <span className="truncate">{title}</span>
          </p>
          <div className="min-w-0">
            <p className="mb-1 truncate text-2xl font-bold text-default">{value}</p>
            <p className="mb-0 text-sm text-muted">{detail}</p>
          </div>
        </div>
        <Sparkline values={values} color={color} label={title} />
      </div>
    </article>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [widgets, setWidgets] = useState<string[]>([])

  useEffect(() => {
    api.get<DashboardData>('/dashboard')
      .then(({ data: result }) => setData(result))
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
    api.get<{ widgets: string[] }>('/dashboard/widgets')
      .then(({ data: result }) => setWidgets(result.widgets))
      .catch(() => setWidgets([]))
  }, [])

  if (loading) return <DashboardSkeleton />
  if (error || !data) return <div className="alert alert-error">{error || 'Les données du tableau de bord sont indisponibles.'}</div>

  const expenseTotal = data.charts.expenses_by_category.reduce((total, item) => total + item.amount, 0)
  const maxBookings = Math.max(1, ...data.charts.destinations.map((item) => item.bookings))
  const revenueValues = data.charts.revenue.map((item) => item.revenue ?? 0)
  const reservationValues = data.charts.reservations.map((item) => item.reservations ?? 0)
  const expenseValues = data.charts.finance_comparison.map((item) => item.expenses ?? 0)
  const profitValues = data.charts.finance_comparison.map((item) => (item.revenue ?? 0) - (item.expenses ?? 0))
  const widgetEnabled = (id: string) => widgets.length === 0 || widgets.includes(id)
  const stats = [
    { id: 'revenue', title: 'Chiffre d’affaires', value: money(data.stats.revenue_xaf), detail: 'Paiements confirmés', icon: CircleDollarSign, color: 'primary', values: revenueValues },
    {
      id: 'reservations',
      title: 'Réservations',
      value: count(data.stats.reservations),
      detail: `${count(data.stats.passengers)} passager${data.stats.passengers === 1 ? '' : 's'} · ${count(data.stats.customers)} client${data.stats.customers === 1 ? '' : 's'}`,
      icon: Ticket,
      color: 'success',
      values: reservationValues,
    },
    { id: 'expenses', title: 'Dépenses', value: money(data.stats.expenses_xaf), detail: `${count(data.stats.parcels)} colis enregistrés`, icon: Wallet, color: 'warning', values: expenseValues },
    {
      id: 'profit',
      title: 'Bénéfice net',
      value: money(data.stats.profit_xaf),
      detail: `${count(data.stats.trips)} voyage${data.stats.trips === 1 ? '' : 's'} · ${count(data.stats.active_drivers)} chauffeur${data.stats.active_drivers === 1 ? '' : 's'} actif${data.stats.active_drivers === 1 ? '' : 's'}`,
      icon: data.stats.profit_xaf >= 0 ? ArrowUpRight : ArrowDownRight,
      color: 'info',
      values: profitValues,
    },
    { id: 'parcels', title: 'Colis', value: count(data.stats.parcels), detail: 'Colis enregistrés', icon: Package, color: 'info', values: [] },
    { id: 'customers', title: 'Clients', value: count(data.stats.customers), detail: 'Clients enregistrés', icon: Users, color: 'secondary', values: [] },
    { id: 'trips', title: 'Voyages', value: count(data.stats.trips), detail: 'Voyages enregistrés', icon: BusFront, color: 'success', values: [] },
  ]

  return (
    <div className="min-w-0">
      <h2 className="sr-only">Vue d’ensemble des opérations de l’agence</h2>
      <div className="humdash-stats grid gap-4 sm:grid-cols-2 lg:gap-6">
        {stats.filter((item) => widgetEnabled(item.id)).map((item) => <StatCard key={item.title} {...item} />)}
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-3">
        {widgetEnabled('revenue_chart') && (
        <ChartCard title="Évolution des revenus" subtitle="12 derniers mois · FCFA" className="xl:col-span-2">
          <div className="card-body min-h-100 grow px-2 pt-2 pb-4 sm:px-5">
            <ResponsiveContainer width="100%" height={340}>
              <AreaChart data={data.charts.revenue} margin={{ top: 16, right: 12, bottom: 8, left: 0 }}>
                <defs><linearGradient id="humRevenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.25} /><stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<ChartTip />} />
                <Area type="monotone" dataKey="revenue" name="Revenus" stroke="var(--color-primary)" strokeWidth={2.5} fill="url(#humRevenueFill)" activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        )}

        {widgetEnabled('expenses_chart') && (
        <ChartCard title="Répartition des dépenses" subtitle="Par catégorie · FCFA">
          <div className="card-body flex flex-col justify-between gap-5 px-5 pt-2 pb-5">
            <div className="relative">
              {data.charts.expenses_by_category.length ? (
                <>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={data.charts.expenses_by_category} dataKey="amount" nameKey="category" cx="50%" cy="50%" innerRadius={66} outerRadius={92} paddingAngle={2} cornerRadius={4}>
                        {data.charts.expenses_by_category.map((entry, index) => <Cell key={entry.category} fill={['var(--color-primary)', 'var(--color-success)', 'var(--color-warning)', 'var(--color-secondary)', 'var(--color-info)'][index % 5]} />)}
                      </Pie>
                      <Tooltip content={<ChartTip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-bold text-default">{money(expenseTotal)}</span>
                    <span className="text-sm text-muted">Total dépenses</span>
                  </div>
                </>
              ) : <EmptyChart />}
            </div>
            <ul className="mb-0 flex list-none flex-col gap-4 ps-0">
              {data.charts.expenses_by_category.map((item, index) => {
                const percent = expenseTotal ? Math.round((item.amount / expenseTotal) * 100) : 0
                const color = ['primary', 'success', 'warning', 'secondary', 'info'][index % 5]
                return (
                  <li key={item.category}>
                    <div className="mb-2 flex items-center gap-2 text-sm">
                      <span className={`size-2.5 rounded-full bg-${color}`} />
                      <span className="text-default">{item.category}</span>
                      <span className="ms-auto text-muted">{money(item.amount)}</span>
                      <span className="w-10 text-end font-semibold text-default">{percent}%</span>
                    </div>
                    <div className="progress h-1.5" role="progressbar" aria-label={item.category} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                      <div className={`progress-bar bg-${color}`} style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </ChartCard>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-2">
        {widgetEnabled('reservations_chart') && (
        <ChartCard title="Réservations par mois" subtitle="Volume · 12 derniers mois">
          <div className="card-body min-h-80 grow px-2 pt-2 pb-4 sm:px-5">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.charts.reservations} margin={{ top: 16, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={38} />
                <Tooltip content={<ChartTip />} />
                <Bar dataKey="reservations" name="Réservations" fill="var(--color-primary)" barSize={18} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        )}

        {widgetEnabled('destinations') && (
        <ChartCard title="Destinations populaires" subtitle="Réservations confirmées · passagers">
          <div className="card-body px-5 pt-0 pb-3">
            {data.charts.destinations.length ? (
              <ul className="mb-0 list-none divide-y divide-subtle ps-0">
                {data.charts.destinations.slice(0, 5).map((item, index) => {
                  const color = ['primary', 'info', 'success', 'warning', 'secondary'][index % 5]
                  return (
                    <li className="flex items-center gap-4 py-4" key={item.destination}>
                      <span className="avatar shrink-0"><span className={`avatar-name rounded-lg bg-${color}-lighter text-${color}`}><MapPin size={19} /></span></span>
                      <div className="min-w-0 grow">
                        <div className="mb-2 flex items-baseline justify-between gap-4">
                          <div className="min-w-0">
                            <p className="mb-0 truncate font-medium text-default">{item.destination}</p>
                            <p className="mb-0 text-xs text-muted">{count(item.passengers)} passagers · {count(item.bookings)} réservations</p>
                          </div>
                          <span className="shrink-0 font-semibold text-default">{Math.round((item.bookings / maxBookings) * 100)}%</span>
                        </div>
                        <div className="progress h-1.5" role="progressbar" aria-label={`Popularité ${item.destination}`} aria-valuenow={Math.round((item.bookings / maxBookings) * 100)} aria-valuemin={0} aria-valuemax={100}>
                          <div className={`progress-bar bg-${color}`} style={{ width: `${Math.round((item.bookings / maxBookings) * 100)}%` }} />
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : <EmptyChart />}
          </div>
        </ChartCard>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-2">
        {widgetEnabled('tickets') && (
        <ChartCard title="Disponibilité des billets" subtitle="Voyages programmés">
          {data.charts.tickets.some((item) => item.value > 0) ? (
            <div className="card-body px-2 pt-2 pb-4 sm:px-5">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={data.charts.tickets} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={72} outerRadius={104} paddingAngle={3}>
                    {data.charts.tickets.map((entry, index) => <Cell key={entry.name} fill={index === 0 ? 'var(--color-primary)' : 'var(--color-primary-lighter)'} />)}
                  </Pie>
                  <Tooltip content={<ChartTip />} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyChart />}
        </ChartCard>
        )}

        {widgetEnabled('driver_performance') && (
        <ChartCard title="Performance des chauffeurs" subtitle="Voyages et passagers transportés">
          {data.charts.driver_performance.length ? (
            <div className="card-body min-h-80 grow px-2 pt-2 pb-4 sm:px-5">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={data.charts.driver_performance} margin={{ top: 14, right: 12, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="driver" tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={38} />
                  <Tooltip content={<ChartTip />} />
                  <Legend />
                  <Bar dataKey="trips" name="Voyages" fill="var(--color-success)" barSize={14} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="passengers" name="Passagers" fill="var(--color-primary)" barSize={14} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyChart />}
        </ChartCard>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-2">
        {widgetEnabled('passengers') && (
        <ChartCard title="Évolution des passagers" subtitle="Places réservées · 12 derniers mois">
          <div className="card-body min-h-80 grow px-2 pt-2 pb-4 sm:px-5">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={data.charts.passengers} margin={{ top: 14, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={38} />
                <Tooltip content={<ChartTip />} />
                <Line type="monotone" dataKey="passengers" name="Passagers" stroke="var(--color-success)" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        )}

        {widgetEnabled('finance_comparison') && (
        <ChartCard title="Recettes et dépenses" subtitle="Comparatif mensuel · FCFA">
          <div className="card-body min-h-80 grow px-2 pt-2 pb-4 sm:px-5">
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={data.charts.finance_comparison} margin={{ top: 14, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<ChartTip />} />
                <Legend />
                <Bar dataKey="revenue" name="Recettes" fill="var(--color-primary)" barSize={14} radius={[4, 4, 0, 0]} />
                <Area type="monotone" dataKey="expenses" name="Dépenses" stroke="var(--color-warning)" fill="var(--color-warning-lighter)" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        )}
      </div>

      {widgetEnabled('upcoming_trips') && (
      <section className="card mt-4 border-0 lg:mt-6" data-reveal>
        <div className="card-header flex items-center justify-between gap-4 border-0 px-5 pt-5 pb-4">
          <div>
            <h2 className="card-title mb-1 text-lg">Prochains voyages</h2>
            <p className="mb-0 text-sm text-muted">Départs programmés et places encore disponibles</p>
          </div>
          <Link to="/trips" className="btn btn-text-primary btn-sm">Voir tous les voyages</Link>
        </div>
        <div className="card-body px-5 pt-0 pb-5">
          {data.upcoming_trips.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="table min-w-3xl whitespace-nowrap hum-trip-table">
                  <thead><tr>
                    <th scope="col" className="ps-0">Voyage</th>
                    <th scope="col">Départ</th>
                    <th scope="col">Chauffeur</th>
                    <th scope="col">Véhicule</th>
                    <th scope="col">Places disponibles</th>
                    <th scope="col" className="text-end">Prix du billet</th>
                  </tr></thead>
                  <tbody>
                    {data.upcoming_trips.map((trip) => (
                      <tr key={trip.id}>
                        <td className="ps-0">
                          <span className="block font-medium text-default">{trip.origin} → {trip.destination}</span>
                          <span className="text-xs text-muted">{trip.code}</span>
                        </td>
                        <td>{new Date(trip.departure_at).toLocaleString('fr-CM', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                        <td>{trip.driver ?? 'Non affecté'}</td>
                        <td>{trip.vehicle ?? 'Non affecté'}</td>
                        <td><span className="badge badge-subtle-success rounded-full">{count(trip.seats_available)} places</span></td>
                        <td className="text-end font-semibold text-default">{money(trip.ticket_price_xaf)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="pagination-summary">Affichage de <span className="pagination-count">{data.upcoming_trips.length} {data.upcoming_trips.length === 1 ? 'prochain voyage' : 'prochains voyages'}</span></span>
                <Link to="/trips" className="btn btn-primary btn-sm"><BusFront size={16} />Planifier un voyage</Link>
              </div>
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center text-sm text-muted">
              <Package size={26} />
              <span>Aucun départ programmé pour le moment.</span>
              <Link to="/trips" className="btn btn-primary btn-sm"><BusFront size={16} />Créer un voyage</Link>
            </div>
          )}
        </div>
      </section>
      )}
    </div>
  )
}
