import { useEffect, useState } from 'react'
import { api } from './api'

export function useServiceOptions(fallback: string[]) {
  const [options, setOptions] = useState<string[]>(fallback)
  useEffect(() => {
    api.get('/api/categories')
      .then((d: any) => {
        const names = (d?.categories || []).map((c: any) => c.name).filter(Boolean)
        if (names.length) setOptions(names)
      })
      .catch(() => {})
  }, [])
  return options
}
