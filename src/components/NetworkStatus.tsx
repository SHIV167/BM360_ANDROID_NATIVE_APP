import React, { useState, useEffect } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'

export default function NetworkStatus() {
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => {
    // Simple network check using fetch
    const checkNetwork = async () => {
      try {
        const response = await fetch('https://www.google.com', {
          method: 'HEAD',
          cache: 'no-cache',
          signal: AbortSignal.timeout(5000),
        })
        setIsOnline(response.ok)
      } catch {
        setIsOnline(false)
      }
    }

    checkNetwork()
    const interval = setInterval(checkNetwork, 30000) // Check every 30 seconds

    return () => clearInterval(interval)
  }, [])

  if (isOnline) return null

  return (
    <View style={styles.container}>
      <Ionicons name="wifi-outline" size={16} color="#FFF" />
      <Text style={styles.text}>Offline Mode</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF6B35',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  text: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
})
