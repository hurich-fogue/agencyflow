import { useState } from 'react'
import type { ReactNode } from 'react'
import { api, setApiToken } from './api'
import { AuthContext } from './auth-context'
import type { AppUser, AuthContextValue } from './auth-context'

type AuthResponse = { token: string; user: AppUser }

localStorage.removeItem('agencyflow_token')
localStorage.removeItem('agencyflow_user')
sessionStorage.removeItem('agencyflow_token')
sessionStorage.removeItem('agencyflow_user')

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [user, setUser] = useState<AppUser | null>(null)

  function saveAuth(data: AuthResponse) {
    setApiToken(data.token)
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
      setApiToken(null)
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
