import { useEffect, useMemo, useState } from 'react'
import { Archive, BusFront, CalendarDays, Check, ChevronLeft, ChevronRight, CirclePlus, Download, Edit3, History, LoaderCircle, MapPin, Search, Ticket, Trash2, X } from 'lucide-react'
import { api, getErrorMessage } from '../api'
import { useAuth } from '../auth-context'
import { TableSkeleton } from '../components/Skeleton'

type FieldType = 'text' | 'number' | 'email' | 'password' | 'date' | 'datetime-local' | 'select'
type Option = { label: string; value: string }
type Field = {
  key: string
  label: string
  type?: FieldType
  required?: boolean
  options?: Option[]
  remote?: string
  createOnly?: boolean
  editOnly?: boolean
}
type Column = { key: string; label: string; kind?: 'money' | 'date' | 'status' }
type ResourceConfig = {
  title: string
  description: string
  endpoint: string
  columns: Column[]
  fields: Field[]
  canCreate?: boolean
  canEdit?: boolean
  canDelete?: boolean
}
type Item = Record<string, unknown> & { id: string | number }
type PageResult = { data: Item[]; current_page: number; last_page: number; total: number }
type ResourceName = 'vehicles' | 'drivers' | 'trips' | 'reservations' | 'parcels' | 'customers' | 'payments' | 'expenses' | 'users'

