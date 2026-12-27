import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, Image,
  RefreshControl, StyleSheet, Alert, Modal,
} from 'react-native'
import * as Location from 'expo-location'
import { useRouter } from 'expo-router'
import { DashboardShell } from '../components/DashboardShell'
import { Card, Button, Input, Badge, StatCard, EmptyState, AppModal, PhotoGallery } from '../components/ui'
import { QRScanner } from '../components/QRScanner'
import { ModernLoader } from '../components/ModernLoader'
import ZoneSelectModal from '../components/ZoneSelectModal'
import { ProfileScreen } from '../components/ProfileScreen'
import { api, photoUrl, uriToDataUrl, dedupePhotos } from '../lib/api'
import { useServiceOptions } from '../lib/useServices'
import { colors, spacing } from '../lib/theme'
import { useAuth } from '../lib/auth'
import { pickStaffMatch, resolveStaffRoleLabel, staffZones } from '../lib/staff'
import { parseQrPayload } from '../lib/qrPayload'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import * as FileSystem from 'expo-file-system/legacy'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { showToast as showAppToast } from '../lib/toastConfig'

type Tab = 'complaints' | 'attendance' | 'profile'
const TABS = [
  { key: 'complaints', label: 'Complaints', icon: 'chatbox-ellipses-outline' as const },
  { key: 'attendance', label: 'Attendance', icon: 'calendar-outline' as const },
  { key: 'profile', label: 'Profile', icon: 'person-outline' as const },
]

const SERVICES = ['Housekeeping', 'Electrical', 'Plumbing', 'HVAC', 'Civil', 'Pest Control', 'Other']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

