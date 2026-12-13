import React, { useEffect } from 'react'
import { useRouter } from 'expo-router'
import { useAuth } from '../lib/auth'
import { LoadingScreen } from '../components/LoadingScreen'

export default function Index() {
  const { session, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading) {
      router.replace(session ? '/dashboard' : '/login')
    }
  }, [session, loading, router])

  if (loading) return <LoadingScreen />
  return null
}