const config: Record<ResourceName, ResourceConfig> = {
  vehicles: {
    title: 'Véhicules', description: 'Gérez les véhicules et leurs capacités.', endpoint: '/vehicles',
    columns: [{ key: 'registration_number', label: 'Immatriculation' }, { key: 'make', label: 'Marque' }, { key: 'model', label: 'Modèle' }, { key: 'seats', label: 'Places' }, { key: 'status', label: 'Statut', kind: 'status' }],
    fields: [
      { key: 'registration_number', label: 'Immatriculation', required: true }, { key: 'make', label: 'Marque' },
      { key: 'model', label: 'Modèle' }, { key: 'seats', label: 'Nombre de places', type: 'number', required: true },
      { key: 'status', label: 'Statut', type: 'select', options: options('Actif|active', 'En maintenance|maintenance', 'Inactif|inactive') },
    ],
  },
  drivers: {
    title: 'Chauffeurs', description: 'Consultez et gérez les chauffeurs de votre agence.', endpoint: '/drivers',
    columns: [{ key: 'name', label: 'Nom' }, { key: 'user.name', label: 'Compte utilisateur' }, { key: 'phone', label: 'Téléphone' }, { key: 'license_number', label: 'Permis' }, { key: 'license_expires_at', label: 'Expiration permis', kind: 'date' }, { key: 'status', label: 'Statut', kind: 'status' }],
    fields: [
      { key: 'name', label: 'Nom complet', required: true }, { key: 'phone', label: 'Téléphone', required: true },
      { key: 'user_id', label: 'Compte chauffeur', type: 'select', remote: '/users' },
      { key: 'license_number', label: 'Numéro de permis' }, { key: 'license_expires_at', label: 'Expiration du permis', type: 'date' },
      { key: 'status', label: 'Statut', type: 'select', options: options('Actif|active', 'En congé|on_leave', 'Inactif|inactive') },
    ],
  },
  trips: {
    title: 'Voyages', description: 'Planifiez les départs, itinéraires et places disponibles.', endpoint: '/trips',
    columns: [{ key: 'code', label: 'Référence' }, { key: 'origin', label: 'Départ' }, { key: 'destination', label: 'Destination' }, { key: 'departure_at', label: 'Départ prévu', kind: 'date' }, { key: 'driver.name', label: 'Chauffeur' }, { key: 'vehicle.registration_number', label: 'Véhicule' }, { key: 'ticket_price_xaf', label: 'Prix du billet', kind: 'money' }, { key: 'status', label: 'Statut', kind: 'status' }],
    fields: [
      { key: 'origin', label: 'Ville de départ', required: true }, { key: 'destination', label: 'Destination', required: true },
      { key: 'departure_at', label: 'Date et heure de départ', type: 'datetime-local', required: true },
      { key: 'arrival_at', label: 'Date et heure d’arrivée', type: 'datetime-local', required: true },
      { key: 'driver_id', label: 'Chauffeur', type: 'select', remote: '/drivers', required: false },
      { key: 'vehicle_id', label: 'Véhicule', type: 'select', remote: '/vehicles', required: false },
      { key: 'ticket_price_xaf', label: 'Prix du billet (FCFA)', type: 'number', required: true },
      { key: 'seats_total', label: 'Nombre de places', type: 'number', required: true },
      { key: 'status', label: 'Statut', type: 'select', options: options('Programmé|scheduled', 'Embarquement|boarding', 'Parti|departed', 'Terminé|completed', 'Annulé|cancelled') },
    ],
  },
  reservations: {
    title: 'Réservations', description: 'Créez des réservations, gérez les paiements et émettez les billets.', endpoint: '/reservations',
    columns: [{ key: 'code', label: 'Référence' }, { key: 'customer.name', label: 'Client' }, { key: 'trip.destination', label: 'Destination' }, { key: 'seat_count', label: 'Places' }, { key: 'total_amount_xaf', label: 'Montant', kind: 'money' }, { key: 'status', label: 'Statut', kind: 'status' }],
    fields: [
      { key: 'trip_id', label: 'Voyage', type: 'select', remote: '/trips', required: true, createOnly: true },
      { key: 'customer_id', label: 'Client', type: 'select', remote: '/customers', required: true },
      { key: 'seat_count', label: 'Nombre de places', type: 'number', required: true },
      { key: 'seat_number', label: 'Numéro de siège', createOnly: true },
      { key: 'parcel_id', label: 'Colis associé', type: 'select', remote: '/parcels', createOnly: true },
      { key: 'payment_method', label: 'Paiement immédiat (facultatif)', type: 'select', options: options('Aucun|', 'Espèces|cash', 'Mobile Money|mobile_money', 'Virement|bank_transfer', 'Carte|card'), createOnly: true },
    ],
  },
  parcels: {
    title: 'Colis', description: 'Enregistrez les colis et suivez leur acheminement.', endpoint: '/parcels',
    columns: [{ key: 'tracking_number', label: 'Suivi' }, { key: 'receiver_name', label: 'Destinataire' }, { key: 'origin', label: 'Départ' }, { key: 'destination', label: 'Destination' }, { key: 'price_xaf', label: 'Tarif', kind: 'money' }, { key: 'status', label: 'Statut', kind: 'status' }],
    fields: [
      { key: 'sender_name', label: 'Nom de l’expéditeur', required: true }, { key: 'sender_phone', label: 'Téléphone expéditeur', required: true },
      { key: 'receiver_name', label: 'Nom du destinataire', required: true }, { key: 'receiver_phone', label: 'Téléphone destinataire', required: true },
      { key: 'origin', label: 'Ville de départ', required: true }, { key: 'destination', label: 'Destination', required: true },
      { key: 'description', label: 'Description du colis' }, { key: 'weight_kg', label: 'Poids (kg)', type: 'number' },
      { key: 'price_xaf', label: 'Tarif (FCFA)', type: 'number', required: true },
    ],
  },
  customers: {
    title: 'Clients', description: 'Centralisez les coordonnées et l’historique de vos clients.', endpoint: '/customers',
    columns: [{ key: 'name', label: 'Nom' }, { key: 'phone', label: 'Téléphone' }, { key: 'email', label: 'E-mail' }, { key: 'identity_number', label: 'Pièce d’identité' }],
    fields: [{ key: 'name', label: 'Nom complet', required: true }, { key: 'phone', label: 'Téléphone', required: true }, { key: 'email', label: 'E-mail', type: 'email' }, { key: 'identity_number', label: 'Numéro de pièce' }],
  },
  payments: {
    title: 'Paiements', description: 'Enregistrez les paiements des réservations et des colis.', endpoint: '/payments', canEdit: false, canDelete: false,
    columns: [{ key: 'reference', label: 'Référence' }, { key: 'reservation.code', label: 'Réservation' }, { key: 'parcel.tracking_number', label: 'Colis' }, { key: 'amount_xaf', label: 'Montant', kind: 'money' }, { key: 'method', label: 'Moyen' }, { key: 'status', label: 'Statut', kind: 'status' }, { key: 'paid_at', label: 'Date', kind: 'date' }],
    fields: [
      { key: 'reservation_id', label: 'Réservation (ou laisser vide)', type: 'select', remote: '/reservations' },
      { key: 'parcel_id', label: 'Colis (ou laisser vide)', type: 'select', remote: '/parcels' },
      { key: 'amount_xaf', label: 'Montant (FCFA)', type: 'number', required: true },
      { key: 'method', label: 'Moyen de paiement', type: 'select', required: true, options: options('Espèces|cash', 'Mobile Money|mobile_money', 'Virement|bank_transfer', 'Carte|card') },
      { key: 'status', label: 'Statut', type: 'select', options: options('Payé|completed', 'En attente|pending', 'Échoué|failed') },
    ],
  },
  expenses: {
    title: 'Dépenses', description: 'Enregistrez les charges et suivez leur impact financier.', endpoint: '/expenses',
    columns: [{ key: 'category', label: 'Catégorie' }, { key: 'description', label: 'Description' }, { key: 'amount_xaf', label: 'Montant', kind: 'money' }, { key: 'spent_at', label: 'Date', kind: 'date' }],
    fields: [{ key: 'category', label: 'Catégorie', required: true }, { key: 'description', label: 'Description', required: true }, { key: 'amount_xaf', label: 'Montant (FCFA)', type: 'number', required: true }, { key: 'spent_at', label: 'Date de dépense', type: 'date', required: true }],
  },
  users: {
    title: 'Utilisateurs', description: 'Gérez les accès et les rôles de votre équipe.', endpoint: '/users',
    columns: [{ key: 'name', label: 'Nom' }, { key: 'email', label: 'E-mail' }, { key: 'phone', label: 'Téléphone' }, { key: 'role.name', label: 'Rôle' }, { key: 'is_active', label: 'Compte', kind: 'status' }],
    fields: [
      { key: 'name', label: 'Nom complet', required: true }, { key: 'email', label: 'E-mail', type: 'email', required: true },
      { key: 'phone', label: 'Téléphone' }, { key: 'password', label: 'Mot de passe', type: 'password', required: true, createOnly: true },
      { key: 'role', label: 'Rôle', type: 'select', required: true, options: options('Administrateur|agency_admin', 'Guichetier|guichetier', 'Comptable|comptable', 'Chauffeur|chauffeur', 'Agent de livraison|agent_livraison') },
      { key: 'is_active', label: 'Accès', type: 'select', options: options('Actif|1', 'Désactivé|0'), editOnly: true },
    ],
  },
}

