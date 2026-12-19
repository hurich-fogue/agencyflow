import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CirclePlus, Edit3, History, Search, Trash2, UserRound, X } from 'lucide-react'
import { api, getErrorMessage } from '../api'
import { useAuth } from '../auth-context'

type Customer = {
  id: number
  name: string
  phone: string
  email: string | null
  identity_number: string | null
  reservations_count?: number
  reservations_sum_total_amount_xaf?: number
}
type Reservation = {
  id: number
  code: string
  seat_count: number
  seat_number: string | null
  total_amount_xaf: number
  status: string
  created_at: string
  trip?: { origin: string; destination: string; departure_at: string }
  parcel?: { tracking_number: string }
}
type PageResult = { data: Customer[]; current_page: number; last_page: number; total: number }
type HistoryResult = { customer: Customer; reservations: Reservation[] }

const money = (value: number) => new Intl.NumberFormat('fr-CM').format(value) + ' FCFA'

export default function CustomersPage() {
  const { can } = useAuth()
  const canManage = can('customers.manage')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<Customer | null | undefined>(undefined)
  const [values, setValues] = useState({ name: '', phone: '', email: '', identity_number: '' })
  const [selected, setSelected] = useState<Customer | null>(null)
  const [history, setHistory] = useState<Reservation[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    setLoading(true)
    api.get<PageResult>('/customers', { params: { page, per_page: 15, ...(searchQuery ? { search: searchQuery } : {}) } })
      .then(({ data }) => {
        setCustomers(data.data)
        setLastPage(data.last_page || 1)
        setTotal(data.total || 0)
      })
      .catch((reason) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
  }, [page, searchQuery, refreshKey])

  const aggregate = useMemo(() => ({
    reservations: customers.reduce((sum, customer) => sum + (customer.reservations_count ?? 0), 0),
    value: customers.reduce((sum, customer) => sum + (customer.reservations_sum_total_amount_xaf ?? 0), 0),
  }), [customers])

  function openEditor(customer: Customer | null = null) {
    setError('')
    setNotice('')
    setValues({
      name: customer?.name ?? '',
      phone: customer?.phone ?? '',
      email: customer?.email ?? '',
      identity_number: customer?.identity_number ?? '',
    })
    setEditor(customer)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = { ...values, email: values.email || null }
      if (editor) await api.put(`/customers/${editor.id}`, payload)
      else await api.post('/customers', payload)
      setEditor(undefined)
      setNotice(editor ? 'Client modifié.' : 'Client enregistré.')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  async function remove(customer: Customer) {
    if (!window.confirm(`Supprimer le client « ${customer.name} » ?`)) return
    setError('')
    try {
      await api.delete(`/customers/${customer.id}`)
      setNotice('Client supprimé.')
      setRefreshKey((current) => current + 1)
      if (selected?.id === customer.id) setSelected(null)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function openHistory(customer: Customer) {
    setSelected(customer)
    setHistoryLoading(true)
    setHistory([])
    try {
      const { data } = await api.get<HistoryResult>(`/customers/${customer.id}/history`)
      setHistory(data.reservations)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setHistoryLoading(false)
    }
  }

  return <div className="page-stack">
    <div className="page-heading resource-heading">
      <div><p className="eyebrow">GESTION COMMERCIALE</p><h1>Clients</h1><p className="page-subtitle">Centralisez les coordonnées, réservations et parcours de vos voyageurs.</p></div>
      {canManage && <button className="button button-primary" onClick={() => openEditor()}><CirclePlus size={17} /> Nouveau client</button>}
    </div>
    {notice && <div className="alert alert-success">{notice}</div>}
    {error && <div className="alert alert-error">{error}</div>}

    <div className="customer-stats">
      <article><span>Clients enregistrés</span><strong>{total.toLocaleString('fr-CM')}</strong></article>
      <article><span>Réservations affichées</span><strong>{aggregate.reservations.toLocaleString('fr-CM')}</strong></article>
      <article><span>Volume réservé</span><strong>{money(aggregate.value)}</strong></article>
    </div>

    <section className="table-card">
      <div className="table-toolbar">
        <div className="table-total"><strong>{total.toLocaleString('fr-CM')}</strong> clients</div>
        <form className="search-field" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearchQuery(search.trim()) }}>
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nom, téléphone ou e-mail…" />
          {search && <button type="button" className="clear-search" onClick={() => { setSearch(''); setSearchQuery('') }} aria-label="Effacer"><X size={14} /></button>}
        </form>
      </div>
      {loading ? <div className="loading-state"><span className="spinner" />Chargement des clients…</div> : customers.length ? (
        <div className="customer-layout">
          <div className="table-scroll customer-table">
            <table>
              <thead><tr><th>Client</th><th>Téléphone</th><th>Réservations</th><th>Volume</th><th>Actions</th></tr></thead>
              <tbody>{customers.map((customer) => <tr key={customer.id} className={selected?.id === customer.id ? 'customer-selected' : ''}>
                <td><button className="customer-name-button" onClick={() => void openHistory(customer)}><span className="customer-avatar">{customer.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{customer.name}</strong><small>{customer.email || 'Aucun e-mail'}</small></span></button></td>
                <td>{customer.phone}</td>
                <td>{customer.reservations_count ?? 0}</td>
                <td>{money(customer.reservations_sum_total_amount_xaf ?? 0)}</td>
                <td><div className="row-actions">
                  <button className="icon-button action-button" title="Voir l’historique" onClick={() => void openHistory(customer)}><History size={16} /></button>
                  {canManage && <button className="icon-button action-button" title="Modifier" onClick={() => openEditor(customer)}><Edit3 size={16} /></button>}
                  {canManage && <button className="icon-button action-button action-danger" title="Supprimer" onClick={() => void remove(customer)}><Trash2 size={16} /></button>}
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>
          {selected && <aside className="customer-detail">
            <div className="customer-detail-heading"><div><span className="customer-avatar customer-avatar-large">{selected.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><div><h2>{selected.name}</h2><p>{selected.phone}</p></div></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Fermer"><X size={17} /></button></div>
            <dl className="customer-contact"><div><dt>E-mail</dt><dd>{selected.email || '—'}</dd></div><div><dt>Pièce d’identité</dt><dd>{selected.identity_number || '—'}</dd></div></dl>
            <div className="customer-history">
              <h3>Historique des réservations</h3>
              {historyLoading ? <div className="loading-state"><span className="spinner" />Chargement…</div> : history.length ? history.map((reservation) => <article key={reservation.id}>
                <div><strong>{reservation.code}</strong><span className={`status-badge status-${reservation.status}`}>{reservation.status}</span></div>
                <p>{reservation.trip ? `${reservation.trip.origin} → ${reservation.trip.destination}` : 'Voyage'}</p>
                <small>{money(reservation.total_amount_xaf)} · {reservation.seat_count} place(s){reservation.seat_number ? ` · siège ${reservation.seat_number}` : ''}</small>
                {reservation.parcel && <small>Colis {reservation.parcel.tracking_number}</small>}
              </article>) : <p className="form-hint">Aucune réservation pour ce client.</p>}
            </div>
          </aside>}
        </div>
      ) : <div className="empty-table"><UserRound size={25} /><strong>Aucun client trouvé</strong><span>Ajoutez un client ou modifiez la recherche.</span></div>}
      <div className="table-pagination"><span>Page {page} sur {lastPage}</span><div><button className="icon-button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label="Page précédente"><ChevronLeft size={17} /></button><button className="icon-button" disabled={page >= lastPage} onClick={() => setPage((current) => current + 1)} aria-label="Page suivante"><ChevronRight size={17} /></button></div></div>
    </section>

    {editor !== undefined && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditor(undefined) }}>
      <section className="modal-card" role="dialog" aria-modal="true">
        <div className="modal-heading"><div><p className="eyebrow">{editor ? 'MODIFICATION' : 'NOUVEAU CLIENT'}</p><h2>{editor ? 'Modifier le client' : 'Ajouter un client'}</h2></div><button className="icon-button" onClick={() => setEditor(undefined)} aria-label="Fermer"><X size={18} /></button></div>
        <form className="form-stack" onSubmit={(event) => void save(event)}>
          <div className="form-grid">
            <label className="field">Nom complet<input required value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} /></label>
            <label className="field">Téléphone<input required value={values.phone} onChange={(event) => setValues((current) => ({ ...current, phone: event.target.value }))} /></label>
            <label className="field">E-mail<input type="email" value={values.email} onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))} /></label>
            <label className="field">Pièce d’identité<input value={values.identity_number} onChange={(event) => setValues((current) => ({ ...current, identity_number: event.target.value }))} /></label>
          </div>
          <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setEditor(undefined)}>Annuler</button><button className="button button-primary" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></div>
        </form>
      </section>
    </div>}
  </div>
}
