import React from 'react'
import {
  View, Text, TextInput, TouchableOpacity, ActivityIndicator,
  StyleSheet, Modal, ScrollView, Image, KeyboardAvoidingView, Platform,
} from 'react-native'
import { colors, radius, spacing, statusColors } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export function Screen({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[styles.screen, style]}>{children}</View>
}

export function Card({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Button({
  title, onPress, variant = 'primary', loading, disabled, icon, style,
}: {
  title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline'
  loading?: boolean; disabled?: boolean; icon?: keyof typeof Ionicons.glyphMap; style?: any
}) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger
    : variant === 'secondary' ? colors.tealDark : variant === 'outline' ? '#fff' : 'transparent'
  const fg = variant === 'primary' || variant === 'secondary' || variant === 'danger' ? '#fff'
    : variant === 'outline' ? colors.primaryDark : colors.primaryDark
  return (
    <TouchableOpacity
      onPress={onPress} disabled={disabled || loading}
      style={[styles.btn, { backgroundColor: bg }, variant === 'outline' && { borderWidth: 1.5, borderColor: colors.primary }, variant === 'ghost' && { backgroundColor: 'transparent' }, (disabled || loading) && { opacity: 0.6 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon && <Ionicons name={icon} size={16} color={fg} />}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  )
}

export function Input({
  label, value, onChangeText, placeholder, secure, keyboardType, prefix, multiline, editable = true, maxLength,
}: {
  label?: string; value: string; onChangeText: (v: string) => void; placeholder?: string
  secure?: boolean; keyboardType?: any; prefix?: string; multiline?: boolean; editable?: boolean; maxLength?: number
}) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.inputWrap, multiline && { height: 90, alignItems: 'flex-start' }]}>
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          value={value} onChangeText={onChangeText} placeholder={placeholder}
          placeholderTextColor={colors.textMuted} secureTextEntry={secure}
          keyboardType={keyboardType || 'default'} multiline={multiline}
          editable={editable} maxLength={maxLength}
          style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top', paddingTop: 10 }]}
        />
      </View>
    </View>
  )
}

export function Badge({ text, color }: { text: string; color?: string }) {
  const key = text.toUpperCase()
  const c = color ? { bg: color + '22', fg: color } : (statusColors[key] || { bg: '#F3F4F6', fg: '#4B5563' })
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{text}</Text>
    </View>
  )
}

export function StatCard({ label, value, icon, color = colors.primary }: { label: string; value: string | number; icon?: keyof typeof Ionicons.glyphMap; color?: string }) {
  return (
    <Card style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: color + '18' }]}>
        {icon && <Ionicons name={icon} size={18} color={color} />}
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </Card>
  )
}

export function EmptyState({ icon = 'file-tray-outline', title, subtitle }: { icon?: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={44} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle && <Text style={styles.emptySub}>{subtitle}</Text>}
    </View>
  )
}

export function Header({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      {onBack && (
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </TouchableOpacity>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        {subtitle && <Text style={styles.headerSub} numberOfLines={1}>{subtitle}</Text>}
      </View>
      {right}
    </View>
  )
}

export function AppModal({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.modalCard, { paddingBottom: spacing.lg + insets.bottom }]}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>{title || 'Details'}</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={colors.textSecondary} /></TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export function PhotoGallery({ photos, photoUrl }: { photos: string[]; photoUrl: (f: string) => string | null }) {
  const [viewer, setViewer] = React.useState<number | null>(null)
  const uris = (photos || []).map((p) => photoUrl(p)).filter(Boolean) as string[]
  if (!uris.length) return null
  const cur = viewer !== null ? uris[Math.min(viewer, uris.length - 1)] : null
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm }}>
        {uris.map((u, i) => (
          <TouchableOpacity key={i} onPress={() => setViewer(i)} activeOpacity={0.8}>
            <Image source={{ uri: u }} style={styles.photo} resizeMode="cover" />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Fullscreen lightbox */}
      <Modal visible={viewer !== null} animationType="fade" onRequestClose={() => setViewer(null)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{viewer! + 1} / {uris.length}</Text>
            <TouchableOpacity onPress={() => setViewer(null)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {cur ? <Image source={{ uri: cur }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : null}
            {uris.length > 1 && (
              <>
                <TouchableOpacity onPress={() => setViewer((viewer! - 1 + uris.length) % uris.length)} style={{ position: 'absolute', left: spacing.lg, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-back" size={22} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setViewer((viewer! + 1) % uris.length)} style={{ position: 'absolute', right: spacing.lg, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-forward" size={22} color="#fff" />
                </TouchableOpacity>
              </>
            )}
          </View>
          {uris.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm }}>
              {uris.map((u, i) => (
                <TouchableOpacity key={i} onPress={() => setViewer(i)}>
                  <Image source={{ uri: u }} style={{ width: 56, height: 56, borderRadius: 8, borderWidth: 2, borderColor: i === viewer ? '#1b8f84' : 'rgba(255,255,255,0.25)' }} resizeMode="cover" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md },
  btn: { height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  btnText: { fontSize: 15, fontWeight: '700' },
  label: { fontSize: 12.5, fontWeight: '600', color: '#374151', marginBottom: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md },
  prefix: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginRight: 6 },
  input: { flex: 1, height: 44, fontSize: 14, color: colors.text },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  statCard: { flex: 1, marginBottom: 0, alignItems: 'flex-start', minWidth: '47%' },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptySub: { fontSize: 13, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  headerSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '92%', padding: spacing.lg },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  photo: { width: 90, height: 90, borderRadius: 10, marginRight: spacing.sm, backgroundColor: colors.border },
})
