import * as Notifications from 'expo-notifications'
import Constants from 'expo-constants'
import { getToken } from './api'

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
})

export async function registerForPushNotifications(): Promise<string | null> {
  try {
    // Check if device supports physical notifications
    if (!Constants.isDevice) {
      console.log('Must use physical device for push notifications')
      return null
    }

    // Request permission
    const { status: existingStatus } = await Notifications.getPermissionsAsync()
    let finalStatus = existingStatus

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync()
      finalStatus = status
    }

    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification!')
      return null
    }

    // Get the token
    const token = (await Notifications.getExpoPushTokenAsync()).data
    console.log('Push token:', token)

    // Send token to backend
    const userToken = await getToken()
    if (userToken) {
      try {
        await fetch('https://facility-management-housekeeping.onrender.com/api/push-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${userToken}`,
          },
          body: JSON.stringify({ token }),
        })
      } catch (error) {
        console.error('Failed to send push token to backend:', error)
      }
    }

    return token
  } catch (error) {
    console.error('Error registering for push notifications:', error)
    return null
  }
}

export function setupNotificationListeners() {
  // Handle notification received while app is foregrounded
  const subscription = Notifications.addNotificationReceivedListener(notification => {
    console.log('Notification received:', notification)
  })

  // Handle notification response (user taps notification)
  const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {
    console.log('Notification response:', response)
    // Handle navigation based on notification data
    const data = response.notification.request.content.data
    if (data?.complaintId) {
      // Navigate to complaint details
      // router.push(`/complaint-details?id=${data.complaintId}`)
    }
  })

  return () => {
    subscription.remove()
    responseSubscription.remove()
  }
}

export async function scheduleLocalNotification(title: string, body: string, data?: any) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: data || {},
      sound: true,
    },
    trigger: null, // Show immediately
  })
}