function options(...values: string[]): Option[] {
  return values.map((value) => {
    const [label, optionValue] = value.split('|')
    return { label, value: optionValue }
  })
}

function getNested(record: Item, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (typeof current !== 'object' || current === null) return undefined
    return (current as Record<string, unknown>)[key]
  }, record)
}

function display(value: unknown, column: Column): string {
  if (value === null || value === undefined || value === '') return '—'
  if (column.kind === 'money' && typeof value === 'number') return new Intl.NumberFormat('fr-CM').format(value) + ' FCFA'
  if (column.kind === 'date' && typeof value === 'string') {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    return new Intl.DateTimeFormat('fr-CM', { dateStyle: 'medium', ...(value.includes('T') ? { timeStyle: 'short' as const } : {}) }).format(date)
  }
  if (typeof value === 'boolean') return value ? 'Actif' : 'Désactivé'
  if (column.kind === 'status') return String(value).replaceAll('_', ' ')
  return String(value)
}

function fieldValue(record: Item | null, field: Field): string {
  if (!record || record[field.key] === undefined || record[field.key] === null) return ''
  const value = record[field.key]
  if (field.type === 'datetime-local' && typeof value === 'string') return value.slice(0, 16)
  if (field.key === 'role' && typeof value === 'object' && value !== null && 'slug' in value) return String((value as { slug: string }).slug)
  if (field.key === 'is_active' && typeof value === 'boolean') return value ? '1' : '0'
  return String(value)
}

function nextParcelStatus(status: unknown): string | null {
  const next: Record<string, string> = { registered: 'in_transit', in_transit: 'arrived', arrived: 'delivered' }
  return typeof status === 'string' ? next[status] ?? null : null
}

