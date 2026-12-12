import React, { useEffect } from 'react'
import { useRouter } from 'expo-router'
import { useAuth } from '../lib/auth'

export default function Index() {
  const { session, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // Navigate immediately - the login screen will handle loading state
    router.replace(session ? '/dashboard' : '/login')
  }, [session, router])

  return null
}
