import { useEffect, useState } from 'react'
import { Check, GripVertical, LayoutGrid, RotateCcw } from 'lucide-react'
import { api, getErrorMessage } from '../api'

const labels: Record<string, string> = {
  revenue: 'Chiffre d’affaires',
  reservations: 'Réservations',
  expenses: 'Dépenses',
  profit: 'Bénéfice net',
  parcels: 'Colis',
  customers: 'Clients',
  trips: 'Voyages',
  revenue_chart: 'Évolution des revenus',
  expenses_chart: 'Répartition des dépenses',
  reservations_chart: 'Réservations par mois',
  destinations: 'Destinations populaires',
  tickets: 'Disponibilité des billets',
  driver_performance: 'Performance des chauffeurs',
  passengers: 'Évolution des passagers',
  finance_comparison: 'Recettes et dépenses',
  upcoming_trips: 'Prochains voyages',
}

const allWidgets = Object.keys(labels)

export default function DashboardWidgetsPage() {
  const [available, setAvailable] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    api.get<{ available: string[]; widgets: string[] }>('/dashboard/widgets')
      .then(({ data }) => {
        setAvailable(data.available)
        setSelected(data.widgets)
      })
      .catch((reason) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  async function save() {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await api.put('/dashboard/widgets', { widgets: selected })
      setNotice('Votre tableau de bord a été personnalisé.')
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  async function reset() {
    setSelected(allWidgets)
  }

  return <div className="nexa-dashboard nexa-widgets-page">
    <div className="nexa-welcome nexa-widgets-welcome">
      <div>
        <p>05 / Personnalisation</p>
        <h2>Widgets <em>Premium</em></h2>
        <small>Composez la vue d’ensemble selon les informations utiles à votre agence.</small>
      </div>
      <span className="premium-badge nexa-premium-badge"><LayoutGrid size={16} /> Premium</span>
    </div>
    {error && <div className="alert alert-error">{error}</div>}
    {notice && <div className="alert alert-success"><Check size={17} />{notice}</div>}
    {loading ? <div className="loading-state"><span className="spinner" />Chargement des widgets…</div> : <>
      <section className="nexa-panel glass-panel nexa-widget-builder-panel">
        <header>
          <div><h3>Éléments du tableau de bord</h3><p>{selected.length} widget{selected.length === 1 ? '' : 's'} visible{selected.length === 1 ? '' : 's'} sur votre dashboard</p></div>
        </header>
        <section className="widget-builder stagger-group">
        {available.map((id) => {
          const active = selected.includes(id)
          return <button type="button" className={`widget-option${active ? ' is-active' : ''}`} key={id} onClick={() => toggle(id)}>
            <span className="widget-option-icon"><GripVertical size={18} /></span>
            <span><strong>{labels[id] ?? id}</strong><small>{active ? 'Visible sur le tableau de bord' : 'Masqué'}</small></span>
            <span className="widget-check">{active && <Check size={16} />}</span>
          </button>
        })}
        </section>
        <div className="nexa-widget-actions">
          <button className="nexa-widget-secondary" onClick={() => void reset()}><RotateCcw size={16} />Tout afficher</button>
          <button className="nexa-widget-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </section>
    </>}
  </div>
}