export default function ResourcePage({ resource }: { resource: ResourceName }) {
  const { can } = useAuth()
  const details = config[resource]
  const canManage = can(`${resource}.manage`)
  const [rows, setRows] = useState<Item[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [editor, setEditor] = useState<Item | null | undefined>(undefined)
  const [values, setValues] = useState<Record<string, string>>({})
  const [remoteOptions, setRemoteOptions] = useState<Record<string, Option[]>>({})
  const [ticket, setTicket] = useState<Item | null>(null)
  const [related, setRelated] = useState<{ title: string; columns: string[]; rows: Item[] } | null>(null)
  const [availability, setAvailability] = useState<{ driverId: number; driverName: string; rows: Item[] } | null>(null)
  const [availabilityValues, setAvailabilityValues] = useState({ starts_at: '', ends_at: '', status: 'available', note: '' })

  useEffect(() => {
    api.get<PageResult>(details.endpoint, { params: { page, per_page: 15, ...(searchQuery ? { search: searchQuery } : {}) } })
      .then(({ data }) => {
        setRows(data.data)
        setLastPage(data.last_page || 1)
        setTotal(data.total || 0)
      })
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
  }, [details.endpoint, page, refreshKey, searchQuery])

  useEffect(() => {
    if (editor === undefined) return
    const fields = details.fields.filter((field) => field.remote)
    if (!fields.length) return
    Promise.all(fields.map(async (field) => {
      const { data } = await api.get<PageResult>(field.remote!, { params: { per_page: 100 } })
      const eligibleItems = field.key === 'user_id'
        ? data.data.filter((item) => (item.role as { slug?: string } | undefined)?.slug === 'chauffeur')
        : data.data
      const options = eligibleItems.map((item) => {
        const label = field.remote === '/trips'
          ? `${String(item.origin)} → ${String(item.destination)} · ${new Date(String(item.departure_at)).toLocaleDateString('fr-CM')}`
          : field.remote === '/reservations' || field.remote === '/parcels'
            ? String(item.code ?? item.tracking_number ?? item.id)
            : String(item.name ?? item.registration_number ?? item.id)
        return { label, value: String(item.id) }
      })
      return [field.key, options] as const
    })).then((entries) => setRemoteOptions((current) => ({ ...current, ...Object.fromEntries(entries) })))
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
  }, [editor, details.fields, resource])

  function openEditor(record: Item | null = null) {
    setError('')
    setNotice('')
    setValues(Object.fromEntries(details.fields
      .filter((field) => !(record ? field.createOnly : field.editOnly))
      .map((field) => [field.key, fieldValue(record, field)])))
    setEditor(record)
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))
      if (editor) await api.put(`${details.endpoint}/${editor.id}`, payload)
      else await api.post(details.endpoint, payload)
      setEditor(undefined)
      setNotice(editor ? 'Les modifications ont été enregistrées.' : 'L’élément a été créé.')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  async function remove(record: Item) {
    const prompt = resource === 'users' ? 'Désactiver cet utilisateur ?' : 'Supprimer cet élément ?'
    if (!window.confirm(prompt)) return
    setError('')
    setNotice('')
    try {
      await api.delete(`${details.endpoint}/${record.id}`)
      setNotice(resource === 'users' ? 'Utilisateur désactivé.' : 'Élément supprimé.')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function parcelStatus(record: Item) {
    const next = nextParcelStatus(record.status)
    if (!next) return
    if (!window.confirm(`Confirmer le nouveau statut : ${next.replaceAll('_', ' ')} ?`)) return
    setError('')
    try {
      await api.patch(`/parcels/${record.id}/status`, { status: next })
      setNotice('Le statut et le suivi du colis ont été mis à jour.')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function cancelReservation(record: Item) {
    if (!window.confirm('Annuler cette réservation ?')) return
    setError('')
    try {
      await api.patch(`/reservations/${record.id}/cancel`)
      setNotice('Réservation annulée.')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function openTicket(record: Item) {
    try {
      const { data } = await api.get<Item>(`/reservations/${record.id}/ticket`)
      setTicket(data)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function downloadTicket(record: Item) {
    setError('')
    try {
      const { data } = await api.get<Blob>(`/reservations/${record.id}/ticket/download`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = `ticket-${String(record.code)}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function showRelated(record: Item) {
    setError('')
    try {
      if (resource === 'customers') {
        const { data } = await api.get<{ reservations: Item[] }>(`/customers/${record.id}/history`)
        setRelated({ title: `Historique de ${String(record.name)}`, columns: ['code', 'trip.origin', 'trip.destination', 'seat_count', 'status'], rows: data.reservations })
      } else if (resource === 'drivers') {
        const { data } = await api.get<{ trips: Item[] }>(`/drivers/${record.id}/trips`)
        setRelated({ title: `Voyages de ${String(record.name)}`, columns: ['origin', 'destination', 'departure_at', 'status'], rows: data.trips })
      } else if (resource === 'parcels') {
        const { data } = await api.get<{ events: Item[] }>(`/parcels/${record.id}/tracking`)
        setRelated({ title: `Suivi ${String(record.tracking_number)}`, columns: ['status', 'location', 'note', 'created_at'], rows: data.events })
      }
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function showAvailability(record: Item) {
    setError('')
    try {
      const { data } = await api.get<Item[]>(`/drivers/${record.id}/availability`)
      setAvailability({ driverId: Number(record.id), driverName: String(record.name), rows: data })
      setAvailabilityValues({ starts_at: '', ends_at: '', status: 'available', note: '' })
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function saveAvailability(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!availability) return
    try {
      const { data } = await api.post<Item>(`/drivers/${availability.driverId}/availability`, availabilityValues)
      setAvailability((current) => current ? { ...current, rows: [...current.rows, data].sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at))) } : current)
      setAvailabilityValues({ starts_at: '', ends_at: '', status: 'available', note: '' })
      setNotice('Disponibilité enregistrée.')
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function deleteAvailability(id: string | number) {
    if (!availability) return
    try {
      await api.delete(`/drivers/${availability.driverId}/availability/${id}`)
      setAvailability((current) => current ? { ...current, rows: current.rows.filter((row) => row.id !== id) } : current)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function completePayment(record: Item) {
    try {
      await api.patch(`/payments/${record.id}/status`, { status: 'completed' })
      setNotice('Paiement confirmé.')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const visibleFields = useMemo(() => details.fields.filter((field) => !(editor ? field.createOnly : field.editOnly)), [details.fields, editor])
  const canDelete = details.canDelete !== false

  return (
    <div className="page-stack">
      <div className="page-heading resource-heading">
        <div><p className="eyebrow">GESTION DE L’AGENCE</p><h1>{details.title}</h1><p className="page-subtitle">{details.description}</p></div>
        {canManage && details.canCreate !== false && <button className="button button-primary" onClick={() => openEditor()}><CirclePlus size={17} /> Nouveau</button>}
      </div>
      {notice && <div className="alert alert-success"><Check size={17} />{notice}<button className="alert-close" onClick={() => setNotice('')} aria-label="Fermer"><X size={15} /></button></div>}
      {error && <div className="alert alert-error">{error}<button className="alert-close" onClick={() => setError('')} aria-label="Fermer"><X size={15} /></button></div>}
      <section className="table-card">
        <div className="table-toolbar">
          <div className="table-total"><strong>{total.toLocaleString('fr-CM')}</strong> éléments</div>
          <form className="search-field" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearchQuery(search.trim()) }}>
            <Search size={16} /><input placeholder={`Rechercher ${details.title.toLowerCase()}…`} value={search} onChange={(event) => setSearch(event.target.value)} />
            {search && <button type="button" className="clear-search" onClick={() => { setSearch(''); setSearchQuery('') }} aria-label="Effacer"><X size={14} /></button>}
          </form>
        </div>
        {loading ? <TableSkeleton rows={7} /> : rows.length === 0 ? <div className="empty-table"><Archive size={25} /><strong>Aucun élément pour le moment</strong><span>Ajoutez un nouvel élément pour commencer.</span></div> : (
          <div className="table-scroll"><table><thead><tr>{details.columns.map((column) => <th key={column.key}>{column.label}</th>)}<th className="actions-heading">Actions</th></tr></thead><tbody>
            {rows.map((row) => <tr key={row.id}>
              {details.columns.map((column) => {
                const value = getNested(row, column.key)
                return <td key={column.key}>{column.kind === 'status' ? <span className={`status-badge status-${String(value).replaceAll('_', '-')}`}>{display(value, column)}</span> : display(value, column)}</td>
              })}
              <td><div className="row-actions">
                {resource === 'reservations' && can('reservations.view') && <button className="icon-button action-button" onClick={() => void openTicket(row)} title="Consulter le billet"><Ticket size={16} /></button>}
                {resource === 'reservations' && canManage && row.status !== 'cancelled' && <button className="icon-button action-button" onClick={() => void cancelReservation(row)} title="Annuler"><X size={16} /></button>}
                {resource === 'parcels' && <button className="icon-button action-button" onClick={() => void showRelated(row)} title="Historique du suivi"><MapPin size={16} /></button>}
                {resource === 'parcels' && canManage && nextParcelStatus(row.status) && <button className="icon-button action-button" onClick={() => void parcelStatus(row)} title={`Passer à l’état ${nextParcelStatus(row.status)}`}><Check size={16} /></button>}
                {resource === 'customers' && <button className="icon-button action-button" onClick={() => void showRelated(row)} title="Historique client"><History size={16} /></button>}
                {resource === 'drivers' && <button className="icon-button action-button" onClick={() => void showRelated(row)} title="Voyages du chauffeur"><BusFront size={16} /></button>}
                {resource === 'drivers' && canManage && <button className="icon-button action-button" onClick={() => void showAvailability(row)} title="Gérer les disponibilités"><CalendarDays size={16} /></button>}
                {resource === 'payments' && canManage && row.status === 'pending' && <button className="icon-button action-button" onClick={() => void completePayment(row)} title="Confirmer le paiement"><Check size={16} /></button>}
                {canManage && details.canEdit !== false && resource !== 'payments' && <button className="icon-button action-button" onClick={() => openEditor(row)} title="Modifier"><Edit3 size={16} /></button>}
                {canManage && canDelete && <button className="icon-button action-button action-danger" onClick={() => void remove(row)} title={resource === 'users' ? 'Désactiver' : 'Supprimer'}><Trash2 size={16} /></button>}
              </div></td>
            </tr>)}
          </tbody></table></div>
        )}
        <div className="table-pagination"><span>Page {page} sur {lastPage}</span><div><button className="icon-button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} aria-label="Page précédente"><ChevronLeft size={17} /></button><button className="icon-button" disabled={page >= lastPage} onClick={() => setPage((current) => Math.min(lastPage, current + 1))} aria-label="Page suivante"><ChevronRight size={17} /></button></div></div>
      </section>

      {editor !== undefined && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditor(undefined) }}>
        <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="editor-title">
          <div className="modal-heading"><div><p className="eyebrow">{editor ? 'MODIFICATION' : 'NOUVEL ÉLÉMENT'}</p><h2 id="editor-title">{editor ? `Modifier ${details.title.toLowerCase()}` : `Créer ${details.title.toLowerCase()}`}</h2></div><button className="icon-button" onClick={() => setEditor(undefined)} aria-label="Fermer"><X size={19} /></button></div>
          <form className="form-stack modal-form" onSubmit={(event) => void save(event)}>
            <div className="form-grid">{visibleFields.map((field) => {
              const choices = field.options ?? remoteOptions[field.key] ?? []
              return <label className="field" key={field.key}><span>{field.label}</span>
                {field.type === 'select' ? <select required={field.required} value={values[field.key] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}>
                  <option value="">Sélectionner…</option>{choices.map((option) => <option value={option.value} key={`${option.value}-${option.label}`}>{option.label}</option>)}
                </select> : <input type={field.type ?? 'text'} required={field.required} min={field.type === 'number' ? '0' : undefined} step={field.type === 'number' ? 'any' : undefined} value={values[field.key] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} />}
              </label>
            })}</div>
            {resource === 'payments' && <p className="form-hint">Renseignez une réservation ou un colis. Un paiement ne peut être rattaché qu’à un seul élément.</p>}
            {error && <div className="alert alert-error">{error}</div>}
            <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setEditor(undefined)}>Annuler</button><button className="button button-primary" disabled={busy}>{busy && <LoaderCircle className="spin" size={16} />}{editor ? 'Enregistrer' : 'Créer'}</button></div>
          </form>
        </section>
      </div>}

      {ticket && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setTicket(null) }}><section className="modal-card ticket-modal" role="dialog" aria-modal="true">
        <div className="modal-heading"><div><p className="eyebrow">BILLET DE VOYAGE</p><h2>{String(ticket.code)}</h2></div><button className="icon-button" onClick={() => setTicket(null)} aria-label="Fermer"><X size={19} /></button></div>
        <div className="ticket-details"><p><span>Passager</span><strong>{String((ticket.customer as Record<string, unknown> | undefined)?.name ?? '—')}</strong></p><p><span>Itinéraire</span><strong>{String((ticket.trip as Record<string, unknown> | undefined)?.origin ?? '—')} → {String((ticket.trip as Record<string, unknown> | undefined)?.destination ?? '—')}</strong></p><p><span>Places</span><strong>{String(ticket.seat_count)}</strong></p><p><span>Billet</span><strong>{String(((ticket.tickets as Item[] | undefined)?.[0])?.ticket_number ?? '—')}</strong></p></div>
        <div className="modal-actions"><button className="button button-secondary" onClick={() => setTicket(null)}>Fermer</button><button className="button button-primary" onClick={() => void downloadTicket(ticket)}><Download size={16} /> Télécharger PDF</button></div>
      </section></div>}

      {related && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRelated(null) }}><section className="modal-card" role="dialog" aria-modal="true">
        <div className="modal-heading"><div><p className="eyebrow">DOSSIER</p><h2>{related.title}</h2></div><button className="icon-button" onClick={() => setRelated(null)} aria-label="Fermer"><X size={19} /></button></div>
        {related.rows.length ? <div className="table-scroll"><table><thead><tr>{related.columns.map((column) => <th key={column}>{column.replaceAll('.', ' ')}</th>)}</tr></thead><tbody>{related.rows.map((row) => <tr key={row.id}>{related.columns.map((column) => <td key={column}>{display(getNested(row, column), { key: column, label: column, kind: column.includes('at') ? 'date' : undefined })}</td>)}</tr>)}</tbody></table></div> : <div className="empty-table">Aucun historique à afficher.</div>}
      </section></div>}

      {availability && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAvailability(null) }}><section className="modal-card" role="dialog" aria-modal="true">
        <div className="modal-heading"><div><p className="eyebrow">PLANNING CHAUFFEUR</p><h2>{availability.driverName}</h2></div><button className="icon-button" onClick={() => setAvailability(null)} aria-label="Fermer"><X size={19} /></button></div>
        {canManage && <form className="availability-form" onSubmit={(event) => void saveAvailability(event)}>
          <label className="field"><span>Début</span><input type="datetime-local" required value={availabilityValues.starts_at} onChange={(event) => setAvailabilityValues((current) => ({ ...current, starts_at: event.target.value }))} /></label>
          <label className="field"><span>Fin</span><input type="datetime-local" required value={availabilityValues.ends_at} onChange={(event) => setAvailabilityValues((current) => ({ ...current, ends_at: event.target.value }))} /></label>
          <label className="field"><span>État</span><select value={availabilityValues.status} onChange={(event) => setAvailabilityValues((current) => ({ ...current, status: event.target.value }))}><option value="available">Disponible</option><option value="unavailable">Indisponible</option><option value="leave">Congé</option></select></label>
          <label className="field"><span>Note (facultatif)</span><input value={availabilityValues.note} onChange={(event) => setAvailabilityValues((current) => ({ ...current, note: event.target.value }))} /></label>
          <button className="button button-primary" type="submit"><CirclePlus size={16} /> Ajouter une disponibilité</button>
        </form>}
        {availability.rows.length ? <div className="table-scroll availability-list"><table><thead><tr><th>Début</th><th>Fin</th><th>Statut</th><th>Note</th>{canManage && <th />}</tr></thead><tbody>{availability.rows.map((row) => <tr key={row.id}><td>{display(row.starts_at, { key: 'starts_at', label: 'Début', kind: 'date' })}</td><td>{display(row.ends_at, { key: 'ends_at', label: 'Fin', kind: 'date' })}</td><td>{String(row.status)}</td><td>{String(row.note ?? '—')}</td>{canManage && <td><button className="icon-button action-danger" onClick={() => void deleteAvailability(row.id)} aria-label="Supprimer la disponibilité"><Trash2 size={15} /></button></td>}</tr>)}</tbody></table></div> : <div className="empty-table">Aucune disponibilité enregistrée.</div>}
      </section></div>}
    </div>
  )
}
