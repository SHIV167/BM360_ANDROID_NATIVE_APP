import React, { useState, useMemo, useEffect } from 'react'
import { View, Text, TouchableOpacity, Image, StyleSheet, Modal, ScrollView, Animated, Easing, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useAuth } from '../lib/auth'
import { colors } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'
import { PageLoader } from './ModernLoader'

export interface Tab { key: string; label: string; icon: keyof typeof Ionicons.glyphMap }

export function DashboardShell({
  title, subtitle, role, tabs, activeTab, onTabChange, children, headerRight, pendingCount, loading,
}: {
  title: string; subtitle?: string; role: string
  tabs: Tab[]; activeTab: string; onTabChange: (k: string) => void
  children: React.ReactNode; headerRight?: React.ReactNode; pendingCount?: number; loading?: boolean
}) {
  const { session, logout } = useAuth()
  const insets = useSafeAreaInsets()
  const { width: screenWidth } = useWindowDimensions()
  const [menuVisible, setMenuVisible] = useState(false)
  const menuAnim = useMemo(() => new Animated.Value(-screenWidth), [screenWidth])
  const count = pendingCount ?? 0
  const initials = (session?.name || role || 'U')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const [profileImage, setProfileImage] = useState<string | null>(null)
  const imageKey = `bm360_profile_image_${session?.uid || session?.staffId || 'user'}`
  useEffect(() => {
    AsyncStorage.getItem(imageKey).then(setProfileImage)
  }, [imageKey])

  const openMenu = () => {
    menuAnim.setValue(-screenWidth)
    setMenuVisible(true)
    Animated.timing(menuAnim, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }

  const closeMenu = () => {
    Animated.timing(menuAnim, {
      toValue: -screenWidth,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setMenuVisible(false)
    })
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <PageLoader visible={!!loading} />
      {/* Header — mirrors web top bar */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={openMenu} style={styles.iconBtn} accessibilityLabel="Open menu">
          <Ionicons name="menu" size={20} color="#fff" />
        </TouchableOpacity>
        <Image source={require('../../assets/bm360_logo.png')} style={styles.logo} resizeMode="contain" />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <Text style={styles.sub} numberOfLines={1}>{subtitle || session?.name}</Text>
        </View>
        <View style={styles.rolePill}><Text style={styles.rolePillText} numberOfLines={1}>{role}</Text></View>
        {headerRight}
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>{children}</View>

      {/* Bottom tab bar */}
      <View style={[styles.tabBar, { paddingBottom: insets.bottom + 10 }]}>
        {tabs.map((t) => {
          const active = t.key === activeTab
          return (
            <TouchableOpacity key={t.key} style={styles.tab} onPress={() => onTabChange(t.key)}>
              <View>
                <Ionicons name={t.icon} size={21} color={active ? colors.primary : colors.textMuted} />
                {t.key === 'complaints' && count > 0 && (
                  <View style={styles.badge}><Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text></View>
                )}
              </View>
              <Text style={[styles.tabLabel, active && { color: colors.primaryDark }]} numberOfLines={1}>{t.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <Modal visible={menuVisible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={closeMenu}>
        <Animated.View style={[styles.drawerFull, { width: screenWidth, transform: [{ translateX: menuAnim }] }]}>
          <View style={[styles.drawerContent, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.drawerHeader}>
              <Image source={require('../../assets/bm360_logo.png')} style={styles.drawerLogo} resizeMode="contain" />
              <TouchableOpacity onPress={closeMenu} style={styles.iconBtn} accessibilityLabel="Close menu">
                <Ionicons name="close" size={20} color="#d7ecea" />
              </TouchableOpacity>
            </View>

            <Text style={styles.drawerKicker}>BM360 OPERATIONS</Text>
            <Text style={styles.drawerTitle}>{title}</Text>

            <ScrollView style={styles.drawerScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.drawerSection}>MENU</Text>
              {tabs.map((t) => {
                const active = t.key === activeTab
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.menuItem, active && styles.menuItemActive]}
                    onPress={() => { onTabChange(t.key); closeMenu() }}
                  >
                    <Ionicons name={t.icon} size={20} color={active ? '#fff' : '#9ec3d0'} />
                    <Text style={[styles.menuItemText, active && { color: '#fff' }]} numberOfLines={1}>{t.label}</Text>
                    {t.key === 'complaints' && count > 0 && (
                      <View style={styles.menuBadge}><Text style={styles.menuBadgeText}>{count > 9 ? '9+' : count}</Text></View>
                    )}
                  </TouchableOpacity>
                )
              })}
            </ScrollView>

            <View style={styles.drawerFooter}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={styles.avatar} resizeMode="cover" />
              ) : (
                <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.profileName} numberOfLines={1}>{session?.name || 'User'}</Text>
                <Text style={styles.profileRole} numberOfLines={1}>{role}</Text>
              </View>
              <TouchableOpacity onPress={() => { closeMenu(); logout() }} style={styles.iconBtn} accessibilityLabel="Logout">
                <Ionicons name="log-out-outline" size={18} color="#fca5a5" />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.tealDark,
    paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10,
  },
  iconBtn: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  logo: { width: 88, height: 26, marginLeft: 8 },
  title: { color: '#fff', fontSize: 14.5, fontWeight: '800' },
  sub: { color: '#9ec3d0', fontSize: 11 },
  rolePill: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4, marginRight: 8 },
  rolePillText: { color: '#d7ecea', fontSize: 10.5, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.border,
    paddingTop: 6, paddingBottom: 10,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  tabLabel: { fontSize: 10, fontWeight: '600', color: colors.textMuted, marginTop: 3 },
  badge: { position: 'absolute', top: -4, right: -8, backgroundColor: colors.danger, borderRadius: 9, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  drawerFull: {
    height: '100%', backgroundColor: colors.tealDark,
    borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.08)',
  },
  drawerContent: { flex: 1, paddingHorizontal: 20 },
  drawerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  drawerLogo: { width: 140, height: 36 },
  drawerKicker: { color: '#7f9eab', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 2 },
  drawerTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 18 },
  drawerScroll: { flex: 1 },
  drawerSection: { color: '#7f9eab', fontSize: 10, fontWeight: '800', letterSpacing: 1.1, marginBottom: 10 },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 14, borderRadius: 14, marginBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  menuItemActive: { backgroundColor: colors.primary },
  menuItemText: { flex: 1, color: '#d5e6ec', fontSize: 14, fontWeight: '700' },
  menuBadge: {
    minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.danger,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6,
  },
  menuBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  drawerFooter: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)', paddingTop: 16, marginTop: 12,
  },
  avatar: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: colors.tealDeep,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  profileName: { color: '#fff', fontSize: 14, fontWeight: '700' },
  profileRole: { color: '#9ec3d0', fontSize: 12, marginTop: 2 },
})
