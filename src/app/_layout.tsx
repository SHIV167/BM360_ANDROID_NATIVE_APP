import React, { useEffect } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider } from '../lib/auth'
import { colors } from '../lib/theme'
import { registerForPushNotifications, setupNotificationListeners } from '../lib/notifications'
import Toast from 'react-native-toast-message'
import { toastConfig } from '../lib/toastConfig'

// Prevent auto-hide so we can control when to hide
SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  useEffect(() => {
    // Hide splash screen immediately - let LoadingScreen handle the display
    SplashScreen.hideAsync().catch(() => {})
  }, [])

  useEffect(() => {
    // Register for push notifications (non-blocking)
    registerForPushNotifications().catch(console.error)

    // Setup notification listeners
    const cleanup = setupNotificationListeners()

    return () => {
      if (cleanup) cleanup()
    }
  }, [])

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        />
        <Toast config={toastConfig} />
      </AuthProvider>
    </SafeAreaProvider>
  )
}
