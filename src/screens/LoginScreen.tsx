import React, { useState, useRef, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, Image, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet, Dimensions, Animated, Alert,
} from 'react-native'
import { useAuth } from '../lib/auth'
import { useRouter } from 'expo-router'
import { api, API_BASE } from '../lib/api'
import { colors, spacing } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import * as LocalAuthentication from 'expo-local-authentication'
import { ModernLoader } from '../components/ModernLoader'
import { showToast } from '../lib/toastConfig'
import { ErrorAlertModal } from '../components/ErrorAlertModal'

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window')

export default function LoginScreen() {
  const { loginOtp, loginPassword, loginBiometric, hasSavedCredentials, saveCredentials, loading: authLoading } = useAuth()
  const router = useRouter()
  const [adminMode, setAdminMode] = useState(false)
  const [identifier, setIdentifier] = useState('') // mobile or email
  const [loginType, setLoginType] = useState<'mobile' | 'email'>('mobile')
  const isEmail = loginType === 'email'
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [otpSent, setOtpSent] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [alert, setAlert] = useState<{ title: string; message: string } | null>(null)
  const showError = (message: string, title = 'Validation Error') => setAlert({ title, message })
  const [countdown, setCountdown] = useState(20)
  const [biometricAvailable, setBiometricAvailable] = useState(false)
  const otpRefs = useRef<any[]>([])
  const scrollRef = useRef<any>(null)
  const marqueeAnim = useRef(new Animated.Value(0))
  const insets = useSafeAreaInsets()

  // Marquee skyline aspect ratio: 1024x352 = 2.909
  const skylineRatio = 1024 / 352
  const marqueeWidth = SCREEN_W
  const marqueeHeight = marqueeWidth / skylineRatio

  // Infinite marquee for the skyline footer strip
  useEffect(() => {
    const stripW = marqueeWidth // one copy of the skyline
    const tilesPerSet = Math.ceil(SCREEN_W / stripW) + 1
    const setWidth = stripW * tilesPerSet
    const anim = Animated.loop(
      Animated.timing(marqueeAnim.current, {
        toValue: -setWidth,
        duration: setWidth * 20,
        useNativeDriver: true,
      })
    )
    anim.start()
    return () => anim.stop()
  }, [])

  useEffect(() => {
    let timer: number
    if (otpSent && countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    }
    return () => clearTimeout(timer)
  }, [otpSent, countdown])

  // Auto-read OTP from SMS (disabled - expo-sms-retriever not available)
  // useEffect(() => {
  //   let subscription: any = null
  //
  //   const startSmsRetriever = async () => {
  //     try {
  //       if (otpSent) {
  //         const { success } = await SmsRetriever.startSmsRetriever()
  //         if (success) {
  //           subscription = SmsRetriever.addSmsListener((event) => {
  //             const message = event.message
  //             // Extract OTP from message (assuming OTP is 6 digits)
  //             const otpMatch = message.match(/\d{6}/)
  //             if (otpMatch) {
  //               const otpCode = otpMatch[0]
  //               // Fill OTP in input fields
  //               const otpArray = otpCode.split('')
  //               setOtp(otpArray)
  //               // Focus on the last OTP input
  //               otpRefs.current[5]?.focus()
  //               // Stop SMS retriever after successful read
  //               SmsRetriever.removeSmsListener(subscription)
  //               subscription = null
  //             }
  //           })
  //         }
  //       }
  //     } catch (error) {
  //       console.error('SMS Retriever error:', error)
  //     }
  //   }
  //
  //   startSmsRetriever()
  //
  //   return () => {
  //     if (subscription) {
  //       SmsRetriever.removeSmsListener(subscription)
  //     }
  //   }
  // }, [otpSent])

  // Check biometric availability
  useEffect(() => {
    const checkBiometric = async () => {
      try {
        const compatible = await LocalAuthentication.hasHardwareAsync()
        const enrolled = await LocalAuthentication.isEnrolledAsync()
        setBiometricAvailable(compatible && enrolled)
      } catch {
        setBiometricAvailable(false)
      }
    }
    checkBiometric()
  }, [])

  // Auto-scroll so OTP fields + verify button are visible above the keyboard
  useEffect(() => {
    if (!otpSent) return
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350)
    return () => clearTimeout(t)
  }, [otpSent])

  const otpValue = otp.join('')

  const switchLoginType = (type: 'mobile' | 'email') => {
    if (type === loginType) return
    setLoginType(type)
    setIdentifier('')
    setOtpSent(false)
    setOtp(['', '', '', '', '', ''])
  }

  const handleIdentifierChange = (text: string) => {
    // Typing '@' in mobile mode auto-switches to email
    if (loginType === 'mobile' && text.includes('@')) {
      setLoginType('email')
      setIdentifier(text.trim())
      return
    }
    if (isEmail) {
      setIdentifier(text.trim())
    } else {
      // Store digits only; the space is added for display only
      setIdentifier(text.replace(/\D/g, '').slice(0, 10))
    }
  }

  const sendOtp = async () => {
    if (!identifier.trim()) { showError('Enter mobile number or email'); return }
    if (!isEmail) {
      const digits = identifier.replace(/\D/g, '')
      if (digits.length !== 10) { showError('Enter a valid 10-digit mobile number'); return }
    }
    // Validate email format
    if (isEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(identifier)) { showError('Enter a valid email address'); return }
    }
    setLoading(true)
    try {
      // Send clean identifier without spaces for mobile
      const cleanIdentifier = isEmail ? identifier : identifier.replace(/\D/g, '')
      const res = await fetch(`${API_BASE}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanIdentifier, type: isEmail ? 'email' : 'mobile' }),
      })
      const d = await res.json().catch(() => ({}))
      if (!d.ok) { showError(d.error || 'Failed to send OTP', 'Error'); setLoading(false); return }
      // In dev mode, show OTP in alert
      if (d.devOtp) {
        Alert.alert('Development OTP', `Your OTP is: ${d.devOtp}`, [{ text: 'OK' }])
      }
      showToast(`OTP sent to ${cleanIdentifier}`, 'success')
      setOtpSent(true)
      setCountdown(20)
    } catch {
      showError('Failed to send OTP', 'Error')
    }
    setLoading(false)
  }

  const submitMobile = async () => {
    if (otpValue.length !== 6) { showError('Enter the 6-digit verification code'); return }
    setLoading(true)
    // Send clean identifier without spaces for mobile
    const cleanIdentifier = isEmail ? identifier : identifier.replace(/\D/g, '')
    const r = await loginOtp(cleanIdentifier, otpValue)
    setLoading(false)
    if (!r.ok) { showError(r.error || 'Login failed', 'Login Error'); return }
    // Save credentials for biometric login
    await saveCredentials(cleanIdentifier, 'user')
    showToast('Login successful', 'success')
    router.replace('/dashboard')
  }

  const submitPassword = async () => {
    if (!username.trim() || !password) { showError('Enter username and password'); return }
    setLoading(true)
    const r = await loginPassword(username.trim(), password)
    setLoading(false)
    if (!r.ok) { showError(r.error || 'Invalid credentials', 'Login Error'); return }
    // Save credentials for biometric login
    await saveCredentials(username.trim(), 'admin')
    showToast('Login successful', 'success')
    router.replace('/dashboard')
  }

  const handleBiometricLogin = async () => {
    setLoading(true)
    const r = await loginBiometric()
    setLoading(false)
    if (!r.ok) { showError(r.error || 'Biometric authentication failed', 'Login Error'); return }
    showToast('Login successful', 'success')
    router.replace('/dashboard')
  }

  const onOtpChange = (text: string, i: number) => {
    const digit = text.replace(/\D/g, '').slice(-1)
    const next = [...otp]; next[i] = digit; setOtp(next)
    if (digit && i < 5) otpRefs.current[i + 1]?.focus()
    if (!digit && i > 0) otpRefs.current[i - 1]?.focus()
  }

  const resendOtp = async () => {
    if (resending) return
    setResending(true)
    // Reset OTP state and resend
    setOtp(['', '', '', '', '', ''])
    await sendOtp()
    setResending(false)
  }

  // Login banner aspect ratio: 1024x728 = 1.4066
  const bannerRatio = 1024 / 728
  const bannerWidth = SCREEN_W
  const bannerHeight = bannerWidth / bannerRatio
  const footerOffset = insets.bottom + 16
  const scrollBottomPadding = marqueeHeight + footerOffset + 88

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#F5F5F5' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />

      {/* Auth Loading Overlay */}
      {authLoading && (
        <View style={styles.loaderOverlay}>
          <Image
            source={require('../../assets/login-banner.jpg')}
            style={StyleSheet.absoluteFill}
            resizeMode="contain"
          />
          <View style={styles.loaderDim} pointerEvents="none" />
          <View style={styles.loaderContent}>
            <ModernLoader size={100} logoSize={50} />
          </View>
        </View>
      )}

      {/* Login banner header - text baked into image */}
      <View style={styles.header}>
        <Image
          source={require('../../assets/login-banner.jpg')}
          style={[styles.headerImage, { width: bannerWidth, height: bannerHeight }]}
          resizeMode="contain"
        />
      </View>

      {/* White bottom section */}
      <View style={styles.content}>
        <ScrollView ref={scrollRef} contentContainerStyle={{ padding: spacing.lg, paddingTop: 24, paddingBottom: scrollBottomPadding }} keyboardShouldPersistTaps="handled">
          <Text style={styles.formTitle}>Welcome Back</Text>
          <Text style={styles.formSubtitle}>{adminMode ? 'Sign in with your credentials' : 'Enter your registered mobile number or email to continue'}</Text>
          {!adminMode && !otpSent && (
            <>
              {/* Biometric login button if available */}
              {biometricAvailable && hasSavedCredentials && (
                <TouchableOpacity
                  style={[styles.biometricBtn, { marginBottom: spacing.md }]}
                  onPress={handleBiometricLogin}
                  disabled={loading}
                >
                  <Ionicons name="finger-print" size={24} color="#1E3A8A" />
                  <Text style={styles.biometricBtnText}>Quick Login</Text>
                </TouchableOpacity>
              )}

              {/* Mobile / Email toggle */}
              <View style={styles.typeToggle}>
                <TouchableOpacity
                  style={[styles.typeToggleBtn, loginType === 'mobile' && styles.typeToggleBtnActive]}
                  onPress={() => switchLoginType('mobile')}
                  activeOpacity={0.8}
                >
                  <Ionicons name="call" size={16} color={loginType === 'mobile' ? '#fff' : '#6B7280'} />
                  <Text style={[styles.typeToggleText, loginType === 'mobile' && styles.typeToggleTextActive]}>Mobile</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeToggleBtn, loginType === 'email' && styles.typeToggleBtnActive]}
                  onPress={() => switchLoginType('email')}
                  activeOpacity={0.8}
                >
                  <Ionicons name="mail" size={16} color={loginType === 'email' ? '#fff' : '#6B7280'} />
                  <Text style={[styles.typeToggleText, loginType === 'email' && styles.typeToggleTextActive]}>Email</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputRow}>
                <View style={styles.inputIconWrap}>
                  <Ionicons name={isEmail ? "mail" : "call"} size={18} color="#FF6B35" />
                </View>
                <TextInput
                  value={identifier}
                  onChangeText={handleIdentifierChange}
                  placeholder={isEmail ? "Enter email address" : "Enter 10-digit Mobile Number"}
                  placeholderTextColor="#9CA3AF"
                  keyboardType={isEmail ? "email-address" : "number-pad"}
                  maxLength={isEmail ? 254 : 10}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
              <TouchableOpacity style={styles.loginBtn} onPress={sendOtp} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loginBtnText}>Login</Text>}
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              </TouchableOpacity>
            </>
          )}

          {!adminMode && otpSent && (
            <>
              {/* Shield icon with pattern */}
              <View style={styles.shieldContainer}>
                <View style={styles.shieldIcon}>
                  <Ionicons name="shield-checkmark" size={48} color="#fff" />
                  <Ionicons name="lock-closed" size={24} color="#fff" style={styles.lockIcon} />
                </View>
                <View style={styles.shieldRing1} />
                <View style={styles.shieldRing2} />
              </View>

              <Text style={styles.otpTitle}>Enter OTP</Text>
              <Text style={styles.otpSubtitle}>We have sent a 6-digit code to</Text>
              <View style={styles.phoneRow}>
                <Ionicons name={isEmail ? "mail-outline" : "call-outline"} size={16} color="#1E3A8A" />
                <Text style={styles.phoneNumber}>{identifier}</Text>
              </View>

              {/* 6 OTP boxes */}
              <View style={styles.otpRow}>
                {otp.map((d, i) => (
                  <TextInput
                    key={i} ref={(r) => { otpRefs.current[i] = r }}
                    value={d} onChangeText={(t) => onOtpChange(t, i)}
                    onFocus={() => scrollRef.current?.scrollToEnd({ animated: true })}
                    keyboardType="number-pad" maxLength={1}
                    style={styles.otpBox}
                  />
                ))}
              </View>

              {/* Resend countdown */}
              <View style={styles.resendRow}>
                <Ionicons name="time-outline" size={16} color="#6B7280" />
                <Text style={styles.resendText}>
                  {countdown > 0 ? `Resend OTP in ${String(Math.floor(countdown / 60)).padStart(2, '0')}:${String(countdown % 60).padStart(2, '0')}` : (
                    <TouchableOpacity onPress={resendOtp} disabled={resending}>
                      <Text style={styles.resendLink}>
                        {resending ? 'Sending...' : 'Resend OTP'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </Text>
              </View>

              <TouchableOpacity style={styles.verifyBtn} onPress={submitMobile} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.verifyBtnText}>Verify</Text>}
              </TouchableOpacity>

              <TouchableOpacity onPress={() => { setOtpSent(false); setOtp(['', '', '', '', '', '']); setIdentifier('') }} style={{ marginTop: spacing.md, alignSelf: 'center' }}>
                <Text style={styles.linkText}>← Change {isEmail ? 'email' : 'mobile number'}</Text>
              </TouchableOpacity>
            </>
          )}

          {adminMode && (
            <>
              <View style={styles.inputRow}>
                <View style={styles.inputIconWrap}>
                  <Ionicons name="person" size={18} color="#FF6B35" />
                </View>
                <TextInput value={username} onChangeText={setUsername} placeholder="Username / Email" placeholderTextColor="#9CA3AF" autoCapitalize="none" style={styles.input} />
              </View>
              <View style={styles.inputRow}>
                <View style={styles.inputIconWrap}>
                  <Ionicons name="lock-closed" size={18} color="#FF6B35" />
                </View>
                <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="#9CA3AF" secureTextEntry style={styles.input} />
              </View>
              <TouchableOpacity style={styles.loginBtn} onPress={submitPassword} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loginBtnText}>Sign In</Text>}
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity onPress={() => { setAdminMode(!adminMode) }} style={{ marginTop: spacing.lg, alignSelf: 'center' }}>
            <Text style={styles.linkText}>{adminMode ? '← Mobile OTP login' : 'Admin / ITPO Official login'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push('/raise-complaint')} style={{ marginTop: spacing.md, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="megaphone-outline" size={16} color="#0F766E" />
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F766E' }}>Report an Issue — Citizen Complaint</Text>
          </TouchableOpacity>

        </ScrollView>
      </View>

      {/* Infinite scrolling skyline footer marquee */}
      <View style={[styles.footerMarquee, { height: marqueeHeight, bottom: footerOffset }]} pointerEvents="none">
        <Animated.View style={[styles.marqueeTrack, { transform: [{ translateX: marqueeAnim.current }] }]}>
          {[0, 1].map((copy) => (
            <View key={copy} style={styles.marqueeSet}>
              {Array.from({ length: Math.ceil(SCREEN_W / marqueeWidth) + 1 }).map((_, i) => (
                <Image key={i} source={require('../../assets/skyline-marquee.png')} style={[styles.marqueeImg, { width: marqueeWidth, height: marqueeHeight }]} resizeMode="stretch" />
              ))}
            </View>
          ))}
        </Animated.View>
      </View>

      <ErrorAlertModal
        visible={!!alert}
        onClose={() => setAlert(null)}
        title={alert?.title}
        message={alert?.message || ''}
      />
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#F5F5F5',
    alignItems: 'center', paddingTop: 0,
  },
  headerImage: {
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15, shadowRadius: 12, elevation: 4,
  },
  content: {
    flex: 1, backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -20,
  },
  shieldContainer: { alignItems: 'center', justifyContent: 'center', marginVertical: spacing.lg },
  shieldIcon: {
    width: 90, height: 90, borderRadius: 45, backgroundColor: '#1E3A8A',
    alignItems: 'center', justifyContent: 'center', position: 'relative',
  },
  lockIcon: { position: 'absolute', bottom: 18 },
  shieldRing1: { position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 2, borderColor: '#FFD4A3', opacity: 0.5 },
  shieldRing2: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: '#FFD4A3', opacity: 0.7 },
  otpTitle: { fontSize: 28, fontWeight: '800', color: '#1E3A8A', textAlign: 'center', marginTop: spacing.md },
  otpSubtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: spacing.sm },
  phoneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: spacing.sm },
  phoneNumber: { fontSize: 16, fontWeight: '700', color: '#1E3A8A' },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg, marginBottom: spacing.md },
  otpBox: { width: 48, height: 56, borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#fff', textAlign: 'center', fontSize: 20, fontWeight: '800', color: '#111827' },
  resendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: spacing.lg },
  resendText: { fontSize: 13, color: '#6B7280' },
  resendLink: { fontSize: 13, fontWeight: '700', color: '#1E3A8A' },
  verifyBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    height: 56, borderRadius: 16, backgroundColor: '#FF6B35',
  },
  verifyBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E5E7EB',
    borderRadius: 16, paddingHorizontal: 16, height: 58,
    marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  inputIconWrap: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#FFF1E8', alignItems: 'center', justifyContent: 'center',
  },
  input: { flex: 1, height: 56, fontSize: 16, color: '#111827' },
  typeToggle: {
    flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 14,
    padding: 4, marginBottom: spacing.md,
  },
  typeToggleBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 44, borderRadius: 10,
  },
  typeToggleBtnActive: { backgroundColor: '#1E3A8A' },
  typeToggleText: { fontSize: 14, fontWeight: '700', color: '#6B7280' },
  typeToggleTextActive: { color: '#FFFFFF' },
  loginBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    height: 58, borderRadius: 16, backgroundColor: '#FF6B35',
    shadowColor: '#FF6B35', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  loginBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  biometricBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    height: 50, borderRadius: 16, backgroundColor: '#F0F9FF',
    borderWidth: 2, borderColor: '#1E3A8A',
  },
  biometricBtnText: { color: '#1E3A8A', fontSize: 16, fontWeight: '700' },
  linkText: { color: '#1E3A8A', fontSize: 13, fontWeight: '700' },
  formTitle: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 4 },
  formSubtitle: { fontSize: 14, color: '#6B7280', marginBottom: 24 },
  footerMarquee: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    overflow: 'hidden', backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
  },
  marqueeTrack: { flexDirection: 'row' },
  marqueeSet: { flexDirection: 'row' },
  marqueeImg: {},
  // Loader Overlay Styles
  loaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F5F5F5',
    zIndex: 1000,
  },
  loaderDim: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(10, 22, 40, 0.3)',
  },
  loaderContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
