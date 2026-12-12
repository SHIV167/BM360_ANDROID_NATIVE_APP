import React, { useEffect } from 'react'
import { View, Image, StyleSheet, ActivityIndicator, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export function LoadingScreen({ onComplete }: { onComplete: () => void }) {
  const insets = useSafeAreaInsets()

  useEffect(() => {
    const t = setTimeout(onComplete, 3000)
    return () => clearTimeout(t)
  }, [onComplete])

  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/loader-banner-panorama.jpg')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />
      <View style={styles.dim} pointerEvents="none" />
      <View style={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.brand}>
          <View style={styles.header}>
            <Image source={require('../../assets/bm360_logo.png')} style={styles.logo} resizeMode="contain" />
            <Text style={styles.subtitle}>BHARAT MANDAPAM</Text>
          </View>
          <View style={styles.categories}>
            <Text style={styles.category}>OPERATIONS</Text>
            <View style={styles.divider} />
            <Text style={styles.category}>MAINTENANCE</Text>
            <View style={styles.divider} />
            <Text style={styles.category}>HOUSEKEEPING</Text>
          </View>
        </View>
        <View style={styles.spinnerWrap}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#0A1628',
  },
  dim: {
    position: 'absolute', top: 0, bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(10, 22, 40, 0.6)',
  },
  content: {
    flex: 1, alignItems: 'center', justifyContent: 'space-between',
  },
  brand: {
    alignItems: 'center',
  },
  header: {
    alignItems: 'center', marginTop: 28,
  },
  logo: {
    width: 170, height: 48,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 14, fontWeight: '600', color: '#FF6B35',
    letterSpacing: 1.5,
  },
  categories: {
    flexDirection: 'row', alignItems: 'center', marginTop: 18,
  },
  category: {
    fontSize: 12, fontWeight: '600', color: '#FFFFFF',
    letterSpacing: 1,
  },
  divider: {
    width: 1, height: 16, backgroundColor: 'rgba(255,255,255,0.4)',
    marginHorizontal: 10,
  },
  spinnerWrap: {
    marginBottom: 60,
  },
})
