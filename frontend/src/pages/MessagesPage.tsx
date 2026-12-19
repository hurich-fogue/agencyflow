import { useEffect, useState } from 'react'
import { ArrowLeft, MessageCircle, Plus, Search, Send, UserRound, X } from 'lucide-react'
import { api, getErrorMessage } from '../api'
import { useAuth } from '../auth-context'
import { MessagesSkeleton } from '../components/Skeleton'

type Contact = { id: number; name: string; email: string }
type Message = {
  id: number
  sender_id: number
  body: string
  created_at: string
  sender?: { id: number; name: string }
}
type Conversation = {
  id: number
  contact: Contact
  last_message: Message | null
  unread_count: number
  updated_at: string
}
type PageResult<T> = { data: T[] }

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function messageTime(value: string) {
  return new Intl.DateTimeFormat('fr-CM', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export default function MessagesPage() {
  const { user } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [staff, setStaff] = useState<Contact[]>([])
  const [staffDialog, setStaffDialog] = useState(false)
  const [staffSearch, setStaffSearch] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const activeConversationId = activeConversation?.id

  useEffect(() => {
    const interval = window.setInterval(() => setRefreshKey((current) => current + 1), 10000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    let cancelled = false
    api.get<PageResult<Conversation>>('/messages/conversations', { params: { per_page: 100 } })
      .then(({ data }) => {
        if (cancelled) return
        setConversations(data.data)
        setActiveConversation((current) => current
          ? data.data.find((conversation) => conversation.id === current.id) ?? current
          : data.data[0] ?? null)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(getErrorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [refreshKey])

  useEffect(() => {
    if (activeConversationId === undefined) return
    let cancelled = false
    async function refreshMessages() {
      try {
        await api.patch(`/messages/conversations/${activeConversationId}/read`)
        const { data } = await api.get<PageResult<Message>>(`/messages/conversations/${activeConversationId}/messages`, { params: { per_page: 100 } })
        if (!cancelled) {
          setMessages(data.data)
          setConversations((current) => current.map((conversation) => conversation.id === activeConversationId
            ? { ...conversation, unread_count: 0 }
            : conversation))
        }
      } catch (reason) {
        if (!cancelled) setError(getErrorMessage(reason))
      } finally {
        if (!cancelled) setLoadingMessages(false)
      }
    }

    void refreshMessages()
    const interval = window.setInterval(() => void refreshMessages(), 5000)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [activeConversationId])

  useEffect(() => {
    if (!staffDialog) return
    let cancelled = false
    api.get<PageResult<Contact>>('/messages/staff', {
      params: { per_page: 100, ...(staffSearch ? { search: staffSearch } : {}) },
    })
      .then(({ data }) => {
        if (!cancelled) setStaff(data.data)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(getErrorMessage(reason))
      })
    return () => { cancelled = true }
  }, [staffDialog, staffSearch])

  async function startConversation(contact: Contact) {
    setError('')
    try {
      const { data } = await api.post<Conversation>('/messages/conversations', { recipient_id: contact.id })
      setStaffDialog(false)
      setStaffSearch('')
      if (activeConversation?.id !== data.id) setLoadingMessages(true)
      setActiveConversation(data)
      setConversations((current) => [data, ...current.filter((conversation) => conversation.id !== data.id)])
      setMessages([])
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeConversation || !body.trim() || sending) return
    setSending(true)
    setError('')
    try {
      const { data } = await api.post<Message>(`/messages/conversations/${activeConversation.id}/messages`, { body })
      setMessages((current) => [...current, data])
      setBody('')
      setRefreshKey((current) => current + 1)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setSending(false)
    }
  }

  return <div className="page-stack">
    <div className="page-heading">
      <div><p className="eyebrow">COMMUNICATION INTERNE</p><h1>Messagerie</h1><p className="page-subtitle">Échangez directement avec les membres de votre agence.</p></div>
      <button className="button button-primary" onClick={() => { setError(''); setStaffDialog(true) }}><Plus size={16} />Nouveau message</button>
    </div>
    {error && <div className="alert alert-error">{error}<button className="alert-close" aria-label="Fermer" onClick={() => setError('')}><X size={15} /></button></div>}

    {loading ? <MessagesSkeleton /> : <section className={`messaging-panel${activeConversation ? ' messaging-has-active' : ''}`}>
      <aside className="messaging-sidebar" aria-label="Conversations">
        <div className="messaging-sidebar-heading"><div><strong>Conversations</strong><span>{conversations.length} discussion{conversations.length === 1 ? '' : 's'}</span></div><button className="icon-button" aria-label="Nouveau message" title="Nouveau message" onClick={() => setStaffDialog(true)}><Plus size={18} /></button></div>
        {conversations.length ? <div className="messaging-thread-list">
          {conversations.map((conversation) => <button
            type="button"
            className={`messaging-thread${activeConversation?.id === conversation.id ? ' is-selected' : ''}`}
            key={conversation.id}
            onClick={() => {
              if (activeConversation?.id !== conversation.id) setLoadingMessages(true)
              setActiveConversation(conversation)
            }}
          >
            <span className="messaging-avatar">{initials(conversation.contact.name)}</span>
            <span className="messaging-thread-copy">
              <span className="messaging-thread-title"><strong>{conversation.contact.name}</strong><time>{conversation.last_message ? messageTime(conversation.last_message.created_at) : ''}</time></span>
              <span className="messaging-thread-preview">{conversation.last_message?.body ?? 'Commencez la conversation'}</span>
            </span>
            {conversation.unread_count > 0 && <span className="messaging-unread">{conversation.unread_count}</span>}
          </button>)}
        </div> : <div className="messaging-empty-list"><MessageCircle size={23} /><strong>Aucune conversation</strong><span>Lancez un échange avec un membre de l’équipe.</span><button className="button button-secondary button-small" onClick={() => setStaffDialog(true)}><Plus size={14} />Nouveau message</button></div>}
      </aside>

      <section className="messaging-chat" aria-label="Conversation">
        {activeConversation ? <>
          <header className="messaging-chat-header">
            <button type="button" className="icon-button messaging-back" aria-label="Retour aux conversations" onClick={() => setActiveConversation(null)}><ArrowLeft size={18} /></button>
            <span className="messaging-avatar">{initials(activeConversation.contact.name)}</span>
            <span className="messaging-contact-copy"><strong>{activeConversation.contact.name}</strong><span>{activeConversation.contact.email}</span></span>
          </header>
          <div className="messaging-message-list">
            {loadingMessages ? <div className="loading-state"><span className="spinner" />Chargement des messages…</div> : messages.length ? messages.map((message) => {
              const isMine = message.sender_id === user?.id
              return <article className={`messaging-message${isMine ? ' is-mine' : ''}`} key={message.id}>
                <p>{message.body}</p><time>{messageTime(message.created_at)}</time>
              </article>
            }) : <div className="messaging-empty-chat"><MessageCircle size={28} /><strong>Votre conversation commence ici</strong><span>Envoyez un premier message à {activeConversation.contact.name}.</span></div>}
          </div>
          <form className="messaging-compose" onSubmit={(event) => void sendMessage(event)}>
            <input aria-label="Votre message" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Écrire un message…" maxLength={5000} />
            <button type="submit" className="button button-primary" disabled={!body.trim() || sending} aria-label="Envoyer le message">{sending ? <span className="spin" /> : <Send size={16} />}<span>Envoyer</span></button>
          </form>
        </> : <div className="messaging-empty-chat"><MessageCircle size={32} /><strong>Sélectionnez une conversation</strong><span>Ou commencez une nouvelle discussion avec votre équipe.</span><button className="button button-primary" onClick={() => setStaffDialog(true)}><Plus size={15} />Nouveau message</button></div>}
      </section>
    </section>}

    {staffDialog && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setStaffDialog(false) }}>
      <section className="modal-card messaging-staff-modal" role="dialog" aria-modal="true" aria-labelledby="messaging-staff-title">
        <header className="modal-heading"><div><p className="eyebrow">ÉQUIPE AGENCYFLOW</p><h2 id="messaging-staff-title">Nouveau message</h2></div><button className="icon-button" aria-label="Fermer" onClick={() => setStaffDialog(false)}><X size={18} /></button></header>
        <label className="search-field messaging-staff-search"><Search size={16} /><input autoFocus value={staffSearch} onChange={(event) => setStaffSearch(event.target.value)} placeholder="Rechercher un membre…" /></label>
        <div className="messaging-staff-list">
          {staff.length ? staff.map((contact) => <button className="messaging-staff-option" key={contact.id} onClick={() => void startConversation(contact)}>
            <span className="messaging-avatar"><UserRound size={17} /></span><span><strong>{contact.name}</strong><small>{contact.email}</small></span><MessageCircle size={17} />
          </button>) : <div className="empty-table"><UserRound size={23} /><strong>Aucun membre trouvé</strong><span>Vérifiez votre recherche.</span></div>}
        </div>
      </section>
    </div>}
  </div>
}
