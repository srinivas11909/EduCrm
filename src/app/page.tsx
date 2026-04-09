'use client'

import { useState, useEffect, useRef } from 'react'
import { LoginPage } from '@/components/auth/login-page'
import { AppLayout } from '@/components/layout/app-layout'
import { useAuthStore } from '@/stores/auth-store'

export default function Home() {
  const [loading, setLoading] = useState(true)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const setUser = useAuthStore((s) => s.setUser)
  const login = useAuthStore((s) => s.login)
  const token = useAuthStore((s) => s.token)
  const hasLoggedOut = useRef(false)

  useEffect(() => {
    // Skip session check if user explicitly logged out
    if (hasLoggedOut.current) {
      setLoading(false)
      hasLoggedOut.current = false
      return
    }

    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/me')
        if (res.ok) {
          const data = await res.json()
          if (data.user) {
            setUser(data.user)
            // Preserve existing JWT token from localStorage, don't overwrite with 'session'
            if (!token) {
              login(data.user, 'cookie-auth')
            }
          }
        }
      } catch {
        // Not authenticated
      } finally {
        setLoading(false)
      }
    }
    checkSession()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Listen for logout and prevent re-login
  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((state, prevState) => {
      // Detect logout: was authenticated, now is not
      if (prevState.isAuthenticated && !state.isAuthenticated) {
        hasLoggedOut.current = true
      }
    })
    return unsubscribe
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-emerald-50/30 to-teal-50/40 dark:from-gray-950 dark:via-emerald-950/20 dark:to-teal-950/30">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg animate-pulse">
            <svg
              className="h-6 w-6 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 6 3 6 3s3 0 6-3v-5" />
            </svg>
          </div>
          <p className="text-sm text-muted-foreground font-medium">Loading EduGlobal CRM...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <LoginPage />
  }

  return <AppLayout />
}
