import Constants from 'expo-constants'
import * as SecureStore from 'expo-secure-store'
import { getCachedData, setCachedData, isNetworkAvailable } from './cache'

export const API_BASE: string =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Constants.expoConfig?.extra?.apiBase as string) ||
  'https://facility-management-housekeeping-d404.onrender.com'

const TOKEN_KEY = 'bm360_token'

export async function getToken(): Promise<string | null> {
  try { return await SecureStore.getItemAsync(TOKEN_KEY) } catch { return null }
}
export async function setToken(t: string | null) {
  try {
    if (t) await SecureStore.setItemAsync(TOKEN_KEY, t)
    else await SecureStore.deleteItemAsync(TOKEN_KEY)
  } catch {}
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

async function request(path: string, options: RequestInit = {}, useCache = false): Promise<any> {
  const token = await getToken()
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  }
  // Don't set Content-Type for FormData — RN sets multipart boundary itself
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`

  // Check network availability
  const online = await isNetworkAvailable()

  // For GET requests, try cache if offline
  if (useCache && (!online || options.method === 'GET')) {
    const cached = await getCachedData(path)
    if (cached) {
      return { ...cached, _cached: true }
    }
  }

  // If offline and no cache, throw error
  if (!online && options.method === 'GET') {
    throw new ApiError('No internet connection and no cached data available', 0)
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  let data: any = null
  try { data = await res.json() } catch {}
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status)

  // Cache successful GET responses
  if (useCache && options.method === 'GET' && res.ok) {
    await setCachedData(path, data)
  }

  return data
}

export const api = {
  get: (path: string, useCache = false) => request(path, { method: 'GET' }, useCache),
  post: (path: string, body?: any) =>
    request(path, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  patch: (path: string, body?: any) =>
    request(path, { method: 'PATCH', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  del: (path: string, body?: any) =>
    request(path, { method: 'DELETE', body: JSON.stringify(body ?? {}) }),
}

export async function uriToDataUrl(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob()
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onloadend = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('Failed to read image'))
    r.readAsDataURL(blob)
  })
}

export function photoUrl(file: string | null | undefined): string | null {
  if (!file) return null
  if (file.startsWith('http')) return file
  if (file.startsWith('/api/photo')) return `${API_BASE}${file}`
  return `${API_BASE}/api/photo?file=${encodeURIComponent(file)}`
}

// Dedupe photo references by image identity — the same file can appear as
// both photo_url and inside the photos array (different URL forms).
export function dedupePhotos(list: any[]): string[] {
  const key = (src: any) => {
    const s = String(src || '')
    const fileParam = s.match(/[?&]file=([^&]+)/)?.[1]
    if (fileParam) try { return decodeURIComponent(fileParam) } catch {}
    return s.split('?')[0].split('/').filter(Boolean).pop() || s
  }
  const seen = new Set<string>()
  return (list || []).filter(Boolean).filter((src: any) => {
    const k = key(src)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
