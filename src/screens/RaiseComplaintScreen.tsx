import React, { useEffect, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ScrollView, Image, Modal, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { api, uriToDataUrl } from '../lib/api'
import { parseQrPayload } from '../lib/qrPayload'
import { showToast } from '../lib/toastConfig'
import { QRScanner } from '../components/QRScanner'
import { Header, Button, Card, AppModal } from '../components/ui'
import { colors, spacing } from '../lib/theme'

const FALLBACK_TYPES = ['Housekeeping', 'Electrical', 'Plumbing', 'HVAC', 'Waste Management', 'Other']

export default function RaiseComplaintScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{
    zone?: string; area?: string; location?: string; subArea?: string
    agencyId?: string; agency?: string; service?: string
  }>()
  const [step, setStep] = useState<'form' | 'success'>('form')
  const [submittedId, setSubmittedId] = useState('')

  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [complaintType, setComplaintType] = useState('Housekeeping')
  const [zone, setZone] = useState('')
  const [subArea, setSubArea] = useState('')
  const [description, setDescription] = useState('')
  const [photos, setPhotos] = useState<{ uri: string; name: string; type: string }[]>([])

  const [zones, setZones] = useState<any[]>([])
  const [areaRecords, setAreaRecords] = useState<{ name: string; zone: string }[]>([])
  const [types, setTypes] = useState<string[]>(FALLBACK_TYPES)
  const [agencyId, setAgencyId] = useState<number | null>(null)
  const [agencyName, setAgencyName] = useState('')
  const [scannerOpen, setScannerOpen] = useState(false)
  const [zonePicker, setZonePicker] = useState(false)
  const [subAreaPicker, setSubAreaPicker] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get('/api/zones').then((d) => {
      const list = (d.zones || []).filter((z: any) => z.status !== 'Inactive')
      setZones(list)
    }).catch(() => {})
    api.get('/api/categories').then((d) => {
      const names = (d.categories || []).map((c: any) => c.name).filter(Boolean)
      if (names.length) setTypes(names)
    }).catch(() => {})
    api.get('/api/areas').then((d) => {
      const list = (d.areas || []).filter((a: any) => a.status !== 'Inactive' && a.name)
      setAreaRecords(list.map((a: any) => ({ name: a.name, zone: a.zone || '' })))
    }).catch(() => {})
  }, [])

  const zoneNamesMatch = (a: string, b: string) => {
    const x = String(a || '').trim().toLowerCase()
    const y = String(b || '').trim().toLowerCase()
    return !!x && !!y && (x === y || x.includes(y) || y.includes(x))
  }

  const applyLocation = (parsed: { zone?: string; subArea?: string; agencyId?: number | null; agency?: string; service?: string }) => {
    if (!parsed.zone && !parsed.agencyId) return false
    const match = parsed.zone
      ? zones.find((z: any) => zoneNamesMatch(z.name, parsed.zone!))
      : null
    if (parsed.zone) setZone(match ? match.name : parsed.zone)
    if (parsed.subArea) setSubArea(parsed.subArea)
    if (parsed.agencyId) setAgencyId(parsed.agencyId)
    if (parsed.agency) setAgencyName(parsed.agency)
    if (parsed.service && types.some((t) => zoneNamesMatch(t, parsed.service!))) {
      setComplaintType(types.find((t) => zoneNamesMatch(t, parsed.service!))!)
    }
    return true
  }

  // Master-data areas for the selected zone power the sub-area picker;
  // free text remains as fallback when a zone has no areas defined.
  const subAreaOptions = (() => {
    if (!zone || zone === 'All Zones') return [] as string[]
    const sz = String(zone).trim().toLowerCase()
    return areaRecords
      .filter((a) => {
        const az = (a.zone || '').trim().toLowerCase()
        return !!az && (az === sz || az.includes(sz) || sz.includes(az))
      })
      .map((a) => a.name)
  })()

  const handleScan = (data: string) => {
    const parsed = parseQrPayload(data)
    if (!applyLocation(parsed)) {
      showToast('QR code did not contain location data', 'error')
      return
    }
    setScannerOpen(false)
    showToast(`Location set to ${parsed.zone || 'assigned agency'}`)
  }

  // Deep link: bm360://raise-complaint?zone=..&agencyId=..&agency=..&area=..&service=..
  const deepLinkApplied = React.useRef(false)
  useEffect(() => {
    if (deepLinkApplied.current || !params.zone) return
    deepLinkApplied.current = true
    const ok = applyLocation({
      zone: params.zone,
      subArea: params.area || params.location || params.subArea,
      agencyId: params.agencyId ? Number(params.agencyId) || null : null,
      agency: params.agency,
      service: params.service,
    })
    if (ok) showToast(`Location set from QR link${params.zone ? `: ${params.zone}` : ''}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, zones.length])

  const pickMedia = async (source: 'gallery' | 'camera') => {
    let res: any
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) { showToast('Camera permission required', 'error'); return }
      res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
    } else {
      res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7 })
    }
    if (res.canceled || !res.assets?.length) return
    const room = 5 - photos.length
    const accepted = res.assets.slice(0, Math.max(0, room))
    if (res.assets.length > accepted.length) showToast('Max 5 photos', 'info')
    setPhotos([...photos, ...accepted
      .filter((a: any) => !a.fileSize || a.fileSize <= 5 * 1024 * 1024)
      .map((a: any) => ({ uri: a.uri, name: a.fileName || 'photo.jpg', type: a.mimeType || 'image/jpeg' }))])
  }

  const submit = async () => {
    if (!name.trim()) { showToast('Your name is required', 'validation'); return }
    if (mobile.replace(/\D/g, '').length < 10) { showToast('Enter a valid 10-digit mobile number', 'validation'); return }
    if (!description.trim()) { showToast('Complaint details are required', 'validation'); return }
    setSaving(true)
    try {
      const photoData = (await Promise.all(photos.map((p) => uriToDataUrl(p.uri).catch(() => null)))).filter(Boolean)
      const res = await api.post('/api/complaints', {
        complaintType,
        zone,
        subArea,
        description: description.trim(),
        reportedBy: 'Citizen',
        name: name.trim(),
        mobile: mobile.trim(),
        photos: photoData,
        agencyId: agencyId || undefined,
        agencyName: agencyName || undefined,
      })
      if (res?.ok === false) throw new Error(res.error || 'Failed to submit')
      setSubmittedId(res?.id || res?.complaint?.public_id || '')
      setStep('success')
    } catch (e: any) {
      showToast(e.message || 'Failed to submit complaint', 'error')
    }
    setSaving(false)
  }

  const reset = () => {
    setName(''); setMobile(''); setComplaintType(types[0] || 'Housekeeping')
    setZone(''); setSubArea(''); setDescription(''); setPhotos([])
    setAgencyId(null); setAgencyName(''); setStep('form')
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Report an Issue"
        subtitle="Bharat Mandapam Facility Management"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {step === 'success' ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}>
              <Ionicons name="checkmark" size={40} color={colors.success} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>Complaint Registered</Text>
            <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: spacing.sm, textAlign: 'center' }}>
              Your complaint{submittedId ? ` ${submittedId}` : ''} has been submitted successfully.{"\n"}Our team will review and resolve it soon.
            </Text>
            <View style={{ width: '100%', marginTop: spacing.xl, gap: spacing.sm }}>
              <Button title="Register Another Complaint" icon="add" onPress={reset} />
              <Button title="Back to Login" variant="outline" onPress={() => router.replace('/login')} />
            </View>
          </View>
        ) : (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl * 2 }} keyboardShouldPersistTaps="handled">
            {/* Scan QR to autofill location */}
            <TouchableOpacity onPress={() => setScannerOpen(true)} style={styles.scanBanner}>
              <View style={styles.scanIcon}>
                <Ionicons name="qr-code" size={26} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.scanTitle}>Scan Zone QR Code</Text>
                <Text style={styles.scanSub}>Point at the QR near your location to auto-fill zone & agency{zone ? ` · Currently: ${zone}` : ''}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.primary} />
            </TouchableOpacity>

            <Card style={{ padding: spacing.md, marginBottom: spacing.md }}>
              <Text style={styles.sectionTitle}>Your Details</Text>
              <TextInput value={name} onChangeText={setName} placeholder="Full name *" placeholderTextColor={colors.textMuted} style={styles.input} />
              <TextInput value={mobile} onChangeText={(v) => setMobile(v.replace(/[^\d+\s-]/g, '').slice(0, 15))} placeholder="Mobile number *" placeholderTextColor={colors.textMuted} keyboardType="phone-pad" style={styles.input} />
            </Card>

            <Card style={{ padding: spacing.md, marginBottom: spacing.md }}>
              <Text style={styles.sectionTitle}>Complaint Details</Text>

              <Text style={styles.label}>Issue Type</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }}>
                {types.map((tp) => {
                  const sel = complaintType === tp
                  return (
                    <TouchableOpacity key={tp} onPress={() => setComplaintType(tp)} style={[styles.chip, sel && styles.chipActive]}>
                      <Text style={[styles.chipText, sel && { color: '#fff' }]}>{tp}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>

              <Text style={styles.label}>Location / Zone</Text>
              <TouchableOpacity onPress={() => setZonePicker(true)} style={styles.selectBox}>
                <Text style={{ color: zone ? colors.text : colors.textMuted, fontSize: 14 }} numberOfLines={1}>{zone || 'Select zone (or scan QR above)'}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
              {!!agencyName && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.md }}>
                  <Ionicons name="business" size={14} color={colors.info} />
                  <Text style={{ fontSize: 12, color: colors.info }}>Assigned agency: {agencyName}</Text>
                </View>
              )}

              {zone && zone !== 'All Zones' && (
                <>
                  <Text style={styles.label}>Sub-Area / Specific Location</Text>
                  {subAreaOptions.length > 0 ? (
                    <TouchableOpacity onPress={() => setSubAreaPicker(true)} style={styles.selectBox}>
                      <Text style={{ color: subArea ? colors.text : colors.textMuted, fontSize: 14 }}>{subArea || 'Choose sub-area...'}</Text>
                      <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  ) : (
                    <TextInput value={subArea} onChangeText={setSubArea} placeholder="e.g. Near Gate 4, Basement 1" placeholderTextColor={colors.textMuted} style={styles.input} />
                  )}
                </>
              )}

              <Text style={styles.label}>Describe the Issue *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What is the problem? Describe it briefly..."
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
              />
            </Card>

            <Card style={{ padding: spacing.md, marginBottom: spacing.md }}>
              <Text style={styles.sectionTitle}>Photos (Optional)</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <TouchableOpacity onPress={() => pickMedia('gallery')} style={[styles.photoBtn, { flex: 1 }]}>
                  <Ionicons name="images" size={22} color={colors.primary} />
                  <Text style={styles.photoBtnText}>Gallery</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => pickMedia('camera')} style={[styles.photoBtn, { flex: 1 }]}>
                  <Ionicons name="camera" size={22} color={colors.primary} />
                  <Text style={styles.photoBtnText}>Camera</Text>
                </TouchableOpacity>
              </View>
              {photos.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.md }}>
                  {photos.map((p, i) => (
                    <View key={i} style={{ position: 'relative' }}>
                      <Image source={{ uri: p.uri }} style={styles.thumb} resizeMode="cover" />
                      <TouchableOpacity onPress={() => setPhotos(photos.filter((_, idx) => idx !== i))} style={styles.removeBtn}>
                        <Ionicons name="close-circle" size={20} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Button title="Submit Complaint" icon="send" loading={saving} onPress={submit} style={{ height: 50 }} />
            <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm }}>
              By submitting you agree that the information is accurate. Our team will respond based on the issue priority.
            </Text>
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      {/* Zone picker */}
      <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zone">
        <ScrollView style={{ maxHeight: 400 }}>
          <TouchableOpacity onPress={() => { setZone(''); setZonePicker(false) }} style={styles.zoneRow}>
            <Text style={[styles.itemText, { color: colors.textMuted }]}>— Not sure / General —</Text>
            {!zone && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
          </TouchableOpacity>
          {zones.map((z: any) => (
            <TouchableOpacity key={z.id || z.name} onPress={() => { setZone(z.name); setZonePicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemText}>{z.name}</Text>
              {zone === z.name && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
          {!zones.length && <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.lg }}>No zones available</Text>}
        </ScrollView>
      </AppModal>

      {/* Sub-Area picker */}
      <AppModal visible={subAreaPicker} onClose={() => setSubAreaPicker(false)} title="Select Sub-Area">
        <ScrollView style={{ maxHeight: 300 }}>
          {subAreaOptions.map((sa, i) => (
            <TouchableOpacity key={i} onPress={() => { setSubArea(sa); setSubAreaPicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemText}>{sa}</Text>
              {subArea === sa && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>

      {/* QR Scanner */}
      <Modal visible={scannerOpen} animationType="slide" onRequestClose={() => setScannerOpen(false)}>
        <QRScanner onScan={handleScan} onClose={() => setScannerOpen(false)} />
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  scanBanner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.primary, borderRadius: 14, padding: spacing.md, marginBottom: spacing.md,
  },
  scanIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  scanTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  scanSub: { fontSize: 11.5, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
  label: { fontSize: 12.5, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: spacing.xs },
  input: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10,
    paddingHorizontal: spacing.md, paddingVertical: 11, fontSize: 14, color: colors.text, marginBottom: spacing.sm,
  },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  selectBox: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10,
    paddingHorizontal: spacing.md, height: 46, marginBottom: spacing.md,
  },
  photoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.primaryBg,
  },
  photoBtnText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  thumb: { width: 72, height: 72, borderRadius: 10 },
  removeBtn: { position: 'absolute', top: -8, right: -8 },
  zoneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemText: { fontSize: 14, fontWeight: '500', color: colors.text, flex: 1 },
})