export default function AgencyDashboard() {
  const { session, logout } = useAuth()
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('complaints')
  const [loading, setLoading] = useState(true)
  const [tabLoading, setTabLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [complaints, setComplaints] = useState<any[]>([])
  const [staff, setStaff] = useState<any[]>([])
  const [zones, setZones] = useState<any[]>([])
  const [agencies, setAgencies] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [attendance, setAttendance] = useState<any[]>([])
  const sessionRoleLabel = ['Agency Manager', 'Agency Supervisor', 'Field Staff'].includes(session?.role || '') ? session?.role : 'Field Staff'
  const [me, setMe] = useState<any>({ name: session?.name || '', role: sessionRoleLabel, agency: '', agencyId: session?.agencyId ?? null, zones: [] as string[] })
  const [detail, setDetail] = useState<any>(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [myZones, setMyZones] = useState<string[]>([])
  const [currentZone, setCurrentZone] = useState('')
  const [dateFilter, setDateFilter] = useState('Last 7 Days')
  const [zoneModalOpen, setZoneModalOpen] = useState(false)
  const [showQuickAttendance, setShowQuickAttendance] = useState(false)

  const showToast = (msg: string, type: 'success' | 'error' | 'info' | 'validation' = 'success') => {
    showAppToast(msg, type)
  }

  const handleTabChange = (newTab: string) => {
    if (newTab === tab) return
    setTabLoading(true)
    setTab(newTab as Tab)
    setTimeout(() => setTabLoading(false), 300)
  }

  const load = useCallback(async () => {
    try {
      const [c, s, z, a, n, at] = await Promise.all([
        api.get('/api/complaints').catch(() => ({ complaints: [] })),
        api.get('/api/staff').catch(() => ({ staff: [] })),
        api.get('/api/zones').catch(() => ({ zones: [] })),
        api.get('/api/agencies').catch(() => ({ agencies: [] })),
        api.get('/api/notifications').catch(() => ({ notifications: [] })),
        api.get('/api/attendance?format=json').catch(() => ({ records: [] })),
      ])
      setComplaints(c.complaints || [])
      setStaff(s.staff || [])
      setZones(z.zones || [])
      setAgencies(a.agencies || [])
      setNotifications(n.notifications || [])
      setAttendance(at.records || [])

      // Resolve logged-in staff profile — same matching & role logic as the web portal
      const staffList = s.staff || []
      const st = (session?.staffId != null ? staffList.find((x: any) => x.id === session.staffId) : null) || pickStaffMatch(staffList, session?.uid || '')
      if (st) {
        const roleLabel = resolveStaffRoleLabel(st, a.agencies || [])
        const zList = staffZones(st)
        setMyZones(zList)
        setMe({
          name: st.name, role: roleLabel, agency: st.agency_name || '', agencyId: st.agency_id ?? null, zones: zList, staffId: st.id,
        })
        setCurrentZone('All Zones')
      } else if (session?.role && session.role !== 'User') {
        // No staff record matched — trust the role resolved at login
        setMe((p: any) => ({ ...p, role: session.role }))
      }
    } catch {} finally { setLoading(false); setRefreshing(false) }
  }, [session])

  useEffect(() => { load() }, [load])

  // Load saved operational zone from AsyncStorage
  useEffect(() => {
    AsyncStorage.getItem('bm360_operational_zone').then((z) => {
      if (z) setCurrentZone(z === 'All Campus Zones (Entire Complex)' ? 'All Zones' : z)
    })
  }, [])

  // Agency-scoped complaints with zone filtering based on user role.
  // sameAgency: strict agency_id match for resolved identities; unresolved
  // identities (no agency_id on staff) fall back to agency name / unassigned
  // only, so other agencies' complaints never leak. Admin sees everything.
  const isAdmin = session?.role === 'Admin'
  const sameAgency = (oid: any, oname: string) => {
    if (isAdmin) return true
    if (me.agencyId != null) return oid === me.agencyId || (oid == null && oname === me.agency)
    return oid == null || (!!me.agency && oname === me.agency)
  }
  const userHasAllZones = me.zones.length === 0 || me.zones.some((z: string) => /all\s*(zone|campus|complex|area)/i.test(z))
  const myComplaints = complaints.filter((c) =>
    sameAgency(c.agency_id, c.agency_name || '') &&
    (userHasAllZones || (c.zone && me.zones.includes(c.zone)))
  )
  const pending = myComplaints.filter((c) => c.status !== 'COMPLETED' && c.status !== 'RESOLVED')
  const completed = myComplaints.filter((c) => c.status === 'COMPLETED' || c.status === 'RESOLVED')
  // Staff: Manager sees all, Supervisor/Field Staff see only staff in their zones
  const myStaff = staff.filter((s) => {
    if (!sameAgency(s.agency_id, s.agency_name || '')) return false
    if (me.role === 'Agency Manager') return true
    // For supervisor/field staff, filter by zones
    return userHasAllZones || staffZones(s).some((z: string) => me.zones.includes(z))
  })
  const myNotifications = notifications.filter((n) =>
    sameAgency(n.agency_id ?? null, '') &&
    (userHasAllZones || !n.zone || me.zones.includes(n.zone)))

  const filteredComplaints = myComplaints.filter((c) => {
    const q = search.toLowerCase()
    const cz = String(c.zone || '').trim().toLowerCase()
    const uz = String(currentZone || '').trim().toLowerCase()
    const zoneOk = !uz || /all\s*(zone|campus|complex|area)/i.test(uz) || !cz || cz === uz || cz.includes(uz) || uz.includes(cz)
    const matchQ = !q || (c.public_id || String(c.id || '')).toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q) || (c.zone || '').toLowerCase().includes(q) || (c.service || c.complaint_type || '').toLowerCase().includes(q) || (c.reporter_name || c.reported_by || '').toLowerCase().includes(q)
    const matchS = statusFilter === 'All' || (statusFilter === 'Pending' ? c.status !== 'COMPLETED' && c.status !== 'RESOLVED' : c.status === statusFilter)
    return zoneOk && matchQ && matchS
  })

  const slaInfo = (c: any) => {
    const iso = c.dueDateIso || c.due_date
    if (!iso) return null
    const diff = new Date(iso).getTime() - Date.now()
    const hrs = Math.floor(Math.abs(diff) / 3600000)
    const mins = Math.floor((Math.abs(diff) % 3600000) / 60000)
    return { breached: diff < 0, label: diff < 0 ? `BREACHED ${hrs}h ${mins}m` : `${hrs}h ${mins}m left` }
  }

  const completeComplaint = async (c: any, photos: any[]) => {
    try {
      if (photos.length) {
        const fd = new FormData()
        fd.append('id', String(c.id))
        photos.forEach((p) => fd.append('addPhotos', p))
        await api.patch('/api/complaints', fd)
      }
      await api.patch('/api/complaints', { id: c.id, status: 'COMPLETED', actor: me.name, role: me.role })
      showToast('Complaint marked completed')
      setDetail(null); load()
    } catch (e: any) { showToast(e.message || 'Update failed', 'error') }
  }

  const markNotificationRead = async (id: number) => {
    await api.patch('/api/notifications', { id, read: true }).catch(() => {})
    setNotifications((p) => p.map((n) => n.id === id ? { ...n, read: true } : n))
  }
  const markAllRead = async () => {
    await api.patch('/api/notifications', { all: true }).catch(() => {})
    setNotifications((p) => p.map((n) => ({ ...n, read: true })))
  }

  const roleLabel = me.role
  const canManage = roleLabel === 'Agency Manager' || session?.role === 'Admin'

  if (loading) {
    return (
      <DashboardShell title="BM360" role={roleLabel} tabs={TABS} activeTab={tab} onTabChange={handleTabChange} loading={loading}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ModernLoader size={100} logoSize={50} />
        </View>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell
      title="Agency Dashboard"
      subtitle={`${me.agency || 'My Agency'} • ${roleLabel}`}
      role={roleLabel}
      tabs={TABS} activeTab={tab} onTabChange={handleTabChange}
      pendingCount={pending.length}
      loading={tabLoading}
    >
      <ScrollView
        style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor={colors.primary} />}
      >
        {/* User card */}
        <Card style={{ marginBottom: spacing.md }}>
          <Text style={styles.greeting}>Good Afternoon</Text>
          <Text style={styles.userName}>{me.name}</Text>
          <Text style={styles.userRole}>{me.role}</Text>
        </Card>

        {tab === 'complaints' && (
          <>
            {/* Complaint Management section */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
              <Text style={styles.sectionTitle}>Complaint Management</Text>
              <View style={styles.badge}><Text style={styles.badgeText}>{pending.length}</Text></View>
            </View>

            {/* Complaint Overview */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
              <Text style={styles.sectionTitle}>Complaint Overview</Text>
            </View>
            <View style={{ flexDirection: 'column', gap: spacing.sm, marginBottom: spacing.md }}>
              <Button title="Mark Attendance" icon="calendar" variant="outline" onPress={() => setShowQuickAttendance(true)} style={{ height: 40, width: '100%' }} />
              <Button title="+ New Complaint" icon="add" onPress={() => setShowForm(true)} style={{ height: 40, width: '100%' }} />
            </View>

            {/* Date filters */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {['Last 7 Days', 'Today', '30 Days', 'Calendar', 'All'].map((f) => (
                <TouchableOpacity key={f} onPress={() => setDateFilter(f)} style={[styles.filterChip, dateFilter === f && styles.filterChipActive]}>
                  <Text style={[styles.filterText, dateFilter === f && { color: '#fff' }]}>{f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Summary cards — tap to filter the complaint list */}
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
              {([
                { key: 'All', label: 'All', value: myComplaints.length, sub: 'Total Complaints' },
                { key: 'Pending', label: 'Needs Action', value: pending.length, sub: 'Pending Complaints' },
                { key: 'Completed', label: 'Resolved', value: completed.length, sub: 'Completed Complaints' },
              ] as const).map((s) => {
                const active = statusFilter === s.key
                return (
                  <TouchableOpacity key={s.key} style={{ flex: 1 }} onPress={() => setStatusFilter(s.key)} activeOpacity={0.8}>
                    <Card style={{ padding: spacing.md, borderWidth: 1.5, borderColor: active ? colors.primary : colors.border }}>
                      <Text style={styles.summaryLabel}>{s.label}</Text>
                      <Text style={styles.summaryValue}>{s.value}</Text>
                      <Text style={styles.summarySub}>{s.sub}</Text>
                    </Card>
                  </TouchableOpacity>
                )
              })}
            </View>

            {/* All Complaints */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
              <Text style={styles.sectionTitle}>All Complaints</Text>
              <TouchableOpacity onPress={() => setZoneModalOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#e6f7f4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}>
                <Ionicons name="map" size={14} color={colors.info} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.info }}>Change Zone</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.zoneText}>{currentZone} • Showing {filteredComplaints.length} of {myComplaints.length} complaints</Text>

            <View style={styles.searchRow}>
              <View style={[styles.inputWrap, { flex: 1 }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={search} onChangeText={setSearch} placeholder="Search by ID, title, description, zone, service, officer..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {['All', 'Pending', 'Completed'].map((f) => (
                <TouchableOpacity key={f} onPress={() => setStatusFilter(f)} style={[styles.filterChip, statusFilter === f && styles.filterChipActive]}>
                  <Text style={[styles.filterText, statusFilter === f && { color: '#fff' }]}>{f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {filteredComplaints.map((c) => <ComplaintRow key={c.id} c={c} onPress={() => setDetail(c)} sla={slaInfo(c)} />)}
            {!filteredComplaints.length && <EmptyState icon="chatbox-ellipses-outline" title="No complaints found" />}
          </>
        )}

        {tab === 'attendance' && (
          <AttendanceTab staff={myStaff} me={me} zones={zones} canManage={canManage} canExport={session?.role === 'Admin'} onDone={() => { showToast('Attendance marked'); load() }} showToast={showToast} />
        )}

        {tab === 'profile' && (
          <ProfileScreen
            me={me}
            session={session}
            myZones={myZones}
            onLogout={async () => {
              await logout()
              router.replace('/login')
            }}
          />
        )}
      </ScrollView>

      {/* Complaint detail modal */}
      <ComplaintDetailModal
        complaint={detail} visible={!!detail} onClose={() => setDetail(null)}
        onComplete={(photos) => detail && completeComplaint(detail, photos)} showToast={showToast}
        onDelete={(id) => {
          setComplaints(complaints.filter((c) => c.id !== id))
          load()
        }}
        zones={zones}
        me={me}
        session={session}
        agencies={agencies}
        canAssign={canManage}
        onChanged={load}
        staff={myStaff}
      />
      {/* New complaint form */}
      <NewComplaintModal
        visible={showForm} onClose={() => setShowForm(false)}
        zones={zones} agencyId={me.agencyId} me={me} myZones={myZones}
        onCreated={() => { setShowForm(false); showToast('Complaint registered'); load() }}
        showToast={showToast}
      />
      {/* Zone selection modal */}
      <ZoneSelectModal
        visible={zoneModalOpen}
        onClose={() => setZoneModalOpen(false)}
        currentZone={currentZone}
        allowedZones={myZones}
        onConfirm={(zone) => {
          const z = zone === 'All Campus Zones (Entire Complex)' ? 'All Zones' : zone
          setCurrentZone(z)
          AsyncStorage.setItem('bm360_operational_zone', z)
          setZoneModalOpen(false)
          showToast(`Zone switched to ${z}`, 'info')
        }}
      />

      {/* Quick Mark Attendance modal */}
      <AppModal visible={showQuickAttendance} onClose={() => setShowQuickAttendance(false)} title="Mark Attendance">
        <QuickAttendanceModalContent
          me={me}
          complaint={{ zone: currentZone }}
          session={session}
          showToast={showToast}
          onClose={() => setShowQuickAttendance(false)}
          onDone={() => { setShowQuickAttendance(false); showToast('Attendance marked'); load() }}
        />
      </AppModal>
    </DashboardShell>
  )
}

function photosOf(c: any): string[] {
  try {
    const p = typeof c.photos === 'string' ? JSON.parse(c.photos) : c.photos
    if (Array.isArray(p) && p.length) return dedupePhotos([...p, c.photo_url])
  } catch {}
  return c.photo_url ? [c.photo_url] : []
}

function ActivityIndicatorView() {
  return <Text style={{ color: colors.textMuted }}>Loading…</Text>
}

function ComplaintRow({ c, onPress, sla }: { c: any; onPress: () => void; sla?: { breached: boolean; label: string } | null }) {
  const done = c.status === 'COMPLETED' || c.status === 'RESOLVED'
  const inProgress = c.status === 'IN_PROGRESS'
  const thumbUri = (() => { const p = photosOf(c)[0]; return p ? photoUrl(p) : null })()
  const priorityColor = c.priority === 'HIGH' || c.priority === 'CRITICAL' ? colors.danger : c.priority === 'MEDIUM' ? colors.warning : colors.info
  const statusColor = done ? colors.success : inProgress ? colors.info : colors.warning
  const statusText = done ? 'COMPLETED' : inProgress ? 'IN PROGRESS' : 'PENDING'

  // Format date
  const createdDate = c.created_at ? new Date(c.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
  const createdTime = c.created_at ? new Date(c.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'

  return (
    <TouchableOpacity onPress={onPress}>
      <Card style={[styles.complaintCard, { borderLeftWidth: 4, borderLeftColor: statusColor }]}>
        {/* Header: ID and Status */}
        <View style={styles.complaintHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            {thumbUri ? <Image source={{ uri: thumbUri }} style={styles.rowThumb} resizeMode="cover" /> : null}
            <View style={styles.complaintId}>
              <Text style={styles.complaintIdText}>#{c.id || c.public_id || '—'}</Text>
            </View>
          </View>
          <View style={[styles.statusChip, { backgroundColor: statusColor }]}>
            <Text style={styles.statusChipText}>{statusText}</Text>
          </View>
        </View>

        {/* Title */}
        <Text style={styles.complaintTitle} numberOfLines={2}>{c.title || c.description?.slice(0, 80) || 'Complaint'}</Text>

        {/* Location and Service */}
        <View style={styles.complaintMeta}>
          <View style={styles.complaintMetaItem}>
            <Ionicons name="location" size={14} color={colors.textMuted} />
            <Text style={styles.complaintMetaText}>{c.zone || '—'}{c.sub_area ? `, ${c.sub_area}` : ''}</Text>
          </View>
          <View style={styles.complaintMetaItem}>
            <Ionicons name="build" size={14} color={colors.textMuted} />
            <Text style={styles.complaintMetaText}>{c.service || 'General'}</Text>
          </View>
        </View>

        {/* Footer: Priority, Date, SLA */}
        <View style={styles.complaintFooter}>
          <View style={[styles.priorityChip, { backgroundColor: priorityColor }]}>
            <Ionicons name={c.priority === 'HIGH' || c.priority === 'CRITICAL' ? 'flame' : 'warning'} size={12} color="#fff" />
            <Text style={styles.priorityChipText}>{c.priority || 'MEDIUM'}</Text>
          </View>
          <View style={styles.complaintDate}>
            <Ionicons name="calendar" size={12} color={colors.textMuted} />
            <Text style={styles.complaintDateText}>{createdDate} • {createdTime}</Text>
          </View>
          {sla && (
            <View style={[styles.slaChip, { backgroundColor: sla.breached ? colors.danger : colors.warning }]}>
              <Ionicons name="time" size={12} color="#fff" />
              <Text style={styles.slaChipText}>{sla.label}</Text>
            </View>
          )}
        </View>
      </Card>
    </TouchableOpacity>
  )
}

function ComplaintDetailModal({ complaint, visible, onClose, onComplete, showToast, onDelete, zones, me, session, agencies, canAssign, onChanged, staff }: { complaint: any; visible: boolean; onClose: () => void; onComplete: (photos: any[]) => void; showToast: (m: string, t?: 'success' | 'error' | 'info' | 'validation') => void; onDelete?: (id: number) => void; zones?: any[]; me?: any; session?: any; agencies?: any[]; canAssign?: boolean; onChanged?: () => void; staff?: any[] }) {
  const [photos, setPhotos] = useState<any[]>([])
  const [uploading, setUploading] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [tab, setTab] = useState<'details' | 'photos' | 'actions'>('details')

  useEffect(() => {
    setPhotos([])
    setTab('details')
  }, [complaint?.id])

  const pickPhotos = async (source: 'gallery' | 'camera' = 'gallery') => {
    let res: any
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) { showToast('Camera permission required', 'error'); return }
      res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
    } else {
      res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7 })
    }
    if (res.canceled || !res.assets?.length) return
    const room = 5 - photosOf(complaint).length - photos.length
    const accepted = res.assets.slice(0, Math.max(0, room))
    if (res.assets.length > accepted.length) showToast(`Max 5 photos per complaint`, 'info')
    for (const a of accepted) {
      if (a.fileSize && a.fileSize > 5 * 1024 * 1024) { showToast('Image exceeds 5MB', 'error'); continue }
      photos.push({ uri: a.uri, name: a.fileName || 'photo.jpg', type: a.mimeType || 'image/jpeg' })
    }
    setPhotos([...photos])
  }

  const doComplete = async () => {
    const existing = photosOf(complaint).length
    if (!existing && !photos.length) { showToast('Evidence photo required before completion', 'validation'); return }
    setCompleting(true)
    if (photos.length) {
      setUploading(true)
      try {
        const fd = new FormData()
        fd.append('id', String(complaint.id))
        photos.forEach((p) => fd.append('addPhotos', p as any))
        await api.patch('/api/complaints', fd)
      } catch (e: any) { showToast(e.message || 'Photo upload failed', 'error'); setUploading(false); setCompleting(false); return }
      setUploading(false)
    }
    await onComplete([])
    setCompleting(false)
  }

  const changeStatus = async (newStatus: string) => {
    try {
      await api.patch('/api/complaints', { id: complaint.id, status: newStatus, actor: me?.role || 'Agency', role: me?.role || 'Agency' })
      showToast(`Status changed to ${newStatus}`)
      onClose()
      onComplete([])
    } catch (e: any) { showToast(e.message || 'Failed to update status', 'error') }
  }

  const assignAgency = async (agency: any | null) => {
    if (!complaint || assigning) return
    setAssigning(true)
    try {
      await api.patch('/api/complaints', {
        id: complaint.id,
        agencyId: agency ? agency.id : null,
        agencyName: agency ? agency.name : '',
        actor: me?.name || 'Agency', role: me?.role || 'Agency',
      })
      showToast(agency ? `Assigned to ${agency.name}` : 'Agency unassigned')
      onChanged?.()
      onClose()
    } catch (e: any) { showToast(e.message || 'Failed to assign agency', 'error') }
    setAssigning(false)
  }

  const handleDelete = () => {
    Alert.alert(
      'Delete Complaint',
      `Are you sure you want to delete complaint ${complaint.public_id || '#' + complaint.id}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.del('/api/complaints', { id: complaint.id })
              showToast('Complaint deleted', 'info')
              onDelete?.(complaint.id)
              onClose()
            } catch (e: any) { showToast(e.message || 'Failed to delete', 'error') }
          },
        },
      ]
    )
  }

  if (!visible || !complaint) return null
  const done = complaint.status === 'COMPLETED' || complaint.status === 'RESOLVED'
  const inProgress = complaint.status === 'IN_PROGRESS'
  const allPhotos = [...photosOf(complaint), ...photos.map((p) => p.uri)]

  // Role-based permissions: Only Admin can delete
  const isAdmin = session?.role === 'Admin' || me?.role === 'Admin'
  const canDelete = isAdmin

  // Format dates
  const createdDate = complaint.created_at ? new Date(complaint.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
  const createdTime = complaint.created_at ? new Date(complaint.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'
  const dueDate = complaint.dueDateIso || complaint.due_date ? new Date(complaint.dueDateIso || complaint.due_date).toLocaleString('en-IN') : '—'

  return (
    <AppModal visible={visible} onClose={onClose} title={complaint.public_id || `#${complaint.id}`}>
      {/* Status Header */}
      <View style={styles.detailHeader}>
        <View style={[styles.detailStatusBadge, { backgroundColor: done ? colors.success : inProgress ? colors.info : colors.warning }]}>
          <Text style={styles.detailStatusText}>{done ? 'COMPLETED' : inProgress ? 'IN PROGRESS' : 'PENDING'}</Text>
        </View>
        <View style={[styles.detailPriorityBadge, { backgroundColor: complaint.priority === 'HIGH' || complaint.priority === 'CRITICAL' ? colors.danger : complaint.priority === 'MEDIUM' ? colors.warning : colors.info }]}>
          <Ionicons name={complaint.priority === 'HIGH' || complaint.priority === 'CRITICAL' ? 'flame' : 'warning'} size={14} color="#fff" />
          <Text style={styles.detailPriorityText}>{complaint.priority || 'MEDIUM'}</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.detailTabs}>
        {(['details', 'photos', 'actions'] as const).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={[styles.detailTab, tab === t && styles.detailTabActive]}>
            <Text style={[styles.detailTabText, tab === t && styles.detailTabTextActive]}>{t === 'details' ? 'Details' : t === 'photos' ? `Photos (${allPhotos.length})` : 'Actions'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'details' ? (
        <ScrollView style={{ maxHeight: '70%' }}>
          {/* Photo thumbnails */}
          {allPhotos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {allPhotos.slice(0, 8).map((p, i) => {
                const u = photoUrl(p)
                return u ? <Image key={i} source={{ uri: u }} style={styles.photo} resizeMode="cover" /> : null
              })}
            </ScrollView>
          )}

          {/* Title Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Title</Text>
            <Text style={styles.detailSectionValue}>{complaint.title || '—'}</Text>
          </View>

          {/* Description Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Description</Text>
            <Text style={styles.detailSectionValue}>{complaint.description || '—'}</Text>
          </View>

          {/* Location Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Location</Text>
            <View style={styles.detailRow}>
              <Ionicons name="location" size={16} color={colors.textMuted} />
              <Text style={styles.detailSectionValue}>{complaint.zone || '—'}</Text>
            </View>
            {complaint.sub_area && (
              <View style={styles.detailRow}>
                <Ionicons name="navigate" size={16} color={colors.textMuted} />
                <Text style={styles.detailSectionValue}>{complaint.sub_area}</Text>
              </View>
            )}
          </View>

          {/* Service Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Service Type</Text>
            <View style={styles.detailRow}>
              <Ionicons name="build" size={16} color={colors.textMuted} />
              <Text style={styles.detailSectionValue}>{complaint.service || 'General'}</Text>
            </View>
          </View>

          {/* Agency Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Assigned Agency</Text>
            <View style={styles.detailRow}>
              <Ionicons name="business" size={16} color={colors.textMuted} />
              <Text style={styles.detailSectionValue}>{complaint.agency_name || '—'}</Text>
            </View>
          </View>

          {/* Official Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Assigned Official</Text>
            <View style={styles.detailRow}>
              <Ionicons name="id-card" size={16} color={colors.textMuted} />
              <Text style={styles.detailSectionValue}>{complaint.official_name || '—'}</Text>
            </View>
          </View>

          {/* Reporter Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Reported By</Text>
            <View style={styles.detailRow}>
              <Ionicons name="person" size={16} color={colors.textMuted} />
              <Text style={styles.detailSectionValue}>{complaint.reported_by || complaint.reporter_name || '—'}</Text>
            </View>
          </View>

          {/* Time Section */}
          <View style={styles.detailSection}>
            <Text style={styles.detailSectionLabel}>Timeline</Text>
            <View style={styles.detailRow}>
              <Ionicons name="calendar" size={16} color={colors.textMuted} />
              <Text style={styles.detailSectionValue}>Created: {createdDate} at {createdTime}</Text>
            </View>
            {dueDate !== '—' && (
              <View style={styles.detailRow}>
                <Ionicons name="time" size={16} color={colors.textMuted} />
                <Text style={styles.detailSectionValue}>Due: {dueDate}</Text>
              </View>
            )}
          </View>
        </ScrollView>
      ) : tab === 'photos' ? (
        <ScrollView style={{ maxHeight: '70%' }}>
          <PhotoGallery photos={photosOf(complaint)} photoUrl={(f: string) => photoUrl(f) || f} />
          {photos.map((p, i) => <Image key={'new' + i} source={{ uri: p.uri }} style={styles.photo} resizeMode="cover" />)}
          {!done && (
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <Button title="Gallery" icon="images" variant="outline" onPress={() => pickPhotos('gallery')} style={{ flex: 1 }} />
              <Button title="Camera" icon="camera" variant="outline" onPress={() => pickPhotos('camera')} style={{ flex: 1 }} />
            </View>
          )}
          {done && !allPhotos.length && <Text style={styles.itemSub}>No photos attached</Text>}
        </ScrollView>
      ) : (
        <ScrollView style={{ maxHeight: '70%' }}>
          {canAssign && (
            <>
              <Text style={styles.sectionTitle}>Assign Agency</Text>
              <Text style={styles.itemSub}>Current: {complaint.agency_name || complaint.agency || 'Unassigned'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
                <TouchableOpacity
                  onPress={() => assignAgency(null)} disabled={assigning}
                  style={{ marginRight: 8, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: !complaint.agency_id && !complaint.agency_name ? colors.primary : colors.border, backgroundColor: !complaint.agency_id && !complaint.agency_name ? colors.primaryBg : '#fff' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: !complaint.agency_id && !complaint.agency_name ? colors.primary : colors.textSecondary }}>Unassigned</Text>
                </TouchableOpacity>
                {(agencies || []).filter((a: any) => a.status !== 'Inactive').map((a: any) => {
                  const active = complaint.agency_id === a.id || complaint.agency_name === a.name
                  return (
                    <TouchableOpacity key={a.id} onPress={() => assignAgency(a)} disabled={assigning}
                      style={{ marginRight: 8, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primaryBg : '#fff' }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.primary : colors.textSecondary }}>{a.name}</Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </>
          )}
          <Text style={styles.sectionTitle}>Update Status</Text>
          <Text style={styles.itemSub}>Current: {complaint.status === 'IN_PROGRESS' ? 'In Progress' : complaint.status === 'COMPLETED' ? 'Completed' : complaint.status === 'RESOLVED' ? 'Resolved' : 'Pending'}</Text>

          {!done ? (
            <View style={{ marginTop: spacing.sm }}>
              {!inProgress && (
                <Button title="Start Work — Mark In Progress" icon="time" variant="secondary" onPress={() => changeStatus('IN_PROGRESS')} style={{ marginBottom: spacing.sm }} />
              )}
              <Button
                title={inProgress ? 'Mark Completed (photo required)' : 'Mark Completed'}
                icon="checkmark-done"
                loading={completing || uploading}
                onPress={doComplete}
                style={{ marginBottom: spacing.sm }}
              />
              <Button title="Mark Resolved" icon="checkmark-circle" variant="outline" onPress={() => changeStatus('RESOLVED')} style={{ marginBottom: spacing.sm }} />
              {!allPhotos.length && (
                <Text style={[styles.itemSub, { color: colors.warning }]}>Attach at least one evidence photo in the Photos tab before marking Completed.</Text>
              )}
            </View>
          ) : (
            <View style={{ marginTop: spacing.sm }}>
              <Button title="Reopen Complaint" icon="refresh" variant="outline" onPress={() => changeStatus('PENDING')} style={{ marginBottom: spacing.sm }} />
              <Text style={[styles.itemSub, { color: colors.success }]}>This complaint is {complaint.status === 'RESOLVED' ? 'resolved' : 'completed'}.</Text>
            </View>
          )}

          {canDelete && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Danger Zone</Text>
              <Button title="Delete Complaint" icon="trash" variant="danger" onPress={handleDelete} />
            </>
          )}
        </ScrollView>
      )}

    </AppModal>
  )
}

function QuickAttendanceModalContent({ me, complaint, session, showToast, onClose, onDone }: any) {
  const [photo, setPhoto] = useState<string | null>(null)
  const [photoBase64, setPhotoBase64] = useState<string | null>(null)
  const [remarks, setRemarks] = useState('')
  const [saving, setSaving] = useState(false)
  const [location, setLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        setLocationError('Location permission denied')
        return null
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude, accuracy: loc.coords.accuracy || 0 })
      setLocationError(null)
      return { lat: loc.coords.latitude, lng: loc.coords.longitude, accuracy: loc.coords.accuracy || 0 }
    } catch (e: any) {
      setLocationError(e.message || 'Failed to get location')
      return null
    }
  }

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync()
    if (!perm.granted) { showToast('Camera permission required', 'error'); return }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      cameraType: ImagePicker.CameraType.front,
    })
    if (!res.canceled) {
      const a = res.assets[0]
      try {
        const blob = await (await fetch(a.uri)).blob()
        const reader = new FileReader()
        reader.onloadend = () => {
          const b64 = reader.result as string
          setPhotoBase64(b64)
          setPhoto(a.uri)
        }
        reader.onerror = () => {
          showToast('Failed to process photo', 'error')
          setPhoto(null)
          setPhotoBase64(null)
        }
        reader.readAsDataURL(blob)
      } catch (e: any) {
        showToast('Failed to process photo', 'error')
        setPhoto(null)
        setPhotoBase64(null)
      }
    }
  }

  const markAttendance = async () => {
    if (!photoBase64) {
      showToast('Photo is mandatory — capture a photo with the camera first', 'error')
      return
    }
    setSaving(true)
    setLocationError(null)
    try {
      const loc = await getCurrentLocation()
      const gpsString = loc ? `${loc.lat},${loc.lng}` : ''
      const accuracy = loc ? `${Math.round(loc.accuracy)}m` : ''

      const attRes = await api.post('/api/attendance', {
        staffId: me.staffId,
        staffName: me.name,
        zone: complaint.zone || '',
        timestamp: new Date().toISOString(),
        gps: gpsString,
        accuracy: accuracy,
        photo: photoBase64 || undefined,
        mobile: session?.uid || '',
        agency: me.agency || '',
        remarks: remarks || (complaint.id ? `Complaint work: ${complaint.public_id || '#' + complaint.id}` : 'Daily attendance check-in'),
      })
      if (attRes && attRes.photoFile === '') {
        showToast('Attendance saved, but the photo could not be uploaded', 'info')
      }

      showToast('Attendance marked successfully')
      setPhoto(null)
      setPhotoBase64(null)
      setRemarks('')
      setLocation(null)
      onDone()
    } catch (e: any) {
      showToast(e.message || 'Failed to mark attendance', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScrollView style={{ maxHeight: '70%' }}>
      {/* Staff Info */}
      <Card style={{ marginBottom: spacing.md, padding: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={[styles.avatar, { width: 48, height: 48, marginRight: 12, backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{(me.name || 'U').slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{me.name}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{me.role} • {me.agency}</Text>
          </View>
        </View>
      </Card>

      {/* Complaint Reference */}
      <Card style={{ marginBottom: spacing.md, padding: spacing.md, backgroundColor: colors.infoBg, borderColor: colors.info, borderWidth: 1 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.info, textTransform: 'uppercase', marginBottom: 4 }}>Complaint Reference</Text>
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>{complaint.public_id || (complaint.id ? `#${complaint.id}` : 'Daily Attendance')}</Text>
        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>{complaint.title || complaint.description?.slice(0, 50) || 'General attendance check-in'}</Text>
      </Card>

      {/* Remarks */}
      <View style={{ marginBottom: spacing.md }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing.sm }}>
          Remarks (Optional)
        </Text>
        <TextInput
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Add any notes..."
          placeholderTextColor={colors.textMuted}
          style={[styles.modernInput, { height: 80 }]}
          multiline
          textAlignVertical="top"
        />
      </View>

      {/* Location Status */}
      {locationError ? (
        <View style={[styles.modernStatusBox, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
          <Ionicons name="warning" size={18} color={colors.danger} />
          <Text style={[styles.modernStatusText, { color: colors.danger }]}>{locationError}</Text>
        </View>
      ) : location ? (
        <View style={[styles.modernStatusBox, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
          <Ionicons name="location" size={18} color={colors.success} />
          <Text style={[styles.modernStatusText, { color: colors.success }]}>
            Location captured • {Math.round(location.accuracy)}m accuracy
          </Text>
        </View>
      ) : (
        <View style={[styles.modernStatusBox, { backgroundColor: colors.infoBg, borderColor: colors.info }]}>
          <Ionicons name="information-circle" size={18} color={colors.info} />
          <Text style={[styles.modernStatusText, { color: colors.info }]}>
            Location captured on submit
          </Text>
        </View>
      )}

      {/* Photo Capture */}
      <View style={{ marginVertical: spacing.md }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing.sm }}>
          Photo Evidence <Text style={{ color: colors.danger }}>*</Text>
        </Text>
        <TouchableOpacity onPress={takePhoto} style={styles.modernPhotoBox}>
          {photo ? (
            <>
              <Image source={{ uri: photo }} style={styles.modernPhotoPreview} resizeMode="cover" />
              <View style={styles.modernPhotoOverlay}>
                <View style={{ backgroundColor: colors.success, width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="checkmark" size={28} color="#fff" />
                </View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff', marginTop: 8 }}>Photo Captured</Text>
                <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>Tap to retake</Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.modernPhotoIcon}>
                <Ionicons name="camera" size={32} color={colors.primary} />
              </View>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 12 }}>Capture Photo</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>Front camera • Required</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Submit Button */}
      <Button
        title="Mark Attendance"
        icon="checkmark"
        loading={saving}
        disabled={!photoBase64}
        onPress={markAttendance}
        style={{ height: 50, borderRadius: 12 }}
      />
    </ScrollView>
  )
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  )
}

function NewComplaintModal({ visible, onClose, zones, agencyId, me, myZones, onCreated, showToast }: any) {
  const serviceOptions = useServiceOptions(SERVICES)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [zone, setZone] = useState('')
  const [subArea, setSubArea] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>(['Housekeeping'])
  const [priority, setPriority] = useState('MEDIUM')
  const [photos, setPhotos] = useState<any[]>([])
  const [saving, setSaving] = useState(false)
  const [zonePicker, setZonePicker] = useState(false)
  const [subAreaPicker, setSubAreaPicker] = useState(false)
  const [showQRScanner, setShowQRScanner] = useState(false)
  const [areaRecords, setAreaRecords] = useState<{ name: string; zone: string }[]>([])

  useEffect(() => {
    if (visible) {
      setTitle('')
      setDesc('')
      setZone('')
      setSubArea('')
      setSelectedServices(['Housekeeping'])
      setPriority('MEDIUM')
      setPhotos([])
    }
  }, [visible])

  useEffect(() => {
    api.get('/api/areas').then((d) => {
      const list = (d.areas || []).filter((a: any) => a.status !== 'Inactive' && a.name)
      setAreaRecords(list.map((a: any) => ({ name: a.name, zone: a.zone || '' })))
    }).catch(() => {})
  }, [])

  // Only show zones the user is assigned to
  const userHasAllZones = me.zones.length === 0 || me.zones.some((z: string) => /all\s*(zone|campus|complex|area)/i.test(z))
  // The campus-wide sentinel row is covered by the "All Area" picker option — exclude it here.
  const activeZones = (zones || []).filter((z: any) => z.status !== 'Inactive' && !/all\s*(zone|campus|complex|area)/i.test(z.name))
  const zoneNameMatch = (a: string, b: string) => {
    const norm = (s: string) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
    const x = norm(a), y = norm(b)
    return !!x && !!y && (x === y || x.includes(y) || y.includes(x))
  }
  const matchedZones = userHasAllZones ? activeZones : activeZones.filter((z: any) => (me.zones || []).some((mz: string) => zoneNameMatch(mz, z.name)))
  // Never dead-end: if scoped matching yields nothing (stale zone names),
  // fall back to the full active zone list.
  const allowedZones = matchedZones.length ? matchedZones : activeZones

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

  const toggleService = (s: string) => {
    setSelectedServices(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    )
  }

  const pickMedia = async (source: 'gallery' | 'camera') => {
    let res: any
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) { showToast('Camera permission required', 'error'); return }
      res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
      if (res.canceled) return
      const room = 5 - photos.length
      res.assets = res.assets.slice(0, Math.max(0, room))
    } else {
      res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7 })
      if (res.canceled) return
      const ok = res.assets.filter((a: any) => !a.fileSize || a.fileSize <= 5 * 1024 * 1024).slice(0, 5 - photos.length)
      setPhotos([...photos, ...ok.map((a: any) => ({ uri: a.uri, name: a.fileName || 'photo.jpg', type: a.mimeType || 'image/jpeg' }))])
      return
    }
    const ok = res.assets.filter((a: any) => !a.fileSize || a.fileSize <= 5 * 1024 * 1024)
    setPhotos([...photos, ...ok.map((a: any) => ({ uri: a.uri, name: a.fileName || 'photo.jpg', type: a.mimeType || 'image/jpeg' }))])
  }

  const submit = async () => {
    if (!desc.trim()) { showToast('Complaint details are required', 'validation'); return }
    if (!zone && allowedZones.length) { showToast('Please select a zone', 'validation'); return }
    if (selectedServices.length === 0) { showToast('Please select at least one service', 'validation'); return }
    setSaving(true)
    try {
      const photoData = (await Promise.all(photos.map((p) => uriToDataUrl(p.uri).catch(() => null)))).filter(Boolean)
      await api.post('/api/complaints', {
        title: title.trim() || desc.trim().slice(0, 60),
        description: desc.trim(),
        zone,
        subArea,
        service: selectedServices.join(', '),
        priority,
        source: 'Agency',
        reportedBy: 'Agency',
        name: me.name,
        agencyId: agencyId || undefined,
        photos: photoData,
      })
      onCreated()
    } catch (e: any) { showToast(e.message || 'Failed to register complaint', 'error') }
    setSaving(false)
  }

  if (!visible) return null
  return (
    <AppModal visible={visible} onClose={onClose} title="Register Operational Complaint">
      <ScrollView style={{ maxHeight: '85%' }}>
        {/* OPERATIONAL SCOPE Section */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[styles.sectionTitle, { fontSize: 13, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }]}>OPERATIONAL SCOPE</Text>

          {/* Service Catalog (Multi-select) */}
          <View style={{ marginBottom: spacing.md }}>
            <Text style={styles.label}>Service Catalog</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {serviceOptions.map((s) => {
                const isSelected = selectedServices.includes(s)
                return (
                  <TouchableOpacity
                    key={s}
                    onPress={() => toggleService(s)}
                    style={[styles.serviceCard, isSelected && styles.serviceCardSelected]}
                  >
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
                    </View>
                    <Text style={[styles.serviceText, isSelected && { color: '#fff' }]}>{s}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          {/* Target Location / Zone */}
          <View style={{ marginBottom: spacing.md }}>
            <Text style={styles.label}>Target Location / Zone</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setZonePicker(true)} style={[styles.selectBox, { flex: 1 }]}>
                <Text style={{ color: zone ? colors.text : colors.textMuted, fontSize: 14 }}>{zone || 'Select zone'}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowQRScanner(true)} style={[styles.qrButton]}>
                <Ionicons name="qr-code-outline" size={18} color={colors.primary} />
                <Text style={styles.qrButtonText}>Scan QR</Text>
              </TouchableOpacity>
            </View>
            {userHasAllZones && (
              <Text style={styles.hint}>Showing {allowedZones.length} zone(s). Toggle 'All Zones' to select any campus zone.</Text>
            )}
          </View>

          {/* Sub-Area */}
          {zone && zone !== 'All Zones' && (
            <View style={{ marginBottom: spacing.md }}>
              <Text style={styles.label}>Sub-Area / Specific Location</Text>
              {subAreaOptions.length > 0 ? (
                <TouchableOpacity onPress={() => setSubAreaPicker(true)} style={styles.selectBox}>
                  <Text style={{ color: subArea ? colors.text : colors.textMuted, fontSize: 14 }}>{subArea || 'Choose sub-area...'}</Text>
                  <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ) : (
                <TextInput
                  value={subArea}
                  onChangeText={setSubArea}
                  placeholder="Enter specific location (optional)"
                  placeholderTextColor={colors.textMuted}
                  style={styles.textInput}
                />
              )}
            </View>
          )}
        </View>

        {/* OPERATIONAL DIRECTIVES & PRIORITY Section */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[styles.sectionTitle, { fontSize: 13, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }]}>OPERATIONAL DIRECTIVES & PRIORITY</Text>

          {/* Work Instructions */}
          <View style={{ marginBottom: spacing.md }}>
            <Text style={styles.label}>Work Instructions & Details *</Text>
            <TextInput
              value={desc}
              onChangeText={setDesc}
              placeholder="Enter complaint details or work instructions here..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={[styles.textInput, { minHeight: 80, textAlignVertical: 'top' }]}
            />
          </View>

          {/* Operational Priority Cards */}
          <Text style={styles.label}>Operational Priority</Text>
          <Text style={styles.hint}>Response window is set automatically</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
            {/* P2 - Standard */}
            <TouchableOpacity
              onPress={() => setPriority('MEDIUM')}
              style={[styles.priorityCard, priority === 'MEDIUM' && styles.priorityCardSelected, { flex: 1 }]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Ionicons name="warning" size={16} color={priority === 'MEDIUM' ? colors.warning : colors.textMuted} />
                <Text style={[styles.priorityTitle, { marginLeft: 6, color: priority === 'MEDIUM' ? colors.warning : colors.textMuted }]}>High Priority</Text>
              </View>
              <Text style={[styles.prioritySub, { color: priority === 'MEDIUM' ? colors.text : colors.textSecondary }]}>P2 - STANDARD</Text>
              <Text style={[styles.priorityDesc, { color: priority === 'MEDIUM' ? colors.text : colors.textSecondary }]}>Standard Shift Complaint</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                <Ionicons name="time" size={12} color={priority === 'MEDIUM' ? colors.success : colors.textMuted} />
                <Text style={[styles.priorityTime, { marginLeft: 4, color: priority === 'MEDIUM' ? colors.success : colors.textMuted }]}>60 Mins Time</Text>
                {priority === 'MEDIUM' && <Ionicons name="checkmark-circle" size={16} color={colors.success} style={{ marginLeft: 'auto' }} />}
              </View>
            </TouchableOpacity>

            {/* P1 - Immediate */}
            <TouchableOpacity
              onPress={() => setPriority('HIGH')}
              style={[styles.priorityCard, priority === 'HIGH' && styles.priorityCardSelected, { flex: 1 }]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Ionicons name="flame" size={16} color={priority === 'HIGH' ? colors.danger : colors.textMuted} />
                <Text style={[styles.priorityTitle, { marginLeft: 6, color: priority === 'HIGH' ? colors.danger : colors.textMuted }]}>Urgent Priority</Text>
              </View>
              <Text style={[styles.prioritySub, { color: priority === 'HIGH' ? colors.text : colors.textSecondary }]}>P1 - IMMEDIATE</Text>
              <Text style={[styles.priorityDesc, { color: priority === 'HIGH' ? colors.text : colors.textSecondary }]}>Critical Escalation</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                <Ionicons name="time" size={12} color={priority === 'HIGH' ? colors.danger : colors.textMuted} />
                <Text style={[styles.priorityTime, { marginLeft: 4, color: priority === 'HIGH' ? colors.danger : colors.textMuted }]}>30 Mins Time</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* OPERATIONAL IMAGE & EVIDENCE CAPTURE Section */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[styles.sectionTitle, { fontSize: 13, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }]}>OPERATIONAL IMAGE & EVIDENCE CAPTURE (OPTIONAL)</Text>

          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <TouchableOpacity onPress={() => pickMedia('gallery')} style={[styles.photoUploadBox, { flex: 1 }]}>
              <View style={styles.photoIconContainer}>
                <Ionicons name="images" size={28} color={colors.primary} />
              </View>
              <Text style={styles.photoUploadTitle}>Gallery</Text>
              <Text style={styles.photoUploadDesc}>Attach photos</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => pickMedia('camera')} style={[styles.photoUploadBox, { flex: 1 }]}>
              <View style={styles.photoIconContainer}>
                <Ionicons name="camera" size={28} color={colors.primary} />
              </View>
              <Text style={styles.photoUploadTitle}>Camera</Text>
              <Text style={styles.photoUploadDesc}>Capture live photo</Text>
            </TouchableOpacity>
          </View>

          {photos.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm }}>
              {photos.map((p, i) => (
                <View key={i} style={{ position: 'relative' }}>
                  <Image source={{ uri: p.uri }} style={styles.photoPreview} resizeMode="cover" />
                  <TouchableOpacity
                    onPress={() => setPhotos(photos.filter((_, idx) => idx !== i))}
                    style={styles.removePhotoBtn}
                  >
                    <Ionicons name="close-circle" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Submit Buttons */}
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
          <Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
          <Button title="Register Complaint" icon="add" loading={saving} onPress={submit} style={{ flex: 1 }} />
        </View>
      </ScrollView>

      {/* Zone Picker Modal */}
      <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zone">
        <ScrollView style={{ maxHeight: 400 }}>
          <TouchableOpacity onPress={() => { setZone('All Zones'); setSubArea(''); setZonePicker(false) }} style={styles.zoneRow}>
            <Text style={[styles.itemTitle, { fontWeight: '800', color: colors.primary }]}>All Area</Text>
            {zone === 'All Zones' && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
          </TouchableOpacity>
          {allowedZones.map((z: any) => (
            <TouchableOpacity key={z.id || z.name} onPress={() => { setZone(z.name); setSubArea(''); setZonePicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{z.name}</Text>
              {zone === z.name && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
          {!allowedZones.length && <Text style={styles.itemSub}>No zones available</Text>}
        </ScrollView>
      </AppModal>

      {/* Sub-Area Picker Modal */}
      <AppModal visible={subAreaPicker} onClose={() => setSubAreaPicker(false)} title="Select Sub-Area">
        <ScrollView style={{ maxHeight: 300 }}>
          {subAreaOptions.map((sa, i) => (
            <TouchableOpacity key={i} onPress={() => { setSubArea(sa); setSubAreaPicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{sa}</Text>
              {subArea === sa && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>

      {/* QR Scanner Modal */}
      <Modal visible={showQRScanner} animationType="slide" onRequestClose={() => setShowQRScanner(false)}>
        <QRScanner
          onScan={(data) => {
            const parsed = parseQrPayload(data)
            const zoneName = parsed.zone || ''
            const norm = zoneName.trim().toLowerCase()
            const match = allowedZones.find((z: any) => z.name === zoneName)
              || allowedZones.find((z: any) => String(z.name).toLowerCase() === norm)
              || allowedZones.find((z: any) => { const zn = String(z.name).toLowerCase(); return zn.includes(norm) || norm.includes(zn) })
            if (/^all\s*(zone|campus|complex|area)/i.test(zoneName)) {
              setZone('All Zones')
              setSubArea('')
              setShowQRScanner(false)
              showToast('Zone set to All Zones')
            } else if (match) {
              setZone(match.name)
              if (parsed.subArea) setSubArea(parsed.subArea)
              setShowQRScanner(false)
              showToast(`Zone set to ${match.name}`)
            } else {
              showToast('Zone not found in your assigned zones', 'error')
            }
          }}
          onClose={() => setShowQRScanner(false)}
        />
      </Modal>
    </AppModal>
  )
}

function AttendanceTab({ staff, me, zones, onDone, showToast, canManage, canExport }: any) {
  const [records, setRecords] = useState<any[]>([])
  const [selStaffId, setSelStaffId] = useState<number | null>(null)
  const [remarks, setRemarks] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [photoBase64, setPhotoBase64] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [editRecord, setEditRecord] = useState<any>(null)
  const [editRemarks, setEditRemarks] = useState('')
  const [editZone, setEditZone] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [location, setLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  // Staff options mirror the web portal's StaffOption shape
  const staffOptions = (staff || [])
    .map((s: any) => ({
      id: Number(s.id ?? s.dbId),
      name: s.name,
      zone: staffZones(s)[0] || 'All Zones',
      phone: s.phone || '',
      agency: s.agency_name || s.agency || me?.agency || '',
    }))
    .filter((s: any) => s.id && s.name)

  const refreshRecords = async () => {
    const d = await api.get('/api/attendance?format=json').catch(() => ({ records: [] }))
    setRecords(d.records || [])
  }

  useEffect(() => { refreshRecords() }, [])

  const todayStr = new Date().toDateString()
  const isToday = (r: any) => {
    const t = r.markedAt || r.marked_at || r.dateTime || r.timestamp
    if (!t) return false
    const d = new Date(t)
    return !isNaN(d.getTime()) && d.toDateString() === todayStr
  }
  // Scope records to this agency/zones — same rules as the staff list
  const myZoneList: string[] = me?.zones || []
  const hasAllZones = myZoneList.length === 0 || myZoneList.includes('All Zones')
  const scopedRecords = records.filter((r: any) => {
    const agOk = !me?.agency || !r.agency || String(r.agency) === String(me.agency)
    const znOk = hasAllZones || !r.zone || myZoneList.includes(r.zone)
    return agOk && znOk
  })
  const todayRecords = scopedRecords.filter(isToday)
  const filteredTodayRecords = todayRecords.filter((r: any) => {
    const q = search.toLowerCase()
    return !q || [r.staffName, r.staff_name, String(r.staffId || r.staff_id || ''), r.zone, r.agency, r.remarks].some((v) => String(v || '').toLowerCase().includes(q))
  })
  const selfStaff = staffOptions.find((s: any) => s.id === Number(me?.staffId)) || null
  const selfRecord = todayRecords.find((r: any) => Number(r.staffId) === Number(me?.staffId)) || null
  const markedIds = new Set(todayRecords.map((r: any) => Number(r.staffId)).filter((n: number) => !isNaN(n)))
  const availableStaff = staffOptions.filter((s: any) => !markedIds.has(s.id))
  // Individuals mark only themselves; manager/admin pick from unmarked staff
  const isSelfOnly = !canManage
  const detectedStaff = isSelfOnly
    ? selfStaff
    : (availableStaff.find((s: any) => s.id === selStaffId) ?? availableStaff[0] ?? null)

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        setLocationError('Location permission denied')
        return null
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude, accuracy: loc.coords.accuracy || 0 })
      setLocationError(null)
      return { lat: loc.coords.latitude, lng: loc.coords.longitude, accuracy: loc.coords.accuracy || 0 }
    } catch (e: any) {
      setLocationError(e.message || 'Failed to get location')
      return null
    }
  }

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync()
    if (!perm.granted) { showToast('Camera permission required', 'error'); return }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      cameraType: ImagePicker.CameraType.front,
    })
    if (!res.canceled) {
      const a = res.assets[0]
      try {
        const blob = await (await fetch(a.uri)).blob()
        const reader = new FileReader()
        reader.onloadend = () => {
          const b64 = reader.result as string
          setPhotoBase64(b64)
          setPhoto(a.uri)
        }
        reader.onerror = () => {
          showToast('Failed to process photo', 'error')
          setPhoto(null)
          setPhotoBase64(null)
        }
        reader.readAsDataURL(blob)
      } catch (e: any) {
        showToast('Failed to process photo', 'error')
        setPhoto(null)
        setPhotoBase64(null)
      }
    }
  }

  const mark = async () => {
    if (!detectedStaff) {
      showToast(isSelfOnly ? 'Your attendance is already marked today' : 'All staff already marked today', 'info')
      return
    }
    if (isSelfOnly && selfRecord) {
      showToast('Your attendance is already marked today', 'info')
      return
    }
    if (!photoBase64) {
      showToast('Photo is mandatory — capture a photo with the camera first', 'error')
      return
    }
    setSaving(true)
    setLocationError(null)
    try {
      const loc = await getCurrentLocation()
      const gpsString = loc ? `${loc.lat},${loc.lng}` : ''
      const accuracy = loc ? `${Math.round(loc.accuracy)}m` : ''

      const attRes = await api.post('/api/attendance', {
        staffId: detectedStaff.id,
        staffName: detectedStaff.name,
        zone: detectedStaff.zone || '',
        timestamp: new Date().toISOString(),
        gps: gpsString,
        accuracy: accuracy,
        photo: photoBase64 || undefined,
        mobile: detectedStaff.phone || '',
        agency: detectedStaff.agency || me?.agency || '',
        remarks: remarks || 'Daily attendance check-in',
      })
      if (attRes && attRes.photoFile === '') {
        showToast('Attendance saved, but the photo could not be uploaded', 'info')
      }

      showToast(`Attendance marked for ${detectedStaff.name}`)
      setSelStaffId(null)
      setRemarks('')
      setPhoto(null)
      setPhotoBase64(null)
      setLocation(null)
      await refreshRecords()
      onDone()
    } catch (e: any) {
      showToast(e.message || 'Failed to mark attendance', 'error')
    } finally {
      setSaving(false)
    }
  }

  const saveEdit = async () => {
    if (!editRecord?.id) return
    setEditSaving(true)
    try {
      await api.patch('/api/attendance', {
        id: editRecord.id,
        remarks: editRemarks,
        ...(editZone && editZone !== editRecord.zone ? { zone: editZone } : {}),
      })
      showToast('Attendance updated')
      setEditRecord(null)
      await refreshRecords()
    } catch (e: any) {
      showToast(e.message || 'Update failed', 'error')
    } finally {
      setEditSaving(false)
    }
  }

  const recordTime = (r: any) => {
    const t = r.markedAt || r.marked_at || r.timestamp
    if (t) {
      const d = new Date(t)
      if (!isNaN(d.getTime())) return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    }
    return r.dateTime || ''
  }
  // photoFile may be a full URL (Cloudinary), an /api/photo path, or a bare
  // filename — photoUrl() resolves all three correctly.
  const attendancePhotoRef = (r: any) => String(r.photoFile || r.photo_url || '')

  const exportAttendance = async (kind: 'pdf' | 'csv') => {
    const rows = [...scopedRecords].sort((a: any, b: any) => {
      const ta = new Date(a.markedAt || a.marked_at || a.dateTime || 0).getTime()
      const tb = new Date(b.markedAt || b.marked_at || b.dateTime || 0).getTime()
      return tb - ta
    })
    if (!rows.length) { showToast('No attendance records to export', 'error'); return }
    const escCsv = (v: any) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
    const fmtDT = (r: any) => {
      const t = r.markedAt || r.marked_at || r.dateTime
      const d = t ? new Date(t) : null
      return d && !isNaN(d.getTime()) ? d.toLocaleString('en-IN') : String(t || '')
    }
    const stamp = new Date().toISOString().slice(0, 10)
    try {
      if (kind === 'csv') {
        const header = ['Staff ID', 'Staff Name', 'Zone', 'Date & Time', 'GPS', 'Mobile', 'Agency', 'Accuracy', 'Remarks']
        const csv = [header.join(','), ...rows.map((r: any) => [
          r.staffId ?? r.staff_id ?? '', r.staffName || r.staff_name || '', r.zone || '', fmtDT(r), r.gps || '',
          r.mobile || '', r.agency || '', r.accuracy || '', r.remarks || '',
        ].map(escCsv).join(','))].join('\n')
        const uri = `${FileSystem.cacheDirectory}attendance-${stamp}.csv`
        await FileSystem.writeAsStringAsync(uri, csv)
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: 'Export Attendance (Excel)', UTI: 'public.comma-separated-values-text' })
        } else showToast('Sharing not available on this device', 'error')
      } else {
        const escHtml = (s: any) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
        const body = rows.map((r: any) => `<tr><td>${escHtml(r.staffId ?? r.staff_id ?? '')}</td><td>${escHtml(r.staffName || r.staff_name || '')}</td><td>${escHtml(r.zone || '')}</td><td>${escHtml(fmtDT(r))}</td><td>${escHtml(r.gps || '')}</td><td>${escHtml(r.mobile || '')}</td><td>${escHtml(r.agency || '')}</td><td>${escHtml(r.accuracy || '')}</td><td>${escHtml(r.remarks || '')}</td></tr>`).join('')
        const html = `<!doctype html><html><head><meta charset="utf-8"/><style>
          body{font-family:Arial,sans-serif;padding:24px;color:#111}
          h1{font-size:18px;margin:0 0 4px} p{font-size:11px;color:#666;margin:0 0 14px}
          table{width:100%;border-collapse:collapse;font-size:10px}
          th,td{border:1px solid #d1d5db;padding:5px 6px;text-align:left}
          th{background:#0b3c4a;color:#fff}
          tr:nth-child(even){background:#f8fafc}
        </style></head><body>
          <h1>BM360 — Attendance Report</h1>
          <p>Generated ${new Date().toLocaleString('en-IN')} · ${rows.length} record(s)${me?.agency ? ` · ${escHtml(me.agency)}` : ''}</p>
          <table><thead><tr><th>ID</th><th>Staff Name</th><th>Zone</th><th>Date &amp; Time</th><th>GPS</th><th>Mobile</th><th>Agency</th><th>Accuracy</th><th>Remarks</th></tr></thead><tbody>${body}</tbody></table>
        </body></html>`
        const { uri } = await Print.printToFileAsync({ html })
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export Attendance (PDF)', UTI: 'com.adobe.pdf' })
        } else showToast('Sharing not available on this device', 'error')
      }
    } catch (e: any) { showToast(e?.message || 'Export failed', 'error') }
  }

  return (
    <>
      <Card style={{ marginBottom: spacing.md, backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 0, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 }}>
        <View style={{ backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="calendar" size={20} color="#fff" />
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff' }}>Mark Attendance</Text>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: '#fff' }}>{todayRecords.length} Today</Text>
          </View>
        </View>

        {/* Staff Selection */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing.sm }}>
            {isSelfOnly ? 'Your Attendance' : 'Attendance For'}
          </Text>
          {isSelfOnly ? (
            <View style={[styles.modernSelectBox, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
              {selfStaff ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View style={[styles.avatar, { width: 40, height: 40, marginRight: 12, backgroundColor: colors.success }]}>
                    <Text style={styles.avatarText}>{(selfStaff.name || 'U').slice(0, 2).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>{selfStaff.name}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{selfStaff.zone}{selfStaff.agency ? ` • ${selfStaff.agency}` : ''}</Text>
                  </View>
                </View>
              ) : (
                <Text style={{ color: colors.textMuted, fontSize: 14, flex: 1 }}>Your staff profile not found</Text>
              )}
              {selfRecord && <Ionicons name="checkmark-circle" size={24} color={colors.success} />}
            </View>
          ) : (
            <TouchableOpacity onPress={() => setPickerOpen(true)} style={styles.modernSelectBox} disabled={!availableStaff.length}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                {detectedStaff ? (
                  <>
                    <View style={[styles.avatar, { width: 40, height: 40, marginRight: 12, backgroundColor: colors.primary }]}>
                      <Text style={styles.avatarText}>{(detectedStaff.name || 'U').slice(0, 2).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>{detectedStaff.name}</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{detectedStaff.zone}{detectedStaff.agency ? ` • ${detectedStaff.agency}` : ''}</Text>
                    </View>
                  </>
                ) : (
                  <Text style={{ color: colors.textMuted, fontSize: 14, flex: 1 }}>All staff marked today</Text>
                )}
              </View>
              {availableStaff.length > 0 && <Ionicons name="chevron-down" size={20} color={colors.textMuted} />}
            </TouchableOpacity>
          )}
          {selfRecord ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm }}>
              <Ionicons name="time" size={14} color={colors.success} />
              <Text style={{ fontSize: 12, color: colors.success, fontWeight: '600' }}>
                Marked today at {recordTime(selfRecord)}
              </Text>
            </View>
          ) : markedIds.size > 0 && availableStaff.length > 0 && !isSelfOnly ? (
            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: spacing.sm }}>
              {markedIds.size} staff already marked today — auto-skipped.
            </Text>
          ) : null}
        </View>

        {/* Remarks */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing.sm }}>
            Remarks (Optional)
          </Text>
          <TextInput
            value={remarks}
            onChangeText={setRemarks}
            placeholder="Add any notes..."
            placeholderTextColor={colors.textMuted}
            style={[styles.modernInput, { height: 80 }]}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* Location Status */}
        {locationError ? (
          <View style={[styles.modernStatusBox, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
            <Ionicons name="warning" size={18} color={colors.danger} />
            <Text style={[styles.modernStatusText, { color: colors.danger }]}>{locationError}</Text>
          </View>
        ) : location ? (
          <View style={[styles.modernStatusBox, { backgroundColor: colors.successBg, borderColor: colors.success }]}>
            <Ionicons name="location" size={18} color={colors.success} />
            <Text style={[styles.modernStatusText, { color: colors.success }]}>
              Location captured • {Math.round(location.accuracy)}m accuracy
            </Text>
          </View>
        ) : (
          <View style={[styles.modernStatusBox, { backgroundColor: colors.infoBg, borderColor: colors.info }]}>
            <Ionicons name="information-circle" size={18} color={colors.info} />
            <Text style={[styles.modernStatusText, { color: colors.info }]}>
              Location captured on submit
            </Text>
          </View>
        )}

        {/* Photo Capture */}
        <View style={{ marginVertical: spacing.lg }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing.sm }}>
            Photo Evidence <Text style={{ color: colors.danger }}>*</Text>
          </Text>
          <TouchableOpacity onPress={takePhoto} style={styles.modernPhotoBox}>
            {photo ? (
              <>
                <Image source={{ uri: photo }} style={styles.modernPhotoPreview} resizeMode="cover" />
                <View style={styles.modernPhotoOverlay}>
                  <View style={{ backgroundColor: colors.success, width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="checkmark" size={28} color="#fff" />
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff', marginTop: 8 }}>Photo Captured</Text>
                  <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>Tap to retake</Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.modernPhotoIcon}>
                  <Ionicons name="camera" size={32} color={colors.primary} />
                </View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 12 }}>Capture Photo</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>Front camera • Required</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Submit Button */}
        <Button
          title={isSelfOnly
            ? (selfRecord ? 'Attendance Marked' : 'Mark My Attendance')
            : (detectedStaff ? `Mark Attendance — ${detectedStaff.name.split(' ')[0]}` : 'All Staff Marked')}
          icon="checkmark"
          loading={saving}
          disabled={!detectedStaff || !photoBase64 || (isSelfOnly && !!selfRecord)}
          onPress={mark}
          style={{ height: 50, borderRadius: 12 }}
        />
      </Card>

      {/* Export — Admin only */}
      {canExport && (
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          <Button title="Download PDF" variant="outline" icon="document-text-outline" onPress={() => exportAttendance('pdf')} style={{ flex: 1, height: 44, borderRadius: 12 }} />
          <Button title="Download Excel" variant="outline" icon="grid-outline" onPress={() => exportAttendance('csv')} style={{ flex: 1, height: 44, borderRadius: 12 }} />
        </View>
      )}

      {/* Today's Records */}
      <Card style={{ borderRadius: 16, borderWidth: 0, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Today's Records ({filteredTodayRecords.length})
          </Text>
        </View>
        <View style={styles.searchRow}>
          <View style={[styles.inputWrap, { flex: 1, backgroundColor: '#F9FAFB', borderRadius: 10, borderWidth: 1, borderColor: colors.border }]}>
            <Ionicons name="search" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
            <TextInput value={search} onChangeText={setSearch} placeholder="Search by staff ID, name, zone, agency, remarks..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
          </View>
        </View>
        {filteredTodayRecords.map((r: any, i: number) => {
          const pf = attendancePhotoRef(r)
          return (
            <View key={r.id || i} style={[styles.modernAttendanceRecord, i < filteredTodayRecords.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                {pf ? (
                  <Image source={{ uri: photoUrl(pf) || undefined }} style={{ width: 48, height: 48, borderRadius: 24 }} resizeMode="cover" />
                ) : (
                  <View style={[styles.avatar, { width: 48, height: 48, backgroundColor: colors.successBg }]}>
                    <Ionicons name="checkmark" size={20} color={colors.success} />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{r.staffName || r.staff_name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{r.zone}</Text>
                    <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.textMuted }} />
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{recordTime(r)}</Text>
                  </View>
                  {(r.accuracy || r.remarks || r.mobile) ? (
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
                      {[
                        r.accuracy ? 'GPS ±' + r.accuracy : null,
                        r.mobile,
                        (r.remarks && r.remarks !== 'Daily attendance check-in') ? r.remarks : null
                      ].filter(Boolean).join(' • ')}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {canManage && (
                  <TouchableOpacity onPress={() => { setEditRecord(r); setEditRemarks(r.remarks || ''); setEditZone(r.zone || '') }} style={{ padding: 8, backgroundColor: colors.infoBg, borderRadius: 8 }}>
                    <Ionicons name="create-outline" size={18} color={colors.info} />
                  </TouchableOpacity>
                )}
                {pf && <Ionicons name="image" size={18} color={colors.primary} />}
              </View>
            </View>
          )
        })}
        {!todayRecords.length && <EmptyState icon="calendar-outline" title="No attendance today" />}
      </Card>

      {/* Edit Attendance Modal — manager/admin only */}
      <AppModal visible={!!editRecord} onClose={() => setEditRecord(null)} title="Edit Attendance">
        <Text style={styles.label}>Staff Member</Text>
        <Text style={[styles.itemTitle, { marginBottom: spacing.md }]}>{editRecord?.staffName || editRecord?.staff_name}</Text>
        <Text style={styles.label}>Zone</Text>
        <TextInput value={editZone} onChangeText={setEditZone} placeholder="Zone" placeholderTextColor={colors.textMuted} style={styles.textInput} />
        <Text style={[styles.label, { marginTop: spacing.md }]}>Remarks</Text>
        <TextInput value={editRemarks} onChangeText={setEditRemarks} placeholder="Remarks" placeholderTextColor={colors.textMuted} style={styles.textInput} multiline />
        <Button title="Save Changes" icon="save-outline" loading={editSaving} onPress={saveEdit} style={{ marginTop: spacing.md }} />
      </AppModal>

      {/* Staff Picker Modal — only unmarked staff */}
      <AppModal visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Select Staff">
        <ScrollView style={{ maxHeight: 400 }}>
          {availableStaff.map((s: any) => (
            <TouchableOpacity key={s.id} onPress={() => { setSelStaffId(s.id); setPickerOpen(false) }} style={styles.zoneRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={[styles.avatar, { width: 36, height: 36, marginRight: 12 }]}>
                  <Text style={styles.avatarText}>{(s.name || 'U').slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{s.name}</Text>
                  <Text style={styles.itemSub}>{s.zone}{s.agency ? ` • ${s.agency}` : ''}</Text>
                </View>
              </View>
              {detectedStaff?.id === s.id && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
          {!availableStaff.length && <EmptyState icon="checkmark-done-outline" title="All staff marked today" />}
        </ScrollView>
      </AppModal>
    </>
  )
}


const styles = StyleSheet.create({
  greeting: { fontSize: 18, fontWeight: '600', color: colors.text },
  userName: { fontSize: 24, fontWeight: '800', color: colors.tealDark, marginTop: 4 },
  userRole: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: spacing.md, marginTop: spacing.sm },
  searchRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, alignItems: 'center' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, height: 42 },
  searchInput: { flex: 1, fontSize: 14, color: colors.text, marginLeft: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  itemDate: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 4 },
  hint: { fontSize: 12.5, color: colors.textSecondary, backgroundColor: colors.infoBg, padding: 10, borderRadius: 10, marginBottom: spacing.md },
  detailLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 2 },
  detailValue: { fontSize: 14, color: colors.text, marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '600', color: '#374151', marginBottom: 6 },
  zoneText: { fontSize: 16, fontWeight: '700', color: colors.text },
  zoneStatus: { fontSize: 12, color: colors.success, marginTop: 2 },
  badge: { backgroundColor: colors.danger, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  summaryLabel: { fontSize: 12, color: colors.textSecondary, marginBottom: 4 },
  summaryValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  summarySub: { fontSize: 11, color: colors.textMuted },
  selectBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, height: 46, marginBottom: spacing.md },
  textInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 14, color: colors.text },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  zoneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  photo: { width: 80, height: 80, borderRadius: 10, marginRight: spacing.sm, marginTop: spacing.sm },
  // New Complaint Modal Styles
  serviceCard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, marginRight: 8, marginBottom: 8 },
  serviceCardSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkbox: { width: 18, height: 18, borderRadius: 4, borderWidth: 2, borderColor: colors.border, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  checkboxSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  serviceText: { fontSize: 12, fontWeight: '600', color: colors.text },
  qrButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.primary, borderRadius: 10, backgroundColor: colors.primaryBg },
  qrButtonText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  priorityCard: { padding: 12, borderRadius: 12, backgroundColor: '#fff', borderWidth: 2, borderColor: colors.border },
  priorityCardSelected: { backgroundColor: colors.primaryBg, borderColor: colors.primary },
  priorityTitle: { fontSize: 13, fontWeight: '700' },
  prioritySub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  priorityDesc: { fontSize: 10, marginTop: 2 },
  priorityTime: { fontSize: 11, fontWeight: '700' },
  photoUploadBox: { alignItems: 'center', padding: 20, borderRadius: 12, backgroundColor: '#F9FAFB', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed' },
  photoIconContainer: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primaryBg, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  photoUploadTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 4 },
  photoUploadDesc: { fontSize: 11, color: colors.textSecondary, textAlign: 'center' },
  photoPreview: { width: 70, height: 70, borderRadius: 8 },
  removePhotoBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12 },
  // Profile Styles
  profileAvatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  profileAvatarText: { fontSize: 24, fontWeight: '800', color: '#fff' },
  profileName: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 8 },
  roleBadge: { backgroundColor: '#FF6B35', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, marginBottom: 8 },
  roleBadgeText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.successBg },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '700', color: colors.success },
  // Attendance Styles
  locationStatus: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 8, borderWidth: 1, marginBottom: spacing.md },
  locationStatusText: { fontSize: 12, fontWeight: '600', marginLeft: 8 },
  photoCaptureBox: { alignItems: 'center', justifyContent: 'center', height: 120, borderRadius: 12, backgroundColor: '#F9FAFB', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', overflow: 'hidden' },
  photoCaptureIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primaryBg, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  photoCaptureTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 4 },
  photoCaptureDesc: { fontSize: 11, color: colors.textSecondary },
  photoCapturePreview: { position: 'absolute', width: '100%', height: '100%' },
  photoCaptureOverlay: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  photoCaptureText: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 8 },
  attendanceRecord: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  // Modern Attendance Styles
  modernSelectBox: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: 12, borderWidth: 2, backgroundColor: '#fff' },
  modernInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: 14, color: colors.text, backgroundColor: '#fff' },
  modernStatusBox: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: spacing.md },
  modernStatusText: { fontSize: 13, fontWeight: '600', marginLeft: 10, flex: 1 },
  modernPhotoBox: { alignItems: 'center', justifyContent: 'center', height: 160, borderRadius: 12, backgroundColor: '#F9FAFB', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', overflow: 'hidden' },
  modernPhotoIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primaryBg, alignItems: 'center', justifyContent: 'center' },
  modernPhotoPreview: { position: 'absolute', width: '100%', height: '100%' },
  modernPhotoOverlay: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  modernAttendanceRecord: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: spacing.md },
  // Complaint Card Styles
  complaintCard: { marginBottom: spacing.md, backgroundColor: '#fff', borderRadius: 12, padding: spacing.md, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 },
  complaintHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  rowThumb: { width: 44, height: 44, borderRadius: 8, marginRight: spacing.sm },
  complaintId: { backgroundColor: colors.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  complaintIdText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16 },
  statusChipText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  complaintTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  complaintMeta: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.sm },
  complaintMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  complaintMetaText: { fontSize: 12, color: colors.textSecondary },
  complaintFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  priorityChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  priorityChipText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  complaintDate: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  complaintDateText: { fontSize: 11, color: colors.textMuted },
  slaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  slaChipText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  // Detail Modal Styles
  detailHeader: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
  detailStatusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  detailStatusText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  detailPriorityBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  detailPriorityText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  detailTabs: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 10, padding: 4, marginBottom: spacing.md },
  detailTab: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  detailTabActive: { backgroundColor: colors.primary },
  detailTabText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  detailTabTextActive: { color: '#fff' },
  detailSection: { marginBottom: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  detailSectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  detailSectionValue: { fontSize: 14, color: colors.text, lineHeight: 20 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
})
