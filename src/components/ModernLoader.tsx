import React, { useEffect, useRef } from 'react'
import { View, StyleSheet, Animated, Easing } from 'react-native'
import { Image } from 'react-native'
import { colors } from '../lib/theme'

interface ModernLoaderProps {
  size?: number
  logoSize?: number
}

export function ModernLoader({ size = 120, logoSize = 60 }: ModernLoaderProps) {
  const rotateAnim = useRef(new Animated.Value(0))
  const scaleAnim = useRef(new Animated.Value(1))
  const pulseAnim = useRef(new Animated.Value(0))

  useEffect(() => {
    // Rotation animation for the border
    const rotateAnimation = Animated.loop(
      Animated.timing(rotateAnim.current, {
        toValue: 360,
        duration: 1500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    )

    // Scale animation for pulsing effect
    const scaleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim.current, {
          toValue: 1.1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim.current, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    )

    // Pulse animation for the red ring
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim.current, {
          toValue: 1,
          duration: 1000,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim.current, {
          toValue: 0,
          duration: 1000,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    )

    rotateAnimation.start()
    scaleAnimation.start()
    pulseAnimation.start()

    return () => {
      rotateAnimation.stop()
      scaleAnimation.stop()
      pulseAnimation.stop()
    }
  }, [])

  const rotate = rotateAnim.current.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  })

  const scale = scaleAnim.current
  const pulseScale = pulseAnim.current.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.3],
  })
  const pulseOpacity = pulseAnim.current.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 0],
  })

  return (
    <View style={styles.container}>
      {/* Outer pulsing ring */}
      <Animated.View
        style={[
          styles.pulseRing,
          {
            width: size * 1.4,
            height: size * 1.4,
            borderRadius: (size * 1.4) / 2,
            transform: [{ scale: pulseScale }],
            opacity: pulseOpacity,
          },
        ]}
      />

      {/* Rotating border ring */}
      <Animated.View
        style={[
          styles.borderRing,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            transform: [{ rotate }],
          },
        ]}
      >
        {/* Gradient-like effect with multiple border segments */}
        <View style={[styles.borderSegment, { top: 0, left: '50%', transform: [{ translateX: '-50%' }] }]} />
        <View style={[styles.borderSegment, { bottom: 0, left: '50%', transform: [{ translateX: '-50%' }] }]} />
        <View style={[styles.borderSegment, { left: 0, top: '50%', transform: [{ translateY: '-50%' }] }]} />
        <View style={[styles.borderSegment, { right: 0, top: '50%', transform: [{ translateY: '-50%' }] }]} />
      </Animated.View>

      {/* Inner circle with scale animation */}
      <Animated.View
        style={[
          styles.innerCircle,
          {
            width: size * 0.85,
            height: size * 0.85,
            borderRadius: (size * 0.85) / 2,
            transform: [{ scale }],
          },
        ]}
      >
        {/* Logo */}
        <Image
          source={require('../../assets/bm360_logo.png')}
          style={[
            styles.logo,
            {
              width: logoSize,
              height: logoSize * (56 / 200), // Maintain aspect ratio
            },
          ]}
          resizeMode="contain"
        />
      </Animated.View>

      {/* Loading text */}
      <View style={styles.loadingTextContainer}>
        <Animated.View
          style={[
            styles.loadingDot,
            { transform: [{ scale: scale }] },
          ]}
        />
        <Animated.View
          style={[
            styles.loadingDot,
            { transform: [{ scale: scale }] },
          ]}
        />
        <Animated.View
          style={[
            styles.loadingDot,
            { transform: [{ scale: scale }] },
          ]}
        />
      </View>
    </View>
  )
}

export function PageLoader({ visible }: { visible: boolean }) {
  if (!visible) return null

  return (
    <View style={styles.pageOverlay}>
      <ModernLoader size={100} logoSize={50} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: colors.danger,
    backgroundColor: 'transparent',
  },
  borderRing: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  borderSegment: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.danger,
  },
  innerCircle: {
    backgroundColor: '#0A1628',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.danger,
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  logo: {
    tintColor: '#FFFFFF',
  },
  loadingTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
    gap: 8,
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  pageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10, 22, 40, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
})
