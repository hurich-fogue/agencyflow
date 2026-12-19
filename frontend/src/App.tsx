import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth'
import { useAuth } from './auth-context'
import DashboardLayout from './components/DashboardLayout'
import { Skeleton, TableSkeleton } from './components/Skeleton'
import { startScrollReveal } from './scroll-reveal'

const BillingPage = lazy(() => import('./pages/BillingPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CustomersPage = lazy(() => import('./pages/CustomersPage'))
const DashboardWidgetsPage = lazy(() => import('./pages/DashboardWidgetsPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const MessagesPage = lazy(() => import('./pages/MessagesPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ResourcePage = lazy(() => import('./pages/ResourcePage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const SuperAdminPage = lazy(() => import('./pages/SuperAdminPage'))

function TenantProtected({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth()
  if (!token) return <Navigate to="/login" replace />
  return user?.role?.slug === 'super_admin' ? <Navigate to="/super-admin" replace /> : children
}

function PlatformProtected({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth()
  if (!token) return <Navigate to="/login" replace />
  return user?.role?.slug === 'super_admin' ? children : <Navigate to="/" replace />
}

function Guest({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth()
  if (!token) return children
  return <Navigate to={user?.role?.slug === 'super_admin' ? '/super-admin' : '/'} replace />
}

function AppRoutes() {
  return (
    <Suspense fallback={<div className="page-stack app-route-skeleton" aria-label="Chargement de la page" role="status"><div className="page-heading"><div><Skeleton className="skeleton-line skeleton-line-md" /><Skeleton className="skeleton-line skeleton-line-lg" /></div></div><TableSkeleton /></div>}>
      <Routes>
          <Route path="/login" element={<Guest><LoginPage /></Guest>} />
          <Route path="/register" element={<Guest><RegisterPage /></Guest>} />
          <Route path="/reset-password" element={<Guest><ResetPasswordPage /></Guest>} />
          <Route path="/super-admin" element={<PlatformProtected><SuperAdminPage /></PlatformProtected>} />
          <Route path="/" element={<TenantProtected><DashboardLayout /></TenantProtected>}>
            <Route index element={<DashboardPage />} />
            <Route path="dashboard/widgets" element={<DashboardWidgetsPage />} />
            <Route path="vehicles" element={<ResourcePage resource="vehicles" />} />
            <Route path="drivers" element={<ResourcePage resource="drivers" />} />
            <Route path="trips" element={<ResourcePage resource="trips" />} />
            <Route path="reservations" element={<ResourcePage resource="reservations" />} />
            <Route path="parcels" element={<ResourcePage resource="parcels" />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="payments" element={<ResourcePage resource="payments" />} />
            <Route path="expenses" element={<ResourcePage resource="expenses" />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="users" element={<ResourcePage resource="users" />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  useEffect(() => startScrollReveal(), [])

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
