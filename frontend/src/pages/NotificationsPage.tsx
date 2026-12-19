import { useEffect, useState } from 'react'
import { Bell, Check, CheckCheck } from 'lucide-react'
import { api, getErrorMessage } from '../api'
import { NotificationsSkeleton } from '../components/Skeleton'

type Notification = { id: string; title: string; body: string; created_at: string; read_at: string | null }
type PageResult = { data: Notification[] }

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<PageResult>('/notifications')
      .then(({ data }) => setItems(data.data))
      .catch((reason: unknown) => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])

  async function markRead(id: string) {
    try {
      const { data } = await api.patch<Notification>(`/notifications/${id}/read`)
      setItems((current) => current.map((item) => item.id === id ? data : item))
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">CENTRE DE NOTIFICATIONS</p><h1>Notifications</h1><p className="page-subtitle">Les informations récentes concernant votre espace.</p></div></div>
    {error && <div className="alert alert-error">{error}</div>}
    <section className="notifications-card">
      {loading ? <NotificationsSkeleton /> : items.length ? items.map((item) => <article className={`notification-item${item.read_at ? '' : ' notification-unread'}`} key={item.id}>
        <div className="notification-icon"><Bell size={18} /></div><div className="notification-copy"><strong>{item.title}</strong><p>{item.body}</p><time>{new Date(item.created_at).toLocaleString('fr-CM')}</time></div>
        {!item.read_at && <button className="icon-button" aria-label="Marquer comme lu" title="Marquer comme lu" onClick={() => void markRead(item.id)}><Check size={17} /></button>}
        {item.read_at && <span className="notification-read"><CheckCheck size={16} /> Lu</span>}
      </article>) : <div className="empty-table"><Bell size={25} /><strong>Aucune notification</strong><span>Vous êtes à jour.</span></div>}
    </section>
  </div>
}
