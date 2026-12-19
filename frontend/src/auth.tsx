import { useState } from 'react'
import type { ReactNode } from 'react'
import { api } from './api'
import { AuthContext } from './auth-context'
import type { AppUser, AuthContextValue } from './auth-context'

type AuthResponse = { token: string; user: AppUser }

function readUser(): AppUser | null {
  try {
    const raw = localStorage.getItem('agencyflow_user')
    return raw ? JSON.parse(raw) as AppUser : null
  } catch {
    localStorage.removeItem('agencyflow_user')
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('agencyflow_token'))
  const [user, setUser] = useState<AppUser | null>(readUser)

  function saveAuth(data: AuthResponse) {
    localStorage.setItem('agencyflow_token', data.token)
    localStorage.setItem('agencyflow_user', JSON.stringify(data.user))
    setToken(data.token)
    setUser(data.user)
  }

  async function signIn(email: string, password: string): Promise<AppUser> {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password })
    saveAuth(data)
    return data.user
  }

  async function signUp(values: Record<string, string>): Promise<AppUser> {
    const { data } = await api.post<AuthResponse>('/auth/register', values)
    saveAuth(data)
    return data.user
  }

  async function signOut() {
    try {
      await api.post('/auth/logout')
    } finally {
      localStorage.removeItem('agencyflow_token')
      localStorage.removeItem('agencyflow_user')
      setToken(null)
      setUser(null)
    }
  }

  function can(permission: string) {
    if (user?.role?.slug === 'super_admin') return true
    return user?.role?.permissions?.some((item) => item.slug === permission) ?? false
  }

  const value: AuthContextValue = { token, user, signIn, signUp, signOut, can }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
