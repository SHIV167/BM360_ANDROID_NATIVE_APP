import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, setToken, getToken } from './api'
import { pickStaffMatch, resolveStaffRoleLabel } from './staff'
import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'

export interface Session {
  token: string
  role: string
  name: string
  uid: string
  staffId?: number
  officialId?: number
  agencyId?: number | null
}

interface AuthCtx {
  session: Session | null
  loading: boolean
  loginOtp: (identifier: string, otp: string) => Promise<{ ok: boolean; error?: string }>
  loginPassword: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>
  loginBiometric: () => Promise<{ ok: boolean; error?: string }>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  hasSavedCredentials: boolean
  saveCredentials: (identifier: string, role: string) => Promise<void>
  clearCredentials: () => Promise<void>
}

const Ctx = createContext<AuthCtx>({} as AuthCtx)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false)
  const CREDENTIALS_KEY = 'bm360_credentials'

  const hydrate = useCallback(async () => {
    try {
      const token = await getToken()
      if (!token) { setSession(null); return }
      const me = await api.get('/api/auth/me', true) // Use cache for offline support
      if (me?.ok && me.user) {
        let userRole = me.user.role
        let staffId: number | undefined, agencyId: number | null = null
        let resolvedName: string | null = null
        // Resolve staff record the same way the web portal does (username/email/phone)
        try {
          const [sd, ad] = await Promise.all([
            api.get('/api/staff', true),
            api.get('/api/agencies', true).catch(() => ({ agencies: [] })),
          ])
          const staffList = sd.staff || []
          // Prefer the staffId embedded in the session token — it identifies the
          // exact record the backend authenticated. Email logins are critical:
          // uid is the email, which staffIdentifierMatch handles, but staffId
          // is unambiguous when several staff share an identifier.
          const byId = me.user.staffId != null ? staffList.find((s: any) => s.id === me.user.staffId) : null
          const match = byId || pickStaffMatch(staffList, me.user.uid || '')
          if (match) {
            staffId = match.id
            agencyId = match.agency_id ?? null
            userRole = resolveStaffRoleLabel(match, ad.agencies || [])
            resolvedName = match.name || null
          }
        } catch {}
        // Session name is the login identifier (email/phone) — prefer the
        // resolved staff record's real name for display.
        setSession({ token, role: userRole, name: resolvedName || me.user.name, uid: me.user.uid, staffId, agencyId })
      } else {
        await setToken(null); setSession(null)
      }
    } catch {
      setSession(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { hydrate() }, [hydrate])

  const loginOtp = async (identifier: string, otp: string) => {
    try {
      const d = await api.post('/api/auth/login', { identifier, otp })
      if (!d?.ok) return { ok: false, error: d?.error || 'Login failed' }
      await setToken(d.token)
      let staffId: number | undefined, agencyId: number | null = null
      let userRole = d.role || 'Field Staff'
      let resolvedName: string | null = null
      try {
        const [sd, ad] = await Promise.all([
          api.get('/api/staff'),
          api.get('/api/agencies').catch(() => ({ agencies: [] })),
        ])
        const staffList = sd.staff || []
        const byId = d.staffId != null ? staffList.find((s: any) => s.id === d.staffId) : null
        const match = byId || pickStaffMatch(staffList, identifier)
        if (match) {
          staffId = match.id
          agencyId = match.agency_id ?? null
          userRole = resolveStaffRoleLabel(match, ad.agencies || [])
          resolvedName = match.name || null
        }
      } catch {}
      setSession({ token: d.token, role: userRole, name: resolvedName || d.name || identifier, uid: identifier, staffId, agencyId })
      return { ok: true }
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Login failed' }
    }
  }

  const loginPassword = async (username: string, password: string) => {
    try {
      const d = await api.post('/api/auth/login', { username, password })
      if (!d?.ok) return { ok: false, error: d?.error || 'Invalid credentials' }
      await setToken(d.token)
      setSession({ token: d.token, role: d.role, name: username, uid: username, officialId: d.officialId })
      return { ok: true }
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Login failed' }
    }
  }

  const logout = async () => {
    await setToken(null)
    setSession(null)
    await clearCredentials()
  }
  const refresh = hydrate

  const checkBiometricAvailability = async () => {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync()
      const enrolled = await LocalAuthentication.isEnrolledAsync()
      return compatible && enrolled
    } catch {
      return false
    }
  }

  const loginBiometric = async () => {
    try {
      const available = await checkBiometricAvailability()
      if (!available) return { ok: false, error: 'Biometric authentication not available' }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to login',
        fallbackLabel: 'Use passcode',
        cancelLabel: 'Cancel',
      })

      if (!result.success) return { ok: false, error: 'Authentication failed' }

      // Get saved credentials
      const savedCreds = await SecureStore.getItemAsync(CREDENTIALS_KEY)
      if (!savedCreds) return { ok: false, error: 'No saved credentials' }

      const { identifier, role } = JSON.parse(savedCreds)

      // For biometric login, we'll use a temporary OTP or cached token
      // For now, we'll just set the session with saved role
      const me = await api.get('/api/auth/me')
      if (me?.ok && me.user) {
        let staffId: number | undefined, agencyId: number | null = null
        try {
          const [sd, ad] = await Promise.all([
            api.get('/api/staff'),
            api.get('/api/agencies').catch(() => ({ agencies: [] })),
          ])
          const staffList = sd.staff || []
          const byId = (me.user as any).staffId != null ? staffList.find((s: any) => s.id === (me.user as any).staffId) : null
          const match = byId || pickStaffMatch(staffList, identifier)
          if (match) { staffId = match.id; agencyId = match.agency_id ?? null }
        } catch {}

        // Use the role from the staff record if available, otherwise from me.user
        let userRole = me.user.role
        if (staffId) {
          try {
            const sd = await api.get('/api/staff')
            const staff = (sd.staff || []).find((s: any) => s.id === staffId)
            if (staff) {
              const ad = await api.get('/api/agencies').catch(() => ({ agencies: [] }))
              userRole = resolveStaffRoleLabel(staff, ad.agencies || [])
            }
          } catch {}
        }

        setSession({
          token: await getToken() || '',
          role: userRole,
          name: me.user.name,
          uid: identifier,
          staffId,
          agencyId,
        })
        return { ok: true }
      }

      return { ok: false, error: 'Failed to authenticate' }
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Biometric authentication failed' }
    }
  }

  const saveCredentials = async (identifier: string, role: string) => {
    try {
      await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify({ identifier, role }))
      setHasSavedCredentials(true)
    } catch {}
  }

  const clearCredentials = async () => {
    try {
      await SecureStore.deleteItemAsync(CREDENTIALS_KEY)
      setHasSavedCredentials(false)
    } catch {}
  }

  // Check for saved credentials on mount
  useEffect(() => {
    const checkSaved = async () => {
      try {
        const saved = await SecureStore.getItemAsync(CREDENTIALS_KEY)
        setHasSavedCredentials(!!saved)
      } catch {}
    }
    checkSaved()
  }, [])

  return (
    <Ctx.Provider
      value={{
        session,
        loading,
        loginOtp,
        loginPassword,
        loginBiometric,
        logout,
        refresh,
        hasSavedCredentials,
        saveCredentials,
        clearCredentials,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}
