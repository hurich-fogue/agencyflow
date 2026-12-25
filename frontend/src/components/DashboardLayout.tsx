import { useEffect, useRef, useState } from 'react'
import {
  Archive, Bell, BusFront, ChartNoAxesCombined, CircleDollarSign, CreditCard,
  LayoutDashboard, LayoutGrid, LogOut, Menu, MessageCircle, Moon, Package, Settings, Sun, Users, UserRound, X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth-context'
import { api } from '../api'

type NavItem = { label: string; path: string; icon: LucideIcon; permission?: string }
const sections: { title: string; items: NavItem[] }[] = [
  { title: 'Vue d’ensemble', items: [{ label: 'Tableau de bord', path: '/', icon: LayoutDashboard, permission: 'dashboard.view' }] },
  { title: 'Opérations', items: [
    { label: 'Voyages', path: '/trips', icon: BusFront, permission: 'trips.view' },
    { label: 'Réservations', path: '/reservations', icon: Archive, permission: 'reservations.view' },
    { label: 'Colis', path: '/parcels', icon: Package, permission: 'parcels.view' },
    { label: 'Clients', path: '/customers', icon: Users, permission: 'customers.view' },
  ] },
  { title: 'Équipe', items: [{ label: 'Messagerie', path: '/messages', icon: MessageCircle }] },
  { title: 'Flotte', items: [
    { label: 'Véhicules', path: '/vehicles', icon: BusFront, permission: 'vehicles.view' },
    { label: 'Chauffeurs', path: '/drivers', icon: UserRound, permission: 'drivers.view' },
  ] },
  { title: 'Finance', items: [
    { label: 'Paiements', path: '/payments', icon: CreditCard, permission: 'payments.view' },
    { label: 'Dépenses', path: '/expenses', icon: CircleDollarSign, permission: 'expenses.view' },
    { label: 'Rapports', path: '/reports', icon: ChartNoAxesCombined, permission: 'reports.view' },
    { label: 'Abonnement', path: '/billing', icon: Settings, permission: 'billing.manage' },
  ] },
]

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function pageTitle(pathname: string) {
  if (pathname === '/') return 'Tableau de bord'
  const item = sections.flatMap((section) => section.items).find((entry) => entry.path === pathname)
  if (item) return item.label
  if (pathname === '/users') return 'Utilisateurs'
  if (pathname === '/notifications') return 'Notifications'
  if (pathname === '/messages') return 'Messagerie'
  if (pathname === '/dashboard/widgets') return 'Widgets'
  return 'AgencyFlow'
}

export default function DashboardLayout() {
  const { user, can, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('agencyflow_theme') === 'dark')
  const [premium, setPremium] = useState(false)
  const [topbarFloating, setTopbarFloating] = useState(false)
  const dashboardMainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const main = dashboardMainRef.current
    if (!main) return

    let resetTimer: number | undefined
    let touchStartY = 0
    let touchActive = false

    const isAtPageBottom = () => {
      const remaining = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight)
      return remaining <= 8
    }

    const bounce = (distance = 12) => {
      window.clearTimeout(resetTimer)
      main.style.setProperty('--bottom-bounce', `${-Math.min(distance, 18)}px`)
      resetTimer = window.setTimeout(() => main.style.setProperty('--bottom-bounce', '0px'), 140)
    }

    const onWheel = (event: WheelEvent) => {
      if (event.deltaY > 0 && isAtPageBottom()) bounce(8 + Math.min(Math.abs(event.deltaY) / 28, 10))
    }

    const onTouchStart = (event: TouchEvent) => {
      touchStartY = event.touches[0]?.clientY ?? 0
      touchActive = isAtPageBottom()
    }

    const onTouchMove = (event: TouchEvent) => {
      if (!touchActive) return
      const currentY = event.touches[0]?.clientY ?? touchStartY
      if (currentY < touchStartY) bounce(Math.min((touchStartY - currentY) * 0.18, 18))
    }

    const onTouchEnd = () => {
      touchActive = false
      main.style.setProperty('--bottom-bounce', '0px')
    }

    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onTouchEnd)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.clearTimeout(resetTimer)
    }
  }, [])

  useEffect(() => {
    const updateTopbar = () => setTopbarFloating(window.scrollY > 36)
    updateTopbar()
    window.addEventListener('scroll', updateTopbar, { passive: true })
    return () => window.removeEventListener('scroll', updateTopbar)
  }, [])

  useEffect(() => {
    api.get<{ plan?: { slug?: string } }>('/billing/subscription')
      .then(({ data }) => setPremium(data.plan?.slug === 'premium'))
      .catch(() => setPremium(false))
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  function toggleTheme() {
    const next = !darkMode
    setDarkMode(next)
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('agencyflow_theme', next ? 'dark' : 'light')
  }

  async function logout() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="humdash-shell lg:grid lg:grid-cols-[16rem_1fr]">
      {sidebarOpen && <button className="hum-sidebar-backdrop" aria-label="Fermer le menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`hum-sidebar offcanvas-lg offcanvas-start w-64 border-subtle bg-subtle lg:sticky lg:top-0 lg:h-dvh lg:border-e${sidebarOpen ? ' show' : ''}`} aria-label="Navigation principale">
        <div className="flex h-(--topbar-height) shrink-0 items-center justify-between px-6">
          <NavLink to="/" className="flex items-center gap-2 text-xl font-bold text-default no-underline" onClick={() => setSidebarOpen(false)}>
            <span className="hum-brand-mark"><BusFront size={21} /></span>
            <span>Agency<span className="text-primary">Flow</span></span>
          </NavLink>
          <button type="button" className="btn btn-icon -me-3 lg:hidden" aria-label="Fermer le menu" onClick={() => setSidebarOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="mx-4 mb-5 mt-4 flex items-center gap-3 rounded-lg border border-subtle bg-default px-3 py-3">
          <span className="avatar avatar-sm"><span className="avatar-name rounded-full bg-primary-lighter text-primary">{initials(user?.agency?.name ?? user?.name ?? 'AF')}</span></span>
          <span className="min-w-0 grow">
            <span className="block truncate text-sm font-semibold text-default">{user?.agency?.name ?? 'Espace plateforme'}</span>
            <span className="block truncate text-xs text-muted">{user?.agency?.city ?? 'Administration'}</span>
          </span>
          <span className="size-2 rounded-full bg-success" aria-label="Compte actif" />
        </div>

        <nav className="grow overflow-y-auto px-4 pb-6">
          {sections.map((section) => {
            const visible = section.items.filter((item) => !item.permission || can(item.permission))
            if (!visible.length) return null
            return (
              <section className="mb-5" key={section.title}>
                <p className="mb-2 px-3 text-xs font-medium text-subtle uppercase">{section.title}</p>
                <div className="list-group gap-1 bg-transparent">
                  {visible.map(({ label, path, icon: Icon }) => (
                    <NavLink
                      end={path === '/'}
                      to={path}
                      key={path}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) => `list-group-item list-group-item-action flex items-center gap-3 rounded-lg border-0 py-2.5 text-sm ${isActive ? 'active font-medium' : 'text-muted'}`}
                    >
                      <Icon size={18} strokeWidth={1.8} />
                      {label}
                    </NavLink>
                  ))}
                  {premium && section.title === 'Vue d’ensemble' && (
                    <NavLink
                      to="/dashboard/widgets"
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) => `list-group-item list-group-item-action flex items-center gap-3 rounded-lg border-0 py-2.5 text-sm ${isActive ? 'active font-medium' : 'text-muted'}`}
                    >
                      <LayoutGrid size={18} strokeWidth={1.8} />Widgets
                    </NavLink>
                  )}
                </div>
              </section>
            )
          })}
          {(can('users.manage') || can('notifications.view')) && (
            <section className="mb-5">
              <p className="mb-2 px-3 text-xs font-medium text-subtle uppercase">Administration</p>
              <div className="list-group gap-1 bg-transparent">
                {can('users.manage') && <NavLink to="/users" onClick={() => setSidebarOpen(false)} className={({ isActive }) => `list-group-item list-group-item-action flex items-center gap-3 rounded-lg border-0 py-2.5 text-sm ${isActive ? 'active font-medium' : 'text-muted'}`}><Users size={18} />Utilisateurs</NavLink>}
                <NavLink to="/notifications" onClick={() => setSidebarOpen(false)} className={({ isActive }) => `list-group-item list-group-item-action flex items-center gap-3 rounded-lg border-0 py-2.5 text-sm ${isActive ? 'active font-medium' : 'text-muted'}`}><Bell size={18} />Notifications</NavLink>
              </div>
            </section>
          )}
        </nav>
        <div className="border-t border-subtle px-4 py-4">
          <button className="list-group-item list-group-item-action flex w-full items-center gap-3 rounded-lg border-0 py-2.5 text-sm text-muted" onClick={() => void logout()}>
            <LogOut size={18} />Déconnexion
          </button>
          <p className="mb-0 mt-3 px-3 text-xs text-subtle">AgencyFlow · Transport interurbain</p>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className={`hum-topbar${topbarFloating ? ' hum-topbar-floating' : ''}`}>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button type="button" className="btn btn-icon lg:hidden" aria-label="Ouvrir le menu" onClick={() => setSidebarOpen(true)}>
              <Menu size={19} />
            </button>
            <div className="hum-topbar-heading">
              <span className="hum-topbar-context">Espace agence</span>
              <h1 className="hum-topbar-title">{pageTitle(location.pathname)}</h1>
            </div>
          </div>
          <div className="hum-topbar-actions">
            <NavLink to="/notifications" className="btn btn-circle btn-text-neutral hum-topbar-icon" aria-label="Notifications">
              <Bell size={19} />
            </NavLink>
            <button type="button" className="btn btn-circle btn-text-neutral hum-topbar-icon" aria-label={darkMode ? 'Activer le thème clair' : 'Activer le thème sombre'} onClick={toggleTheme}>
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <div className="hum-topbar-profile">
              <span className="hum-profile-avatar">{initials(user?.name ?? 'AF')}</span>
              <span className="hum-profile-copy"><strong>{user?.name}</strong><span>{user?.role?.name ?? 'Utilisateur'}</span></span>
            </div>
          </div>
        </header>
        <main ref={dashboardMainRef} className="hum-dashboard-main grow p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  )
}
