import React, { useState, useEffect } from 'react'
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Modal, Alert } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, spacing } from '../lib/theme'
import { api } from '../lib/api'

interface ZoneSelectModalProps {
  visible: boolean
  onClose: () => void
  currentZone: string
  onConfirm: (zone: string) => void
  allowedZones?: string[]
}

const ALL_ZONES_LABEL = 'All Campus Zones (Entire Complex)'

export default function ZoneSelectModal({ visible, onClose, currentZone, onConfirm, allowedZones }: ZoneSelectModalProps) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [zones, setZones] = useState<string[]>([])

  useEffect(() => {
    if (!visible) return
    api.get('/api/zones').then((d) => {
      if (d.ok && d.zones?.length) {
        // The campus-wide sentinel row is rendered as its own option below — don't list it twice.
        const names = d.zones.filter((z: any) => z.status !== 'Inactive' && !/all\s*(zone|campus|complex|area)/i.test(z.name)).map((z: any) => z.name).filter(Boolean)
        if (names.length) setZones(names)
      }
    }).catch(() => {})
  }, [visible])

  const normZone = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const allAccess = allowedZones?.some((a) => /all\s*(zone|campus|complex|area)/i.test(a))
  const scopedZones = allowedZones?.length && !allAccess
    ? zones.filter((z) => {
        const nz = normZone(z)
        return allowedZones.some((a) => {
          const na = normZone(a)
          if (!na || /all\s*(zone|campus|complex|area)/i.test(a)) return false
          return na === nz || na.includes(nz) || nz.includes(na)
        })
      })
    : zones
  // Never dead-end: if scoped matching yields nothing (stale zone names),
  // fall back to the full active zone list.
  const zonePool = scopedZones.length ? scopedZones : zones
  const showCampusOption = !allowedZones?.length || !!allAccess || !scopedZones.length
  const filtered = (() => {
    const q = search.trim().toLowerCase()
    if (!q) return zonePool
    return zonePool.filter((z) => z.toLowerCase().includes(q))
  })()

  const handleConfirm = () => {
    if (selected) {
      onConfirm(selected)
      setSelected(null)
      setSearch('')
    }
  }

  const handleClose = () => {
    setSelected(null)
    setSearch('')
    onClose()
  }

  if (!visible) return null

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <View style={styles.headerIcon}>
                <Ionicons name="map" size={20} color="#fff" />
              </View>
              <View style={styles.headerText}>
                <Text style={styles.headerTitle}>Switch Operational Zone</Text>
                <Text style={styles.headerSubtitle}>Select your deployed zone to focus complaints & workflow</Text>
              </View>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Currently assigned */}
          <View style={styles.currentZoneCard}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={styles.currentZoneText}>
              Currently Assigned: <Text style={styles.currentZoneValue}>{currentZone}</Text>
            </Text>
          </View>

          {/* Search */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={18} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search zones (e.g. Hall 14, Admin, Gate)..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
          </View>
          <Text style={styles.zoneCount}>{filtered.length + (showCampusOption ? 1 : 0)} of {zonePool.length + (showCampusOption ? 1 : 0)} zones</Text>

          {/* Zone list */}
          <ScrollView style={styles.zoneList} showsVerticalScrollIndicator={false}>
            {/* Campus-wide option */}
            {showCampusOption && (
              <TouchableOpacity
                onPress={() => setSelected(ALL_ZONES_LABEL)}
                style={[styles.zoneItem, selected === ALL_ZONES_LABEL && styles.zoneItemSelected]}
              >
                <View style={[styles.radioCircle, selected === ALL_ZONES_LABEL && styles.radioCircleSelected]}>
                  {selected === ALL_ZONES_LABEL && <View style={styles.radioDot} />}
                </View>
                <View style={styles.zoneItemContent}>
                  <Text style={styles.zoneName}>{ALL_ZONES_LABEL}</Text>
                  <Text style={styles.zoneSubtext}>Campus Wide</Text>
                </View>
              </TouchableOpacity>
            )}

            {filtered.map((zone) => (
              <TouchableOpacity
                key={zone}
                onPress={() => setSelected(zone)}
                style={[styles.zoneItem, selected === zone && styles.zoneItemSelected]}
              >
                <View style={[styles.radioCircle, selected === zone && styles.radioCircleSelected]}>
                  {selected === zone && <View style={styles.radioDot} />}
                </View>
                <View style={styles.zoneItemContent}>
                  <Text style={styles.zoneName} numberOfLines={1}>{zone}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>Agency Zone</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}

            {filtered.length === 0 && (
              <Text style={styles.noResults}>No zones match your search</Text>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>BM360 • Bharat Mandapam</Text>
            <View style={styles.footerButtons}>
              <TouchableOpacity onPress={handleClose} style={styles.cancelButton}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirm}
                disabled={!selected}
                style={[styles.confirmButton, !selected && styles.confirmButtonDisabled]}
              >
                <Text style={[styles.confirmButtonText, !selected && styles.confirmButtonTextDisabled]}>Confirm & Switch Zone</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#9ec3d0',
    marginTop: 2,
  },
  closeButton: {
    padding: spacing.sm,
  },
  currentZoneCard: {
    backgroundColor: '#e6f7f4',
    borderWidth: 1,
    borderColor: '#b7e4d4',
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  currentZoneText: {
    fontSize: 12.5,
    color: colors.info,
    marginLeft: spacing.sm,
    flex: 1,
  },
  currentZoneValue: {
    fontWeight: '700',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    height: 42,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  zoneCount: {
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginHorizontal: spacing.lg,
  },
  zoneList: {
    flex: 1,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  zoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    marginVertical: 2,
  },
  zoneItemSelected: {
    backgroundColor: '#e6f7f4',
    borderColor: colors.primary,
  },
  radioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  radioCircleSelected: {
    borderColor: colors.primary,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  zoneItemContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  zoneName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
  },
  zoneSubtext: {
    fontSize: 11,
    color: colors.textMuted,
  },
  badge: {
    backgroundColor: '#eef2ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4f46e5',
  },
  noResults: {
    textAlign: 'center',
    fontSize: 13,
    color: colors.textMuted,
    paddingVertical: spacing.xl,
  },
  footer: {
    backgroundColor: '#f8fafc',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  footerButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cancelButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  cancelButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  confirmButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  confirmButtonDisabled: {
    backgroundColor: colors.textMuted,
  },
  confirmButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  confirmButtonTextDisabled: {
    color: 'rgba(255, 255, 255, 0.5)',
  },
})
