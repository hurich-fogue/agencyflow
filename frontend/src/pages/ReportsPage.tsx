import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesCombined, CircleDollarSign, Wallet } from 'lucide-react'
import { api, getErrorMessage } from '../api'

type Report = {
  period: { from: string; to: string }
  revenue_xaf: number
  expenses_xaf: number
  profit_xaf: number
  expenses_by_category: { category: string; amount_xaf: number }[]
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7) + '-01'
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export default function ReportsPage() {
  const [from, setFrom] = useState(currentMonth)
  const [to, setTo] = useState(today)
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get<Report>('/reports/financial', { params: { from, to } })
      setReport(data)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }

  const money = (value: number) => new Intl.NumberFormat('fr-CM').format(value) + ' FCFA'

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">PILOTAGE FINANCIER</p><h1>Rapports financiers</h1><p className="page-subtitle">Analysez vos recettes et vos charges sur une période choisie.</p></div></div>
    <form className="report-filter table-card" onSubmit={(event) => void generate(event)}>
      <label className="field"><span>Du</span><input type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label className="field"><span>Au</span><input type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
      <button className="button button-primary" disabled={loading}>{loading ? 'Calcul…' : <><ChartNoAxesCombined size={16} /> Générer le rapport</>}</button>
    </form>
    {error && <div className="alert alert-error">{error}</div>}
    {report && <>
      <div className="stats-grid report-stats">
        <article className="stat-card"><div className="stat-icon blue"><CircleDollarSign size={19} /></div><p className="stat-label">Recettes opérationnelles</p><strong className="stat-value">{money(report.revenue_xaf)}</strong><span className="stat-detail">Paiements de voyages et colis confirmés</span></article>
        <article className="stat-card"><div className="stat-icon orange"><Wallet size={19} /></div><p className="stat-label">Dépenses</p><strong className="stat-value">{money(report.expenses_xaf)}</strong><span className="stat-detail">Charges enregistrées sur la période</span></article>
        <article className="stat-card"><div className={`stat-icon ${report.profit_xaf < 0 ? 'red' : 'green'}`}><ChartNoAxesCombined size={19} /></div><p className="stat-label">Résultat net</p><strong className="stat-value">{money(report.profit_xaf)}</strong><span className="stat-detail">{report.period.from} — {report.period.to}</span></article>
      </div>
      <section className="chart-card report-chart"><div className="chart-card-heading"><div><h3>Dépenses par catégorie</h3><p>Montants déclarés dans la période sélectionnée</p></div></div>
        {report.expenses_by_category.length ? <ResponsiveContainer width="100%" height={330}><BarChart data={report.expenses_by_category} margin={{ top: 12, right: 16, left: 10, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="category" tickLine={false} axisLine={false} /><YAxis tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} /><Tooltip formatter={(value) => money(Number(value))} /><Bar dataKey="amount_xaf" name="Dépenses" fill="#f4a940" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="empty-chart">Aucune dépense enregistrée durant cette période.</div>}
      </section>
    </>}
  </div>
}
