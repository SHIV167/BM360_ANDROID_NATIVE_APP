import AsyncStorage from '@react-native-async-storage/async-storage'

const CACHE_PREFIX = 'bm360_cache_'
const CACHE_EXPIRY_MS = 24 * 60 * 60 * 1000 // 24 hours

interface CacheEntry<T> {
  data: T
  timestamp: number
}

export async function getCachedData<T>(key: string): Promise<T | null> {
  try {
    const fullKey = CACHE_PREFIX + key
    const cached = await AsyncStorage.getItem(fullKey)
    if (!cached) return null

    const entry: CacheEntry<T> = JSON.parse(cached)
    const age = Date.now() - entry.timestamp

    // Return cached data if not expired
    if (age < CACHE_EXPIRY_MS) {
      return entry.data
    }

    // Remove expired cache
    await AsyncStorage.removeItem(fullKey)
    return null
  } catch {
    return null
  }
}

export async function setCachedData<T>(key: string, data: T): Promise<void> {
  try {
    const fullKey = CACHE_PREFIX + key
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
    }
    await AsyncStorage.setItem(fullKey, JSON.stringify(entry))
  } catch {}
}

export async function clearCache(key?: string): Promise<void> {
  try {
    if (key) {
      await AsyncStorage.removeItem(CACHE_PREFIX + key)
    } else {
      const keys = await AsyncStorage.getAllKeys()
      const cacheKeys = keys.filter(k => k.startsWith(CACHE_PREFIX))
      await Promise.all(cacheKeys.map((k) => AsyncStorage.removeItem(k)))
    }
  } catch {}
}

export async function isNetworkAvailable(): Promise<boolean> {
  try {
    // Simple network check by trying to fetch the API base
    const response = await fetch('https://www.google.com', {
      method: 'HEAD',
      cache: 'no-cache',
      signal: AbortSignal.timeout(5000),
    })
    return response.ok
  } catch {
    return false
  }
}
