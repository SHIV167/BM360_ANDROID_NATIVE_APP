import React, { useState } from 'react'
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, TextInput,
  Switch, ActivityIndicator, Platform, KeyboardAvoidingView,
} from 'react-native'
import { colors, spacing } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../lib/toastConfig'

interface ComplaintRegistrationModalProps {
  visible: boolean
  onClose: () => void
  onSubmit: (data: any) => void
  zones?: any[]
  services?: string[]
}

export function ComplaintRegistrationModal({
  visible,
  onClose,
  onSubmit,
  zones = [],
  services = ['Housekeeping', 'Electrical', 'Plumbing', 'HVAC', 'Civil', 'Pest Control', 'Other'],
}: ComplaintRegistrationModalProps) {
  const insets = useSafeAreaInsets()
  
  // Form state
  const [image, setImage] = useState<string | null>(null)
  const [instructions, setInstructions] = useState('')
  const [priority, setPriority] = useState<'P2' | 'P1'>('P2')
  const service = 'Housekeeping'
  const zone = ''
  const subArea = ''
  const [allZones, setAllZones] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync()
    if (!perm.granted) return
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      cameraType: ImagePicker.CameraType.back,
    })
    if (!res.canceled && res.assets?.[0]) {
      setImage(res.assets[0].uri)
    }
  }

  const handleSubmit = async () => {
    if (!instructions.trim()) {
      showToast('Work instructions are required', 'validation')
      return
    }
    setSubmitting(true)
    try {
      await onSubmit({
        instructions,
        priority,
        service,
        zone,
        subArea,
        image,
        allZones,
      })
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalCard, { paddingBottom: spacing.lg + insets.bottom }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerSubtitle}>COMPLAINT REGISTRATION & DISPATCH ENGINE</Text>
              <Text style={styles.headerTitle}>Register Operational Complaint</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scrollView}
          >
            {/* 1. OPERATIONAL SCOPE */}
            <View style={styles.section}>
              <Text style={styles.sectionNumber}>1. OPERATIONAL SCOPE</Text>

              {/* Service Catalog */}
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Service Catalog</Text>
                <View style={styles.fixedBadge}>
                  <Text style={styles.fixedBadgeText}>FIXED</Text>
                </View>
              </View>
              <View style={styles.serviceCard}>
                <Ionicons name="build" size={20} color={colors.primary} />
                <Text style={styles.serviceText}>{service}</Text>
              </View>

              {/* Target Location / Zone */}
              <Text style={styles.fieldLabel}>Target Location / Zone</Text>
              <View style={styles.zoneActions}>
                <TouchableOpacity style={styles.qrButton}>
                  <Ionicons name="qr-code" size={16} color={colors.primary} />
                  <Text style={styles.qrButtonText}>Scan QR</Text>
                </TouchableOpacity>
                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>All Zones</Text>
                  <Switch
                    value={allZones}
                    onValueChange={setAllZones}
                    trackColor={{ false: '#e5e7eb', true: colors.primary }}
                    thumbColor="#fff"
                  />
                </View>
              </View>

              <TouchableOpacity style={styles.zoneDropdown}>
                <Text style={styles.zoneDropdownText}>{zone || 'Select Zone...'}</Text>
                <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              {/* Scan Facility QR */}
              <View style={styles.qrSection}>
                <View style={styles.qrBadge}>
                  <Text style={styles.qrBadgeText}>INSTANT</Text>
                </View>
                <TouchableOpacity style={styles.scanButton}>
                  <Ionicons name="scan" size={18} color={colors.primary} />
                  <Text style={styles.scanButtonText}>Scan</Text>
                </TouchableOpacity>
                <Text style={styles.qrDescription}>Scan QR code on location to automatically select area</Text>
              </View>

              <Text style={styles.infoText}>
                Showing {zones.length} assigned zone(s). Toggle &ldquo;All Zones&rdquo; to select any campus zone.
              </Text>

              {/* Sub-Area */}
              <Text style={styles.fieldLabel}>Sub-Area / Specific Location</Text>
              <Text style={styles.subAreaLabel}>{zone} 1 Sub-Areas</Text>
              <TouchableOpacity style={styles.zoneDropdown}>
                <Text style={styles.zoneDropdownText}>{subArea || 'Choose Sub-Area... (1)'}</Text>
                <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
              </TouchableOpacity>
              {subArea && (
                <View style={styles.selectedSubArea}>
                  <Text style={styles.selectedSubAreaText}>{subArea}</Text>
                  <Text style={styles.subAreaCode}>Z20_OUTSIDE_BMCC</Text>
                </View>
              )}
            </View>

            {/* 2. OPERATIONAL IMAGE & EVIDENCE CAPTURE */}
            <View style={styles.section}>
              <Text style={styles.sectionNumber}>2. OPERATIONAL IMAGE & EVIDENCE CAPTURE (OPTIONAL)</Text>
              
              <TouchableOpacity onPress={takePhoto} style={styles.imageUploadBox}>
                {image ? (
                  <>
                    <Ionicons name="checkmark-circle" size={48} color={colors.success} />
                    <Text style={styles.imageUploadTitle}>Photo Captured</Text>
                    <Text style={styles.imageUploadDesc}>Tap to retake</Text>
                  </>
                ) : (
                  <>
                    <View style={styles.cameraIcon}>
                      <Ionicons name="camera" size={32} color={colors.primary} />
                    </View>
                    <Text style={styles.imageUploadTitle}>Attach Live Site Image or Photo</Text>
                    <Text style={styles.imageUploadDesc}>
                      Capture on-site condition from mobile camera (JPEG, PNG, WEBP, HEIC up to 25MB)
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              
              <TouchableOpacity onPress={takePhoto} style={styles.takePhotoButton}>
                <Ionicons name="camera" size={18} color="#fff" />
                <Text style={styles.takePhotoButtonText}>Take Photo</Text>
              </TouchableOpacity>
            </View>

            {/* 3. OPERATIONAL DIRECTIVES & PRIORITY */}
            <View style={styles.section}>
              <Text style={styles.sectionNumber}>3. OPERATIONAL DIRECTIVES & PRIORITY</Text>

              {/* Work Instructions */}
              <Text style={styles.fieldLabel}>Work Instructions & Details *</Text>
              <TextInput
                value={instructions}
                onChangeText={setInstructions}
                placeholder="Enter complaint details or work instructions here..."
                placeholderTextColor={colors.textMuted}
                style={styles.textArea}
                multiline
                textAlignVertical="top"
              />

              {/* Operational Priority */}
              <Text style={styles.fieldLabel}>Operational Priority</Text>
              <Text style={styles.prioritySubLabel}>Response window is set automatically</Text>

              <View style={styles.priorityContainer}>
                {/* P2 - Standard */}
                <TouchableOpacity
                  onPress={() => setPriority('P2')}
                  style={[styles.priorityCard, priority === 'P2' && styles.priorityCardSelected]}
                >
                  <View style={styles.priorityHeader}>
                    <Ionicons name={priority === 'P2' ? 'warning' : 'warning-outline'} size={24} color={priority === 'P2' ? '#f59e0b' : colors.textMuted} />
                    <View style={[styles.priorityBadge, { backgroundColor: priority === 'P2' ? '#fef3c7' : '#f3f4f6' }]}>
                      <Text style={[styles.priorityBadgeText, { color: priority === 'P2' ? '#d97706' : colors.textMuted }]}>P2 · STANDARD</Text>
                    </View>
                  </View>
                  <Text style={[styles.priorityTitle, { color: priority === 'P2' ? '#000' : colors.textSecondary }]}>High Priority</Text>
                  <Text style={[styles.priorityDesc, { color: priority === 'P2' ? colors.textMuted : colors.textMuted }]}>Standard Shift Complaint</Text>
                  <View style={styles.priorityFooter}>
                    <Text style={[styles.priorityTime, { color: priority === 'P2' ? colors.success : colors.textMuted }]}>60 Mins Time</Text>
                    {priority === 'P2' && <Ionicons name="checkmark-circle" size={18} color={colors.success} />}
                  </View>
                </TouchableOpacity>

                {/* P1 - Urgent */}
                <TouchableOpacity
                  onPress={() => setPriority('P1')}
                  style={[styles.priorityCard, priority === 'P1' && styles.priorityCardSelected]}
                >
                  <View style={styles.priorityHeader}>
                    <Ionicons name={priority === 'P1' ? 'flame' : 'flame-outline'} size={24} color={priority === 'P1' ? '#ef4444' : colors.textMuted} />
                    <View style={[styles.priorityBadge, { backgroundColor: priority === 'P1' ? '#fee2e2' : '#f3f4f6' }]}>
                      <Text style={[styles.priorityBadgeText, { color: priority === 'P1' ? '#dc2626' : colors.textMuted }]}>P1 · IMMEDIATE</Text>
                    </View>
                  </View>
                  <Text style={[styles.priorityTitle, { color: priority === 'P1' ? '#000' : colors.textSecondary }]}>Urgent Priority</Text>
                  <Text style={[styles.priorityDesc, { color: priority === 'P1' ? colors.textMuted : colors.textMuted }]}>Critical Escalation</Text>
                  <View style={styles.priorityFooter}>
                    <Text style={[styles.priorityTime, { color: priority === 'P1' ? colors.success : colors.textMuted }]}>30 Mins Time</Text>
                    {priority === 'P1' && <Ionicons name="checkmark-circle" size={18} color={colors.success} />}
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelButton}>
              <Ionicons name="close" size={18} color="#fff" />
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSubmit} style={styles.submitButton} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="add" size={18} color="#fff" />
                  <Text style={styles.submitButtonText}>Register Complaint</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '95%',
  },
  header: {
    backgroundColor: '#065f46',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  headerContent: {
    flex: 1,
  },
  headerSubtitle: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
    padding: spacing.lg,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.md,
    letterSpacing: 0.5,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: spacing.sm,
  },
  fixedBadge: {
    backgroundColor: '#e5e7eb',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  fixedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6b7280',
  },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  serviceText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginLeft: spacing.sm,
  },
  zoneActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  qrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    backgroundColor: '#f0fdf4',
  },
  qrButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  zoneDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginBottom: spacing.md,
  },
  zoneDropdownText: {
    fontSize: 14,
    color: colors.text,
  },
  qrSection: {
    backgroundColor: '#f0fdf4',
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  qrBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
  },
  qrBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
  },
  scanButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  qrDescription: {
    fontSize: 12,
    color: colors.textMuted,
  },
  infoText: {
    fontSize: 11,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  subAreaLabel: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  selectedSubArea: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 10,
    padding: spacing.md,
  },
  selectedSubAreaText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  subAreaCode: {
    fontSize: 11,
    color: colors.textMuted,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  imageUploadBox: {
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cameraIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  imageUploadTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  imageUploadDesc: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  takePhotoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
  },
  takePhotoButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 14,
    color: colors.text,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: spacing.md,
  },
  prioritySubLabel: {
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  priorityContainer: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  priorityCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
  },
  priorityCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#f0fdf4',
  },
  priorityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  priorityBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  priorityTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  priorityDesc: {
    fontSize: 12,
    marginBottom: spacing.sm,
  },
  priorityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priorityTime: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cancelButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f97316',
    paddingVertical: 14,
    borderRadius: 12,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  submitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#22c55e',
    paddingVertical: 14,
    borderRadius: 12,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
})
