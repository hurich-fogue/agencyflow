import { createContext, useContext } from 'react'

export type AppUser = {
  id: number
  name: string
  email: string
  agency?: { name: string; city?: string | null } | null
  role?: {
    name: string
    slug: string
    permissions?: { slug: string }[]
  } | null
}

export type AuthContextValue = {
  token: string | null
  user: AppUser | null
  signIn: (email: string, password: string) => Promise<AppUser>
  signUp: (values: Record<string, string>) => Promise<AppUser>
  signOut: () => Promise<void>
  can: (permission: string) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return context
}
