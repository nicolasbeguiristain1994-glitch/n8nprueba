'use client'

import { createContext, createElement, useCallback, useContext, useRef, useState, useEffect, type ReactNode } from 'react'
import type { EffectivePermissions } from '@/lib/permissions'

export type CurrentUser = {
  id: string
  email: string
  name: string | null
  role: 'admin' | 'operator' | 'viewer'
  sectors: string[]
  can_download_contacts: boolean
  allowed_agents: string[]
}

export type UseCurrentUserResult = {
  user: CurrentUser | null
  permissions: EffectivePermissions
  loading: boolean
  error: string | null
  retry: () => void
}

const CurrentUserContext = createContext<UseCurrentUserResult | null>(null)
const INITIAL_STATE: Omit<UseCurrentUserResult, 'retry'> = { user: null, permissions: {}, loading: true, error: null }

function useCurrentUserRequest(enabled: boolean, refreshKey = ''): UseCurrentUserResult {
  const [state, setState] = useState(INITIAL_STATE)
  const retryRef = useRef<() => void>(() => {})
  const retry = useCallback(() => retryRef.current(), [])

  useEffect(() => {
    if (!enabled) return
    let disposed = false
    let pending = false
    let checkedAt = 0
    let failures = 0
    let controller: AbortController | undefined
    let deadline: ReturnType<typeof setTimeout> | undefined
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    const refresh = async () => {
      if (pending || disposed) return
      clearTimeout(retryTimer)
      pending = true
      controller = new AbortController()
      deadline = setTimeout(() => controller?.abort(), 15_000)
      let retryAfter = 0
      try {
        const res = await fetch('/api/auth/me', { signal: controller.signal, cache: 'no-store' })
        const seconds = Number(res.headers?.get('Retry-After'))
        if (Number.isFinite(seconds) && seconds > 0) retryAfter = Math.min(seconds * 1000, 60_000)
        if (!res.ok) throw new Error(String(res.status))
        const data = await res.json() as { user: CurrentUser; permissions: EffectivePermissions }
        if (!data.user || !data.permissions || typeof data.permissions !== 'object') throw new Error('Invalid session response')
        failures = 0
        if (!disposed) setState({ user: data.user, permissions: data.permissions ?? {}, loading: false, error: null })
      } catch (error) {
        // Fail closed, but distinguish temporary unavailability from revoked access.
        const code = error instanceof Error && /^\d{3}$/.test(error.message) ? error.message : 'network'
        if (!disposed) {
          setState({ user: null, permissions: {}, loading: false, error: code })
          if (code === 'network' || ['408', '429'].includes(code) || Number(code) >= 500) {
            const delay = Math.max(retryAfter, Math.min(2000 * 2 ** Math.min(failures++, 4), 30_000))
            retryTimer = setTimeout(() => { if (!document.hidden) void refresh() }, delay)
          }
        }
      } finally {
        clearTimeout(deadline)
        pending = false
        checkedAt = Date.now()
      }
    }
    const onVisible = () => {
      if (!document.hidden && (failures > 0 || Date.now() - checkedAt > 5_000)) void refresh()
    }
    const onOnline = () => { if (!document.hidden) void refresh() }
    retryRef.current = () => { void refresh() }
    void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      disposed = true
      controller?.abort()
      clearTimeout(deadline)
      clearTimeout(retryTimer)
      retryRef.current = () => {}
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [enabled, refreshKey])

  return { ...state, retry }
}

// One request for the whole authenticated layout, revalidated on navigation.
// State belongs to this mount: it never survives logout or crosses sessions.
export function CurrentUserProvider({ children, refreshKey }: { children: ReactNode; refreshKey: string }) {
  const value = useCurrentUserRequest(true, refreshKey)
  return createElement(CurrentUserContext.Provider, { value }, children)
}

export function useCurrentUser(): UseCurrentUserResult {
  const shared = useContext(CurrentUserContext)
  const standalone = useCurrentUserRequest(shared === null)
  return shared ?? standalone
}
