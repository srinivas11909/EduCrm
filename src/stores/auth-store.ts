'use client'

import { create } from 'zustand'

interface AuthUser {
  id: string
  email: string
  name: string
  role: string
  phone?: string | null
  avatar?: string | null
  branchId?: string | null
  branch?: { id: string; name: string } | null
}

interface AuthState {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  login: (user: AuthUser, token: string) => void
  logout: () => void
  setUser: (user: AuthUser | null) => void
}

export const useAuthStore = create<AuthState>((set) => {
  const storedToken =
    typeof window !== 'undefined' ? localStorage.getItem('crm_token') : null

  return {
    user: null,
    token: storedToken,
    isAuthenticated: !!storedToken,

    login: (user, token) => {
      localStorage.setItem('crm_token', token)
      set({ user, token, isAuthenticated: true })
    },

    logout: () => {
      localStorage.removeItem('crm_token')
      document.cookie =
        'token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;'
      set({ user: null, token: null, isAuthenticated: false })
    },

    setUser: (user) => {
      set({ user, isAuthenticated: !!user })
    },
  }
})

export type { AuthUser }
