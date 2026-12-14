import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, RefreshControl,
  StyleSheet, Image, Alert,
} from 'react-native'
import { DashboardShell } from '../components/DashboardShell'
import { Card, Button, Input, Badge, StatCard, EmptyState, AppModal, Toast, PhotoGallery } from '../components/ui'
import { ModernLoader } from '../components/ModernLoader'
import { api, photoUrl, uriToDataUrl } from '../lib/api'
import { useServiceOptions } from '../lib/useServices'
import { colors, spacing } from '../lib/theme'
import { useAuth } from '../lib/auth'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import * as FileSystem from 'expo-file-system/legacy'
import AdminMore from './AdminMore'

type Tab = 'overview' | 'complaints' | 'directory' | 'zones' | 'attendance' | 'alerts' | 'more'
const TABS = [
  { key: 'overview', label: 'Home', icon: 'grid-outline' as const },
  { key: 'complaints', label: 'Complaints', icon: 'chatbox-ellipses-outline' as const },
  { key: 'directory', label: 'Directory', icon: 'people-outline' as const },
  { key: 'zones', label: 'Zones', icon: 'map-outline' as const },
  { key: 'attendance', label: 'Attendance', icon: 'calendar-outline' as const },
  { key: 'alerts', label: 'Alerts', icon: 'notifications-outline' as const },
  { key: 'more', label: 'More', icon: 'apps-outline' as const },
]
const SERVICES = ['Housekeeping', 'Electrical', 'Plumbing', 'HVAC', 'Civil', 'Pest Control', 'Security', 'Other']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

export default function AdminDashboard() {
  const { session } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [tabLoading, setTabLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [complaints, setComplaints] = useState<any[]>([])
  const [agencies, setAgencies] = useState<any[]>([])
  const [staff, setStaff] = useState<any[]>([])
  const [officials, setOfficials] = useState<any[]>([])
  const [zones, setZones] = useState<any[]>([])
  const [attendance, setAttendance] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [activity, setActivity] = useState<any[]>([])
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null)
  const [detail, setDetail] = useState<any>(null)
  const [showComplaintForm, setShowComplaintForm] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [dirSub, setDirSub] = useState<'agencies' | 'staff' | 'officials'>('agencies')
  const [dirSearch, setDirSearch] = useState('')
  const [agForm, setAgForm] = useState<any>(null)
  const [offForm, setOffForm] = useState<any>(null)
  const [zoneForm, setZoneForm] = useState<any>(null)
  const [staffForm, setStaffForm] = useState<any>(null)

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => setToast({ msg, type })

  const handleTabChange = (newTab: string) => {
    if (newTab === tab) return
    setTabLoading(true)
    setTab(newTab as Tab)
    setTimeout(() => setTabLoading(false), 300)
  }

  const load = useCallback(async () => {
    try {
      const [c, a, s, o, z, at, n, act] = await Promise.all([
        api.get('/api/complaints').catch(() => ({ complaints: [] })),
        api.get('/api/agencies').catch(() => ({ agencies: [] })),
        api.get('/api/staff').catch(() => ({ staff: [] })),
        api.get('/api/officials').catch(() => ({ officials: [] })),
        api.get('/api/zones').catch(() => ({ zones: [] })),
        api.get('/api/attendance?format=json').catch(() => ({ records: [] })),
        api.get('/api/notifications').catch(() => ({ notifications: [] })),
        api.get('/api/activity').catch(() => ({ logs: [] })),
      ])
      setComplaints(c.complaints || [])
      setAgencies(a.agencies || [])
      setStaff(s.staff || [])
      setOfficials(o.officials || [])
      setZones(z.zones || [])
      setAttendance(at.records || [])
      setNotifications(n.notifications || [])
      setActivity(act.logs || [])
    } catch {} finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const pending = complaints.filter((c) => c.status !== 'COMPLETED' && c.status !== 'RESOLVED')
  const completed = complaints.filter((c) => c.status === 'COMPLETED' || c.status === 'RESOLVED')

  const filteredComplaints = complaints.filter((c) => {
    const q = search.toLowerCase()
    const mq = !q || (c.title || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q) || (c.zone || '').toLowerCase().includes(q) || (c.agency_name || '').toLowerCase().includes(q)
    const ms = statusFilter === 'All' || (statusFilter === 'PENDING' ? c.status !== 'COMPLETED' && c.status !== 'RESOLVED' : c.status === statusFilter)
    return mq && ms
  })

  const slaInfo = (c: any) => {
    const iso = c.dueDateIso || c.due_date
    if (!iso) return null
    const diff = new Date(iso).getTime() - Date.now()
    const h = Math.floor(Math.abs(diff) / 3600000), m = Math.floor((Math.abs(diff) % 3600000) / 60000)
    return { breached: diff < 0, label: diff < 0 ? `BREACHED ${h}h ${m}m` : `${h}h ${m}m left` }
  }

  const photosOf = (c: any): string[] => {
    try { const p = typeof c.photos === 'string' ? JSON.parse(c.photos) : c.photos; if (Array.isArray(p) && p.length) return p } catch {}
    return c.photo_url ? [c.photo_url] : []
  }

  const updateComplaint = async (id: number, patch: any) => {
    try {
      await api.patch('/api/complaints', { id, ...patch, actor: session?.name || 'Admin', role: 'Admin' })
      showToast('Complaint updated'); setDetail(null); load()
    } catch (e: any) { showToast(e.message || 'Update failed', 'error') }
  }

  const deleteComplaint = (c: any) => {
    Alert.alert('Delete Complaint', `Delete ${c.public_id || '#' + c.id}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api.del('/api/complaints', { id: c.id }).catch(() => {}); showToast('Complaint deleted', 'info'); load() } },
    ])
  }

  const markAllRead = async () => {
    await api.patch('/api/notifications', { all: true }).catch(() => {})
    setNotifications((p) => p.map((n) => ({ ...n, read: true })))
  }
  const markRead = async (id: number) => {
    await api.patch('/api/notifications', { id, read: true }).catch(() => {})
    setNotifications((p) => p.map((n) => n.id === id ? { ...n, read: true } : n))
  }

  const logActivity = (action: string, details: string) => {
    api.post('/api/activity', { actor: session?.name || 'Admin', role: 'Admin', action, details }).catch(() => {})
  }

  const saveAgency = async (data: any) => {
    try {
      if (data.id) {
        await api.patch('/api/agencies', data)
        showToast('Agency updated')
      } else {
        await api.post('/api/agencies', data)
        showToast('Agency created')
      }
      // Provision staff (manager + supervisors + field staff)
      const staffItems = data.staff || []
      if (staffItems.length) {
        const sd = await api.get('/api/staff').catch(() => ({ staff: [] }))
        const existing = sd.staff || []
        let managerId: number | null = null, supervisorId: number | null = null
        for (const s of staffItems) {
          const reportingId = s.role === 'Manager' ? null : s.role === 'Supervisor' ? managerId : (supervisorId || managerId)
          const phone = (s.phone || '').replace(/\D/g, '')
          const dup = existing.find((x: any) => phone && String(x.phone || '').replace(/\D/g, '') === phone)
            || existing.find((x: any) => x.agency_id === data.id && x.name === s.name)
          try {
            if (dup) {
              await api.patch('/api/staff', { id: dup.id, name: s.name, role: s.role, designation: s.designation, phone: s.phone, ...(s.email ? { email: s.email } : {}), zones: data.zones || [], shift: dup.shift || 'No Shift', status: dup.status || 'Active', agencyId: data.id, reportingSupervisorId: reportingId })
              const sid = dup.id
              if (s.role === 'Manager') managerId = sid
              if (s.role === 'Supervisor' && !supervisorId) supervisorId = sid
              continue
            }
            const r = await api.post('/api/staff', { agencyId: data.id, name: s.name, role: s.role, designation: s.designation, phone: s.phone, email: s.email || '', zones: data.zones || [], shift: 'No Shift', status: 'Active', reportingSupervisorId: reportingId })
            const sid = r?.staff?.id || r?.id
            if (s.role === 'Manager' && sid) managerId = sid
            if (s.role === 'Supervisor' && sid && !supervisorId) supervisorId = sid
          } catch {}
        }
      }
      logActivity(data.id ? 'Agency Updated' : 'Agency Created', data.name)
      setAgForm(null); load()
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
  }

  const saveOfficial = async (data: any) => {
    try {
      if (data.id) await api.patch('/api/officials', data)
      else await api.post('/api/officials', data)
      showToast('Official saved'); setOffForm(null); load()
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
  }

  const saveZone = async (data: any) => {
    try {
      if (data.id) await api.patch('/api/zones', data)
      else await api.post('/api/zones', data)
      showToast('Zone saved'); setZoneForm(null); load()
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
  }

  const deleteZone = (z: any) => {
    Alert.alert('Delete Zone', `Delete "${z.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api.del('/api/zones', { id: z.id }).catch(() => {}); showToast('Zone deleted', 'info'); load() } },
    ])
  }

  const deleteAgency = (a: any) => {
    Alert.alert('Delete Agency', `Delete "${a.name}"? This also removes association for its staff records.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api.del('/api/agencies', { id: a.id }).catch(() => {}); showToast('Agency deleted', 'info'); load() } },
    ])
  }

  const deleteOfficial = (o: any) => {
    Alert.alert('Delete Official', `Delete "${o.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api.del('/api/officials', { id: o.id }).catch(() => {}); showToast('Official deleted', 'info'); load() } },
    ])
  }

  const deleteStaff = (s: any) => {
    Alert.alert('Delete Staff', `Delete "${s.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api.del('/api/staff', { id: s.id }).catch(() => {}); showToast('Staff deleted', 'info'); setStaffForm(null); load() } },
    ])
  }

  const saveStaff = async (data: any) => {
    try {
      if (data.id) {
        await api.patch('/api/staff', { id: data.id, ...data })
        showToast('Staff updated')
      } else {
        await api.post('/api/staff', data)
        showToast('Staff created')
      }
      setStaffForm(null); logActivity(data.id ? 'Staff Updated' : 'Staff Created', data.name); load()
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
  }

  const toggleStaffStatus = async (s: any) => {
    const status = s.status === 'Active' ? 'Inactive' : 'Active'
    await api.patch('/api/staff', { id: s.id, name: s.name, role: s.role, designation: s.designation, phone: s.phone, email: s.email, zones: s.zones || [], shift: s.shift || 'No Shift', status, agencyId: s.agency_id })
    showToast(`Staff ${status.toLowerCase()}`); load()
  }

  if (loading) {
    return <DashboardShell title="BM360" role="Admin" tabs={TABS} activeTab={tab} onTabChange={handleTabChange} loading={loading}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ModernLoader size={100} logoSize={50} /></View></DashboardShell>
  }

  const dirItems = dirSub === 'agencies' ? agencies : dirSub === 'staff' ? staff : officials
  const dirFiltered = dirItems.filter((x: any) => {
    const q = dirSearch.toLowerCase()
    return !q || (x.name || '').toLowerCase().includes(q) || (x.phone || '').includes(q) || (x.email || '').toLowerCase().includes(q) || (x.agency_name || x.contact_person || '').toLowerCase().includes(q)
  })

  return (
    <DashboardShell
      title="Admin Panel"
      subtitle={`BM360 Operations • ${session?.name || 'Administrator'}`}
      role="Admin"
      tabs={TABS} activeTab={tab} onTabChange={handleTabChange}
      loading={tabLoading}
    >
      {toast && <Toast message={toast.msg} type={toast.type} onHide={() => setToast(null)} />}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor={colors.primary} />}>

        {tab === 'overview' && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <View style={{ width: '48%' }}><StatCard label="Complaints" value={complaints.length} icon="chatbox-ellipses" color={colors.primary} /></View>
              <View style={{ width: '48%' }}><StatCard label="Pending" value={pending.length} icon="time" color={colors.warning} /></View>
              <View style={{ width: '48%' }}><StatCard label="Completed" value={completed.length} icon="checkmark-done" color={colors.success} /></View>
              <View style={{ width: '48%' }}><StatCard label="Agencies" value={agencies.length} icon="business" color={colors.info} /></View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 4 }}>
              <View style={{ width: '48%' }}><StatCard label="Staff" value={staff.length} icon="people" color={colors.tealDeep} /></View>
              <View style={{ width: '48%' }}><StatCard label="Officials" value={officials.length} icon="id-card" color={colors.accent} /></View>
              <View style={{ width: '48%' }}><StatCard label="Zones" value={zones.length} icon="map" color={colors.warning} /></View>
              <View style={{ width: '48%' }}><StatCard label="Today's Attendance" value={attendance.filter((r) => new Date(r.markedAt || r.marked_at || r.dateTime).toDateString() === new Date().toDateString()).length} icon="calendar" color={colors.success} /></View>
            </View>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            {activity.slice(0, 8).map((a) => (
              <Card key={a.id} style={{ paddingVertical: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={styles.itemTitle}>{a.action}</Text>
                  <Badge text={a.role} />
                </View>
                <Text style={styles.itemSub}>{a.details}</Text>
                <Text style={styles.itemDate}>{a.timestamp}</Text>
              </Card>
            ))}
            {!activity.length && <EmptyState title="No activity yet" />}
          </>
        )}

        {tab === 'complaints' && (
          <>
            <View style={styles.searchRow}>
              <View style={[styles.inputWrap, { flex: 1 }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={search} onChangeText={setSearch} placeholder="Search complaints..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
              </View>
              <Button title="New" icon="add" onPress={() => setShowComplaintForm(true)} style={{ width: 76, height: 42 }} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {['All', 'PENDING', 'IN_PROGRESS', 'COMPLETED', 'RESOLVED'].map((f) => (
                <TouchableOpacity key={f} onPress={() => setStatusFilter(f)} style={[styles.filterChip, statusFilter === f && styles.filterChipActive]}>
                  <Text style={[styles.filterText, statusFilter === f && { color: '#fff' }]}>{f === 'PENDING' ? 'Pending' : f === 'IN_PROGRESS' ? 'In Progress' : f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {filteredComplaints.map((c) => <ComplaintRow key={c.id} c={c} onPress={() => setDetail(c)} sla={slaInfo(c)} />)}
            {!filteredComplaints.length && <EmptyState icon="chatbox-ellipses-outline" title="No complaints found" />}
          </>
        )}

        {tab === 'directory' && (
          <>
            <View style={styles.segRow}>
              {(['agencies', 'staff', 'officials'] as const).map((s) => (
                <TouchableOpacity key={s} onPress={() => { setDirSub(s); setDirSearch('') }} style={[styles.segBtn, dirSub === s && styles.segBtnActive]}>
                  <Text style={[styles.segText, dirSub === s && { color: '#fff' }]}>{s === 'agencies' ? 'Agencies' : s === 'staff' ? 'Staff' : 'Officials'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.searchRow}>
              <View style={[styles.inputWrap, { flex: 1 }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={dirSearch} onChangeText={setDirSearch} placeholder="Search..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
              </View>
              <Button title="Add" icon="add" onPress={() => {
                if (dirSub === 'agencies') setAgForm({ name: '', contactPerson: '', phone: '', email: '', address: '', zones: [], services: ['Housekeeping'], status: 'Active', staff: [] })
                else if (dirSub === 'officials') setOffForm({ name: '', username: '', employeeId: '', designation: '', phone: '', email: '', password: '', zones: [], status: 'Active' })
                else setStaffForm({ name: '', role: 'Field Staff', designation: '', phone: '', email: '', agencyId: null, zones: [], shift: 'No Shift', status: 'Active' })
              }} style={{ width: 76, height: 42 }} />
            </View>

            {dirSub === 'agencies' && dirFiltered.map((a) => (
              <TouchableOpacity key={a.id} onPress={() => setAgForm({ ...a, staff: [] })}>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{a.name} <Text style={styles.itemSub}>• {a.id ? `AG-${String(a.id).padStart(3, '0')}` : ''}</Text></Text>
                      <Text style={styles.itemSub}>{a.contact_person} • {a.phone}</Text>
                      <Text style={styles.itemSub}>{(a.services || []).join(', ') || 'Housekeeping'}</Text>
                      <Text style={styles.itemSub}>{(a.zones || []).length ? `${a.zones.length} zones` : 'No zones'} • {a.employee_count ?? 0} staff</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Badge text={a.status === 'Active' ? 'Active' : 'Inactive'} />
                      <TouchableOpacity onPress={() => deleteAgency(a)}><Text style={{ fontSize: 11, fontWeight: '700', color: colors.danger }}>Delete</Text></TouchableOpacity>
                    </View>
                  </View>
                </Card>
              </TouchableOpacity>
            ))}

            {dirSub === 'staff' && dirFiltered.map((s) => (
              <TouchableOpacity key={s.id} onPress={() => setStaffForm({ id: s.id, name: s.name, role: s.role || 'Field Staff', designation: s.designation || '', phone: s.phone || '', email: s.email || '', username: s.username || '', agencyId: s.agency_id ?? null, zones: Array.isArray(s.zones) ? s.zones : [], shift: s.shift || 'No Shift', status: s.status || 'Active' })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{(s.name || '?')[0]}</Text></View>
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={styles.itemTitle}>{s.name}</Text>
                  <Text style={styles.itemSub}>{s.role} • {s.designation || '—'} • {s.phone || '—'}{s.email ? ` • ${s.email}` : ''}</Text>
                  <Text style={styles.itemSub}>{s.agency_name || '—'} • {(Array.isArray(s.zones) ? s.zones : []).slice(0, 2).join(', ') || 'All zones'}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge text={s.status === 'Active' ? 'Active' : 'Pending'} />
                  <TouchableOpacity onPress={() => toggleStaffStatus(s)}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: s.status === 'Active' ? colors.danger : colors.success }}>{s.status === 'Active' ? 'Deactivate' : 'Activate'}</Text>
                  </TouchableOpacity>
                </View>
              </Card>
              </TouchableOpacity>
            ))}

            {dirSub === 'officials' && dirFiltered.map((o) => (
              <TouchableOpacity key={o.id} onPress={() => setOffForm({ ...o })}>
                <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={styles.avatar}><Text style={styles.avatarText}>{(o.name || '?')[0]}</Text></View>
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text style={styles.itemTitle}>{o.name}</Text>
                    <Text style={styles.itemSub}>{o.designation || 'Official'} • {o.phone || o.email || '—'}</Text>
                    <Text style={styles.itemSub} numberOfLines={1}>{zonesOf(o).join(', ') || 'All Zones'}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Badge text={o.status === 'Active' ? 'Active' : 'Inactive'} />
                    <TouchableOpacity onPress={() => deleteOfficial(o)}><Text style={{ fontSize: 11, fontWeight: '700', color: colors.danger }}>Delete</Text></TouchableOpacity>
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
            {!dirFiltered.length && <EmptyState title="Nothing found" />}
          </>
        )}

        {tab === 'zones' && (
          <>
            <Button title="Add Zone" icon="add" variant="outline" onPress={() => setZoneForm({ name: '', area: '', manager: '', status: 'Active', accessMobiles: '' })} style={{ marginBottom: spacing.md }} />
            {zones.map((z) => (
              <Card key={z.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={styles.zoneIcon}><Ionicons name="location" size={18} color={colors.primary} /></View>
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={styles.itemTitle}>{z.name}</Text>
                  <Text style={styles.itemSub}>{z.area || '—'} • {z.manager || '—'}</Text>
                  {!!z.access_mobiles && <Text style={styles.itemSub}>Restricted: {z.access_mobiles}</Text>}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge text={z.status === 'Active' ? 'Active' : 'Inactive'} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity onPress={() => setZoneForm({ ...z, accessMobiles: z.access_mobiles || '' })}><Text style={styles.editLink}>Edit</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteZone(z)}><Text style={[styles.editLink, { color: colors.danger }]}>Delete</Text></TouchableOpacity>
                  </View>
                </View>
              </Card>
            ))}
            {!zones.length && <EmptyState icon="map-outline" title="No zones" />}
          </>
        )}

        {tab === 'attendance' && (
          <AdminAttendance attendance={attendance} zones={zones} staff={staff} onChanged={load} showToast={showToast} />
        )}

        {tab === 'alerts' && (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
              <Text style={styles.sectionTitle}>Notifications</Text>
              <Button title="Mark all read" variant="ghost" onPress={markAllRead} />
            </View>
            {notifications.map((n) => (
              <TouchableOpacity key={n.id} onPress={() => markRead(n.id)}>
                <Card style={{ borderLeftWidth: 3, borderLeftColor: n.read ? colors.border : colors.primary }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={[styles.itemTitle, { flex: 1 }]}>{n.title}</Text>
                    {!n.read && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.itemSub}>{n.message}</Text>
                  <Text style={styles.itemDate}>{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</Text>
                </Card>
              </TouchableOpacity>
            ))}
            {!notifications.length && <EmptyState icon="notifications-outline" title="No notifications" />}
          </>
        )}
      </ScrollView>

      {tab === 'more' && (
        <AdminMore
          complaints={complaints} zones={zones} agencies={agencies}
          officials={officials} attendance={attendance}
          onChanged={load} showToast={showToast}
        />
      )}

      {/* Complaint detail with admin actions */}
      <AdminComplaintModal complaint={detail} visible={!!detail} onClose={() => setDetail(null)} agencies={agencies} officials={officials} onUpdate={updateComplaint} onDelete={deleteComplaint} showToast={showToast} />
      <NewComplaintModal visible={showComplaintForm} onClose={() => setShowComplaintForm(false)} agencies={agencies} officials={officials} zones={zones} onCreated={() => { setShowComplaintForm(false); showToast('Complaint registered'); load() }} showToast={showToast} />
      <AgencyFormModal data={agForm} zones={zones} visible={!!agForm} onClose={() => setAgForm(null)} onSave={saveAgency} />
      <OfficialFormModal data={offForm} zones={zones} visible={!!offForm} onClose={() => setOffForm(null)} onSave={saveOfficial} />
      <ZoneFormModal data={zoneForm} visible={!!zoneForm} onClose={() => setZoneForm(null)} onSave={saveZone} />
      <StaffFormModal data={staffForm} zones={zones} agencies={agencies} visible={!!staffForm} onClose={() => setStaffForm(null)} onSave={saveStaff} onDelete={deleteStaff} />
    </DashboardShell>
  )
}

function zonesOf(o: any): string[] {
  return Array.isArray(o.zones) ? o.zones : String(o.zones || '').split(',').map((z: string) => z.trim()).filter(Boolean)
}

function photosOf(c: any): string[] {
  try { const p = typeof c.photos === 'string' ? JSON.parse(c.photos) : c.photos; if (Array.isArray(p) && p.length) return p } catch {}
  return c.photo_url ? [c.photo_url] : []
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return <View style={{ marginBottom: spacing.sm }}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text></View>
}

function ComplaintRow({ c, onPress, sla }: { c: any; onPress: () => void; sla?: { breached: boolean; label: string } | null }) {
  const done = c.status === 'COMPLETED' || c.status === 'RESOLVED'
  const thumb = photosOf(c)[0]
  const thumbUri = thumb ? photoUrl(thumb) : null
  return (
    <TouchableOpacity onPress={onPress}>
      <Card style={{ borderLeftWidth: 3, borderLeftColor: done ? colors.success : colors.warning }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          {thumbUri ? <Image source={{ uri: thumbUri }} style={styles.rowThumb} resizeMode="cover" /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle} numberOfLines={1}>{c.public_id ? `${c.public_id} — ` : ''}{c.title || c.description?.slice(0, 60) || 'Complaint'}</Text>
            <Text style={styles.itemSub}>{c.zone}{c.sub_area ? ` • ${c.sub_area}` : ''} • {c.service || 'General'} • {c.agency_name || 'Unassigned'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <Badge text={c.priority || 'MEDIUM'} />
              <Badge text={done ? 'Completed' : c.status === 'IN_PROGRESS' ? 'In Progress' : 'Pending'} />
              {sla && <Badge text={sla.label} color={sla.breached ? colors.danger : colors.warning} />}
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
      </Card>
    </TouchableOpacity>
  )
}

function AdminComplaintModal({ complaint, visible, onClose, agencies, officials, onUpdate, onDelete, showToast }: any) {
  const [status, setStatus] = useState('PENDING')
  const [agencyId, setAgencyId] = useState<number | null>(null)
  const [priority, setPriority] = useState('MEDIUM')
  const [officialId, setOfficialId] = useState<number | null>(null)
  const [picker, setPicker] = useState<'agency' | 'official' | null>(null)
  const [photos, setPhotos] = useState<any[]>([])
  const [editMode, setEditMode] = useState(false)
  const [eTitle, setETitle] = useState(''); const [eDesc, setEDesc] = useState('')
  const [eZone, setEZone] = useState(''); const [eSubArea, setESubArea] = useState('')
  const [eService, setEService] = useState('')

  useEffect(() => {
    if (complaint) {
      setStatus(complaint.status || 'PENDING')
      setAgencyId(complaint.agency_id ?? null)
      setPriority(complaint.priority || 'MEDIUM')
      setOfficialId(complaint.assigned_official_id ?? complaint.assignedOfficialId ?? null)
      setPhotos([])
      setEditMode(false)
      setETitle(complaint.title || '')
      setEDesc(complaint.description || '')
      setEZone(complaint.zone || '')
      setESubArea(complaint.sub_area || '')
      setEService(complaint.service || '')
    }
  }, [complaint?.id])

  if (!visible || !complaint) return null
  const allPhotos = [...photosOf(complaint), ...photos.map((p) => p.uri)]

  const pickPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7 })
    if (!res.canceled) {
      const ok = res.assets.filter((a: any) => !a.fileSize || a.fileSize <= 5 * 1024 * 1024).slice(0, 5 - photosOf(complaint).length - photos.length)
      setPhotos([...photos, ...ok.map((a: any) => ({ uri: a.uri, name: a.fileName || 'p.jpg', type: a.mimeType || 'image/jpeg' }))])
    }
  }

  const uploadPhotos = async () => {
    if (!photos.length) return true
    try {
      const fd = new FormData()
      fd.append('id', String(complaint.id))
      photos.forEach((p) => fd.append('addPhotos', p as any))
      await api.patch('/api/complaints', fd)
      return true
    } catch (e: any) { showToast(e.message || 'Photo upload failed', 'error'); return false }
  }

  const save = async () => {
    if (!(await uploadPhotos())) return
    if (editMode) {
      try {
        await api.patch('/api/complaints', {
          id: complaint.id, edit: true,
          title: eTitle, description: eDesc, zone: eZone, subArea: eSubArea, service: eService,
          complaintType: complaint.complaint_type || complaint.complaintType || 'General',
          status: complaint.status || 'PENDING',
          dueDate: complaint.dueDateIso || complaint.due_date || '',
          slaMinutes: complaint.sla_minutes ?? 60,
          agencyId: complaint.agency_id ?? null,
          agencyName: complaint.agency_name || '',
          actor: 'Admin', role: 'Admin',
        })
      } catch (e: any) { showToast(e.message || 'Failed to update complaint', 'error'); return }
    }
    const ag = agencies.find((a: any) => a.id === agencyId)
    onUpdate(complaint.id, {
      status, priority, agencyId, agencyName: ag?.name || '',
      assignedOfficialId: officialId,
    })
  }

  return (
    <AppModal visible={visible} onClose={onClose} title={complaint.public_id || `#${complaint.id}`}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
        <Badge text={complaint.status} /><Badge text={complaint.priority || 'MEDIUM'} /><Badge text={complaint.service || 'General'} />
      </View>
      {editMode ? (
        <>
          <Input label="Title" value={eTitle} onChangeText={setETitle} placeholder="Complaint title" />
          <Input label="Description" value={eDesc} onChangeText={setEDesc} placeholder="Describe the issue..." multiline />
          <Input label="Zone" value={eZone} onChangeText={setEZone} placeholder="Zone" />
          <Input label="Sub-area" value={eSubArea} onChangeText={setESubArea} placeholder="Sub-area" />
          <Input label="Service" value={eService} onChangeText={setEService} placeholder="e.g. Housekeeping" />
        </>
      ) : (
        <>
          <DetailRow label="Title" value={complaint.title} />
          <DetailRow label="Description" value={complaint.description} />
          <DetailRow label="Zone" value={complaint.zone} />
          <DetailRow label="Sub-area" value={complaint.sub_area} />
          <DetailRow label="Agency" value={complaint.agency_name} />
          <DetailRow label="Reported By" value={complaint.reporter_name || complaint.reported_by} />
          <DetailRow label="Due Date" value={complaint.dueDate} />
          <Button title="Edit Details" icon="create-outline" variant="outline" onPress={() => setEditMode(true)} style={{ marginBottom: spacing.md }} />
        </>
      )}

      <Text style={styles.label}>Status</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }}>
        {['PENDING', 'IN_PROGRESS', 'COMPLETED', 'RESOLVED'].map((s) => (
          <TouchableOpacity key={s} onPress={() => setStatus(s)} style={[styles.chip, status === s && styles.chipActive]}>
            <Text style={[styles.chipText, status === s && { color: '#fff' }]}>{s === 'IN_PROGRESS' ? 'In Progress' : s.charAt(0) + s.slice(1).toLowerCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Priority</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
        {PRIORITIES.map((p) => (
          <TouchableOpacity key={p} onPress={() => setPriority(p)} style={[styles.chip, priority === p && { backgroundColor: p === 'CRITICAL' || p === 'HIGH' ? colors.danger : p === 'MEDIUM' ? colors.warning : colors.info }]}>
            <Text style={[styles.chipText, priority === p && { color: '#fff' }]}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Agency</Text>
      <TouchableOpacity onPress={() => setPicker('agency')} style={styles.selectBox}>
        <Text style={{ color: agencyId ? colors.text : colors.textMuted, fontSize: 14 }}>{agencies.find((a: any) => a.id === agencyId)?.name || 'Unassigned'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Text style={[styles.label, { marginTop: spacing.md }]}>Assigned Official</Text>
      <TouchableOpacity onPress={() => setPicker('official')} style={styles.selectBox}>
        <Text style={{ color: officialId ? colors.text : colors.textMuted, fontSize: 14 }}>{officials.find((o: any) => o.id === officialId)?.name || 'None'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Button title={'Evidence Photos ' + String(photosOf(complaint).length + photos.length)} icon="camera" variant="outline" onPress={pickPhotos} style={{ marginTop: spacing.md, marginBottom: spacing.sm }} />
      <PhotoGallery photos={photosOf(complaint)} photoUrl={(f: string) => photoUrl(f) || f} />
      {photos.map((p, i) => <Image key={'n' + i} source={{ uri: p.uri }} style={styles.photo} resizeMode="cover" />)}

      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
        <Button title="Delete" variant="danger" onPress={() => onDelete(complaint)} style={{ flex: 1 }} />
        <Button title="Save Changes" icon="save" onPress={save} style={{ flex: 2 }} />
      </View>

      <AppModal visible={!!picker} onClose={() => setPicker(null)} title={picker === 'agency' ? 'Select Agency' : 'Select Official'}>
        <ScrollView style={{ maxHeight: 400 }}>
          {(picker === 'agency' ? [{ id: null, name: 'Unassigned' }, ...agencies] : [{ id: null, name: 'None' }, ...officials]).map((x: any) => (
            <TouchableOpacity key={x.id || 'none'} onPress={() => {
              if (picker === 'agency') setAgencyId(x.id); else setOfficialId(x.id)
              setPicker(null)
            }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{x.name}</Text>
              {(picker === 'agency' ? agencyId === x.id : officialId === x.id) && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
    </AppModal>
  )
}

function NewComplaintModal({ visible, onClose, agencies, officials, zones, onCreated, showToast }: any) {
  const serviceOptions = useServiceOptions(SERVICES)
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState('')
  const [zone, setZone] = useState(''); const [service, setService] = useState('Housekeeping')
  const [priority, setPriority] = useState('MEDIUM'); const [agencyId, setAgencyId] = useState<number | null>(null)
  const [officialId, setOfficialId] = useState<number | null>(null)
  const [photos, setPhotos] = useState<any[]>([])
  const [saving, setSaving] = useState(false)
  const [picker, setPicker] = useState<'zone' | 'agency' | 'official' | null>(null)
  useEffect(() => { if (visible) { setTitle(''); setDesc(''); setZone(''); setService('Housekeeping'); setPriority('MEDIUM'); setAgencyId(null); setOfficialId(null); setPhotos([]) } }, [visible])

  const pickPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7 })
    if (!res.canceled) {
      const ok = res.assets.filter((a: any) => !a.fileSize || a.fileSize <= 5 * 1024 * 1024).slice(0, 5 - photos.length)
      setPhotos([...photos, ...ok.map((a: any) => ({ uri: a.uri, name: a.fileName || 'p.jpg', type: a.mimeType || 'image/jpeg' }))])
    }
  }

  const submit = async () => {
    if (!desc.trim()) { showToast('Complaint details are required', 'error'); return }
    if (!zone) { showToast('Please select a zone', 'error'); return }
    if (!agencyId) { showToast('Please assign an agency', 'error'); return }
    setSaving(true)
    try {
      const ag = agencies.find((a: any) => a.id === agencyId)
      const photoData = (await Promise.all(photos.map((p) => uriToDataUrl(p.uri).catch(() => null)))).filter(Boolean)
      await api.post('/api/complaints', {
        title: title.trim() || desc.trim().slice(0, 60),
        description: desc.trim(),
        zone, service, priority,
        source: 'admin', reportedBy: 'Admin', name: 'System Admin',
        agencyId, agencyName: ag?.name || '',
        assignedOfficialId: officialId || undefined,
        photos: photoData,
      })
      onCreated()
    } catch (e: any) { showToast(e.message || 'Failed', 'error') }
    setSaving(false)
  }

  if (!visible) return null
  const selLabel = picker === 'zone' ? (zone || 'Select zone') : picker === 'agency' ? (agencies.find((a: any) => a.id === agencyId)?.name || 'Select agency') : (officials.find((o: any) => o.id === officialId)?.name || 'Select official (optional)')
  return (
    <AppModal visible={visible} onClose={onClose} title="New Complaint">
      <Input label="Title (optional)" value={title} onChangeText={setTitle} placeholder="Short summary" />
      <Input label="Complaint Details *" value={desc} onChangeText={setDesc} placeholder="Describe the issue..." multiline />
      <PickerField label="Zone *" value={zone || 'Select zone'} onPress={() => setPicker('zone')} />
      <PickerField label="Agency *" value={agencies.find((a: any) => a.id === agencyId)?.name || 'Select agency'} onPress={() => setPicker('agency')} />
      <PickerField label="Assigned Official (optional)" value={officials.find((o: any) => o.id === officialId)?.name || 'None'} onPress={() => setPicker('official')} />
      <Text style={styles.label}>Service</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }}>
        {serviceOptions.map((s) => <TouchableOpacity key={s} onPress={() => setService(s)} style={[styles.chip, service === s && styles.chipActive]}><Text style={[styles.chipText, service === s && { color: '#fff' }]}>{s}</Text></TouchableOpacity>)}
      </View>
      <Text style={styles.label}>Priority</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
        {PRIORITIES.map((p) => <TouchableOpacity key={p} onPress={() => setPriority(p)} style={[styles.chip, priority === p && { backgroundColor: p === 'CRITICAL' || p === 'HIGH' ? colors.danger : p === 'MEDIUM' ? colors.warning : colors.info }]}><Text style={[styles.chipText, priority === p && { color: '#fff' }]}>{p}</Text></TouchableOpacity>)}
      </View>
      <Button title={'Add Photos ' + String(photos.length)} icon="camera" variant="outline" onPress={pickPhotos} style={{ marginBottom: spacing.md }} />
      {photos.map((p, i) => <Image key={i} source={{ uri: p.uri }} style={styles.photo} resizeMode="cover" />)}
      <Button title="Submit Complaint" icon="send" loading={saving} onPress={submit} />

      <AppModal visible={!!picker} onClose={() => setPicker(null)} title={picker === 'zone' ? 'Select Zone' : picker === 'agency' ? 'Select Agency' : 'Select Official'}>
        <ScrollView style={{ maxHeight: 400 }}>
          {picker === 'zone' && (
            <TouchableOpacity onPress={() => { setZone('All Zones'); setPicker(null) }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>All Area</Text>
              {zone === 'All Zones' && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          )}
          {(picker === 'zone' ? zones.filter((z: any) => z.status !== 'Inactive') : picker === 'agency' ? agencies : officials).map((x: any) => (
            <TouchableOpacity key={x.id || x.name} onPress={() => {
              if (picker === 'zone') setZone(x.name); else if (picker === 'agency') setAgencyId(x.id); else setOfficialId(x.id)
              setPicker(null)
            }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{x.name}</Text>
              {(picker === 'zone' ? zone === x.name : picker === 'agency' ? agencyId === x.id : officialId === x.id) && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
    </AppModal>
  )
}

function PickerField({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity onPress={onPress} style={styles.selectBox}>
        <Text style={{ color: value.startsWith('Select') || value === 'None' ? colors.textMuted : colors.text, fontSize: 14 }}>{value}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  )
}

function AgencyFormModal({ data, zones, visible, onClose, onSave }: any) {
  const serviceOptions = useServiceOptions(SERVICES)
  const [f, setF] = useState<any>({})
  const [managerName, setManagerName] = useState('')
  const [managerPhone, setManagerPhone] = useState('')
  const [managerEmail, setManagerEmail] = useState('')
  const [sup1, setSup1] = useState({ name: '', phone: '', email: '' })
  const [fs1, setFs1] = useState({ name: '', phone: '', email: '' })
  const [zonePicker, setZonePicker] = useState(false)
  const [svcPicker, setSvcPicker] = useState(false)

  useEffect(() => {
    if (data) {
      setF({ ...data })
      setManagerName(''); setManagerPhone(''); setManagerEmail('')
      setSup1({ name: '', phone: '', email: '' }); setFs1({ name: '', phone: '', email: '' })
    }
  }, [data])

  if (!visible || !data) return null
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }))
  const toggleZone = (zn: string) => set('zones', (f.zones || []).includes(zn) ? f.zones.filter((z: string) => z !== zn) : [...(f.zones || []), zn])
  const toggleSvc = (s: string) => set('services', (f.services || []).includes(s) ? f.services.filter((x: string) => x !== s) : [...(f.services || []), s])

  const save = () => {
    if (!f.name?.trim()) return
    const staff = []
    const mgrPh = managerPhone.trim() || f.phone?.trim() || ''
    const mgrNm = managerName.trim() || f.contactPerson?.trim() || 'Agency Manager'
    if (mgrNm || mgrPh) staff.push({ name: mgrNm, role: 'Manager', designation: 'Agency Manager', phone: mgrPh, email: managerEmail.trim() })
    if (sup1.name.trim()) staff.push({ name: sup1.name.trim(), role: 'Supervisor', designation: 'Housekeeping Supervisor', phone: sup1.phone.trim(), email: sup1.email.trim() })
    if (fs1.name.trim()) staff.push({ name: fs1.name.trim(), role: 'Field Staff', designation: 'Housekeeping Field Staff', phone: fs1.phone.trim(), email: fs1.email.trim() })
    onSave({ ...f, staff })
  }

  return (
    <AppModal visible={visible} onClose={onClose} title={data.id ? 'Edit Agency' : 'Add New Agency'}>
      <Input label="Agency Name *" value={f.name || ''} onChangeText={(v) => set('name', v)} />
      <Input label="Contact Person" value={f.contactPerson || ''} onChangeText={(v) => set('contactPerson', v)} />
      <Input label="Phone" value={f.phone || ''} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" maxLength={10} />
      <Input label="Email" value={f.email || ''} onChangeText={(v) => set('email', v)} keyboardType="email-address" />
      <Input label="Address" value={f.address || ''} onChangeText={(v) => set('address', v)} />

      <Text style={styles.label}>Operational Zones ({(f.zones || []).length} selected)</Text>
      <TouchableOpacity onPress={() => setZonePicker(true)} style={styles.selectBox}>
        <Text style={{ color: colors.text, fontSize: 13 }}>{(f.zones || []).length ? `${f.zones.length} zones selected` : 'Tap to select zones'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Text style={styles.label}>Services</Text>
      <TouchableOpacity onPress={() => setSvcPicker(true)} style={styles.selectBox}>
        <Text style={{ color: colors.text, fontSize: 13 }}>{(f.services || []).length ? f.services.join(', ') : 'Tap to select services'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Text style={[styles.label, { marginTop: spacing.md }]}>Agency Team (login via mobile OTP)</Text>
      <Input label="Manager Name" value={managerName} onChangeText={setManagerName} placeholder="Agency manager" />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}><Input label="Manager Mobile" value={managerPhone} onChangeText={setManagerPhone} placeholder="10-digit mobile" keyboardType="phone-pad" maxLength={10} /></View>
        <View style={{ flex: 1 }}><Input label="Manager Email (optional)" value={managerEmail} onChangeText={setManagerEmail} placeholder="name@email.com" keyboardType="email-address" /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}><Input label="Supervisor" value={sup1.name} onChangeText={(v) => setSup1({ ...sup1, name: v })} placeholder="Name" /></View>
        <View style={{ flex: 1 }}><Input label="Mobile" value={sup1.phone} onChangeText={(v) => setSup1({ ...sup1, phone: v })} placeholder="10-digit" keyboardType="phone-pad" maxLength={10} /></View>
      </View>
      <Input label="Supervisor Email (optional)" value={sup1.email} onChangeText={(v) => setSup1({ ...sup1, email: v })} placeholder="supervisor@email.com" keyboardType="email-address" />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}><Input label="Field Staff" value={fs1.name} onChangeText={(v) => setFs1({ ...fs1, name: v })} placeholder="Name" /></View>
        <View style={{ flex: 1 }}><Input label="Mobile" value={fs1.phone} onChangeText={(v) => setFs1({ ...fs1, phone: v })} placeholder="10-digit" keyboardType="phone-pad" maxLength={10} /></View>
      </View>
      <Input label="Field Staff Email (optional)" value={fs1.email} onChangeText={(v) => setFs1({ ...fs1, email: v })} placeholder="staff@email.com" keyboardType="email-address" />

      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
        <Button title={data.id ? 'Update' : 'Create Agency'} icon="save" onPress={save} style={{ flex: 1 }} />
        {data.id && <Button title="Delete" variant="danger" onPress={() => { /* handled by caller list */ }} style={{ width: 90 }} />}
      </View>

      <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zones">
        <ScrollView style={{ maxHeight: 420 }}>
          <TouchableOpacity onPress={() => set('zones', (f.zones || []).includes('All Zones') ? [] : ['All Zones'])} style={styles.zoneRow}>
            <Text style={[styles.itemTitle, { fontWeight: '800', color: colors.primary }]}>All Area</Text>
            {(f.zones || []).includes('All Zones') && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
          </TouchableOpacity>
          {zones.filter((z: any) => z.status !== 'Inactive').map((z: any) => (
            <TouchableOpacity key={z.id} onPress={() => toggleZone(z.name)} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{z.name}</Text>
              {(f.zones || []).includes(z.name) && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
      <AppModal visible={svcPicker} onClose={() => setSvcPicker(false)} title="Select Services">
        <ScrollView style={{ maxHeight: 300 }}>
          {serviceOptions.map((s) => (
            <TouchableOpacity key={s} onPress={() => toggleSvc(s)} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{s}</Text>
              {(f.services || []).includes(s) && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
    </AppModal>
  )
}

function OfficialFormModal({ data, zones, visible, onClose, onSave }: any) {
  const [f, setF] = useState<any>({})
  const [zonePicker, setZonePicker] = useState(false)
  useEffect(() => { if (data) setF({ ...data }) }, [data])
  if (!visible || !data) return null
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }))
  const zList = zonesOf(data)
  const toggleZone = (zn: string) => {
    const cur = Array.isArray(f.zones) ? f.zones : zList
    set('zones', cur.includes(zn) ? cur.filter((z: string) => z !== zn) : [...cur, zn])
  }
  return (
    <AppModal visible={visible} onClose={onClose} title={data.id ? 'Edit Official' : 'Add Official'}>
      <Input label="Name *" value={f.name || ''} onChangeText={(v) => set('name', v)} />
      <Input label="Username" value={f.username || ''} onChangeText={(v) => set('username', v)} />
      <Input label="Employee ID" value={f.employeeId || f.employee_id || ''} onChangeText={(v) => set('employeeId', v)} />
      <Input label="Designation" value={f.designation || ''} onChangeText={(v) => set('designation', v)} placeholder="e.g. Manager, Supervisor" />
      <Input label="Phone" value={f.phone || ''} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" />
      <Input label="Email" value={f.email || ''} onChangeText={(v) => set('email', v)} keyboardType="email-address" />
      <Input label={data.id ? 'New Password (leave blank to keep)' : 'Password *'} value={f.password || ''} onChangeText={(v) => set('password', v)} secure placeholder="••••••••" />
      <Text style={styles.label}>Tagged Zones ({zList.length} selected)</Text>
      <TouchableOpacity onPress={() => setZonePicker(true)} style={styles.selectBox}>
        <Text style={{ color: colors.text, fontSize: 13 }}>{zList.length ? zList.join(', ') : 'Tap to select zones'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
        <Button title="Active" variant={f.status !== 'Inactive' ? 'primary' : 'outline'} onPress={() => set('status', 'Active')} style={{ flex: 1 }} />
        <Button title="Inactive" variant={f.status === 'Inactive' ? 'danger' : 'outline'} onPress={() => set('status', 'Inactive')} style={{ flex: 1 }} />
      </View>
      <Button title="Save Official" icon="save" onPress={() => onSave({ ...f, zones: Array.isArray(f.zones) ? f.zones : zList })} style={{ marginTop: spacing.md }} />
      <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zones">
        <ScrollView style={{ maxHeight: 420 }}>
          {zones.filter((z: any) => z.status !== 'Inactive').map((z: any) => (
            <TouchableOpacity key={z.id} onPress={() => toggleZone(z.name)} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{z.name}</Text>
              {zList.includes(z.name) && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
    </AppModal>
  )
}

function ZoneFormModal({ data, visible, onClose, onSave }: any) {
  const [f, setF] = useState<any>({})
  useEffect(() => { if (data) setF({ ...data, accessMobiles: data.access_mobiles || data.accessMobiles || '' }) }, [data])
  if (!visible || !data) return null
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }))
  return (
    <AppModal visible={visible} onClose={onClose} title={data.id ? 'Edit Zone' : 'Add Zone'}>
      <Input label="Zone Name *" value={f.name || ''} onChangeText={(v) => set('name', v)} />
      <Input label="Area" value={f.area || ''} onChangeText={(v) => set('area', v)} />
      <Input label="Manager" value={f.manager || ''} onChangeText={(v) => set('manager', v)} />
      <Input label="Restricted Mobiles (comma-separated, for All-Campus zone)" value={f.accessMobiles || ''} onChangeText={(v) => set('accessMobiles', v)} keyboardType="phone-pad" />
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
        <Button title="Active" variant={f.status !== 'Inactive' ? 'primary' : 'outline'} onPress={() => set('status', 'Active')} style={{ flex: 1 }} />
        <Button title="Inactive" variant={f.status === 'Inactive' ? 'danger' : 'outline'} onPress={() => set('status', 'Inactive')} style={{ flex: 1 }} />
      </View>
      <Button title="Save Zone" icon="save" onPress={() => onSave({ ...f, access_mobiles: f.accessMobiles })} style={{ marginTop: spacing.md }} />
    </AppModal>
  )
}

/* ---------------- Admin Attendance (CRUD + export) ---------------- */

function AdminAttendance({ attendance, zones, staff, onChanged, showToast }: any) {
  const [search, setSearch] = useState('')
  const [editRecord, setEditRecord] = useState<any>(null)
  const [e, setE] = useState<any>({})
  const [saving, setSaving] = useState(false)

  const attTime = (r: any) => {
    const t = r.markedAt || r.marked_at || r.dateTime
    const d = t ? new Date(t) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleString('en-IN') : String(t || '')
  }
  const photoFileName = (r: any) => String(r.photoFile || r.photo_url || r.photo || '').split('/').filter(Boolean).pop() || ''

  const filtered = (attendance || []).filter((r: any) => {
    const q = search.toLowerCase()
    return !q || [r.staffName, r.staff_name, r.zone, r.agency, r.remarks].some((v) => String(v || '').toLowerCase().includes(q))
  })

  const exportAtt = async (kind: 'pdf' | 'csv') => {
    const rows = [...filtered]
    if (!rows.length) { showToast('No records to export', 'error'); return }
    const escCsv = (v: any) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
    const stamp = new Date().toISOString().slice(0, 10)
    try {
      if (kind === 'csv') {
        const header = ['Staff ID', 'Staff Name', 'Zone', 'Date & Time', 'GPS', 'Mobile', 'Agency', 'Accuracy', 'Remarks']
        const csv = [header.join(','), ...rows.map((r: any) => [r.staffId ?? r.staff_id ?? '', r.staffName || r.staff_name || '', r.zone || '', attTime(r), r.gps || '', r.mobile || '', r.agency || '', r.accuracy || '', r.remarks || ''].map(escCsv).join(','))].join('\n')
        const uri = `${FileSystem.cacheDirectory}attendance-${stamp}.csv`
        await FileSystem.writeAsStringAsync(uri, csv)
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: 'Export Attendance', UTI: 'public.comma-separated-values-text' })
      } else {
        const escHtml = (s: any) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
        const body = rows.map((r: any) => `<tr><td>${escHtml(r.staffId ?? r.staff_id ?? '')}</td><td>${escHtml(r.staffName || r.staff_name || '')}</td><td>${escHtml(r.zone || '')}</td><td>${escHtml(attTime(r))}</td><td>${escHtml(r.gps || '')}</td><td>${escHtml(r.mobile || '')}</td><td>${escHtml(r.agency || '')}</td><td>${escHtml(r.accuracy || '')}</td><td>${escHtml(r.remarks || '')}</td></tr>`).join('')
        const html = `<!doctype html><html><head><meta charset="utf-8"/><style>body{font-family:Arial;padding:24px}h1{font-size:18px}table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #d1d5db;padding:5px 6px;text-align:left}th{background:#0b3c4a;color:#fff}tr:nth-child(even){background:#f8fafc}</style></head><body><h1>BM360 — Attendance Report</h1><p>Generated ${new Date().toLocaleString('en-IN')} · ${rows.length} record(s)</p><table><thead><tr><th>ID</th><th>Staff</th><th>Zone</th><th>Date &amp; Time</th><th>GPS</th><th>Mobile</th><th>Agency</th><th>Accuracy</th><th>Remarks</th></tr></thead><tbody>${body}</tbody></table></body></html>`
        const { uri } = await Print.printToFileAsync({ html })
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export Attendance', UTI: 'com.adobe.pdf' })
      }
    } catch (err: any) { showToast(err?.message || 'Export failed', 'error') }
  }

  const saveEdit = async () => {
    if (!editRecord?.id) return
    setSaving(true)
    try {
      await api.patch('/api/attendance', { id: editRecord.id, staffName: e.staffName ?? editRecord.staffName ?? editRecord.staff_name, zone: e.zone ?? '', dateTime: e.dateTime, gps: e.gps ?? '', mobile: e.mobile ?? '', agency: e.agency ?? '', accuracy: e.accuracy ?? '', remarks: e.remarks ?? '' })
      showToast('Attendance updated'); setEditRecord(null); onChanged?.()
    } catch (err: any) { showToast(err.message || 'Update failed', 'error') }
    setSaving(false)
  }

  const remove = (r: any) => {
    Alert.alert('Delete Record', `Delete attendance for ${r.staffName || r.staff_name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        await api.del('/api/attendance', { id: r.id }).catch(() => {})
        showToast('Record deleted', 'info'); onChanged?.()
      } },
    ])
  }

  return (
    <>
      <View style={styles.searchRow}>
        <View style={[styles.inputWrap, { flex: 1 }]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search attendance..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        <Button title="PDF" variant="outline" icon="document-text-outline" onPress={() => exportAtt('pdf')} style={{ flex: 1 }} />
        <Button title="Excel" variant="outline" icon="grid-outline" onPress={() => exportAtt('csv')} style={{ flex: 1 }} />
      </View>
      <Text style={styles.sectionTitle}>Attendance Records ({filtered.length})</Text>
      {filtered.slice(0, 200).map((r: any, i: number) => {
        const pf = photoFileName(r)
        return (
          <Card key={r.id || i} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {pf ? (
              <Image source={{ uri: photoUrl(pf) || undefined }} style={{ width: 40, height: 40, borderRadius: 20 }} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.successBg }]}><Ionicons name="checkmark" size={16} color={colors.success} /></View>
            )}
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.itemTitle}>{r.staffName || r.staff_name}</Text>
              <Text style={styles.itemSub}>{[r.zone, r.agency, attTime(r)].filter(Boolean).join(' • ')}</Text>
              {(r.gps || r.accuracy || r.remarks) ? <Text style={styles.itemSub} numberOfLines={1}>{[r.gps, r.accuracy && `±${r.accuracy}`, r.remarks && r.remarks !== 'Daily attendance check-in' ? r.remarks : ''].filter(Boolean).join(' • ')}</Text> : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => { setEditRecord(r); setE({ staffName: r.staffName || r.staff_name || '', zone: r.zone || '', dateTime: r.markedAt || r.marked_at || r.dateTime || '', gps: r.gps || '', mobile: r.mobile || '', agency: r.agency || '', accuracy: r.accuracy || '', remarks: r.remarks || '' }) }}><Text style={styles.editLink}>Edit</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(r)}><Text style={[styles.editLink, { color: colors.danger }]}>Delete</Text></TouchableOpacity>
              </View>
              {pf ? <Ionicons name="image" size={16} color={colors.primary} /> : null}
            </View>
          </Card>
        )
      })}
      {!filtered.length && <EmptyState icon="calendar-outline" title="No attendance records" />}

      <AppModal visible={!!editRecord} onClose={() => setEditRecord(null)} title="Edit Attendance">
        <Input label="Staff Name" value={e.staffName || ''} onChangeText={(v) => setE({ ...e, staffName: v })} />
        <Input label="Zone" value={e.zone || ''} onChangeText={(v) => setE({ ...e, zone: v })} />
        <Input label="Date & Time (ISO)" value={e.dateTime || ''} onChangeText={(v) => setE({ ...e, dateTime: v })} placeholder="2025-01-01T09:00:00.000Z" />
        <Input label="GPS (lat,lng)" value={e.gps || ''} onChangeText={(v) => setE({ ...e, gps: v })} />
        <Input label="Mobile" value={e.mobile || ''} onChangeText={(v) => setE({ ...e, mobile: v })} keyboardType="phone-pad" />
        <Input label="Agency" value={e.agency || ''} onChangeText={(v) => setE({ ...e, agency: v })} />
        <Input label="Accuracy" value={e.accuracy || ''} onChangeText={(v) => setE({ ...e, accuracy: v })} />
        <Input label="Remarks" value={e.remarks || ''} onChangeText={(v) => setE({ ...e, remarks: v })} multiline />
        <Button title="Save Changes" icon="save" loading={saving} onPress={saveEdit} style={{ marginTop: spacing.md }} />
      </AppModal>
    </>
  )
}

/* ---------------- Staff Form (add/edit/delete) ---------------- */

const STAFF_ROLES = ['Field Staff', 'Supervisor', 'Manager']
const STAFF_SHIFTS = ['Morning', 'Evening', 'Night', 'No Shift']

function StaffFormModal({ data, zones, agencies, visible, onClose, onSave, onDelete }: any) {
  const [f, setF] = useState<any>({})
  const [zonePicker, setZonePicker] = useState(false)
  const [agencyPicker, setAgencyPicker] = useState(false)
  useEffect(() => { if (data) setF({ ...data, zones: Array.isArray(data.zones) ? data.zones : [] }) }, [data])
  if (!visible || !data) return null
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }))
  const zList: string[] = Array.isArray(f.zones) ? f.zones : []
  const toggleZone = (zn: string) => set('zones', zList.includes(zn) ? zList.filter((z: string) => z !== zn) : [...zList, zn])

  const save = () => {
    if (!f.name?.trim()) return
    onSave({
      ...(f.id ? { id: f.id } : {}),
      agencyId: f.agencyId ?? null,
      name: f.name.trim(), role: f.role || 'Field Staff', designation: f.designation || '',
      phone: f.phone || '', email: f.email || '', username: f.username || '',
      zones: zList, shift: f.shift || 'No Shift', status: f.status || 'Active',
    })
  }

  return (
    <AppModal visible={visible} onClose={onClose} title={data.id ? 'Edit Staff' : 'Add Staff'}>
      <Input label="Full Name *" value={f.name || ''} onChangeText={(v) => set('name', v)} />
      <Text style={styles.label}>Role</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
        {STAFF_ROLES.map((r) => (
          <TouchableOpacity key={r} onPress={() => set('role', r)} style={[styles.chip, f.role === r && styles.chipActive]}>
            <Text style={[styles.chipText, f.role === r && { color: '#fff' }]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Input label="Designation" value={f.designation || ''} onChangeText={(v) => set('designation', v)} placeholder="e.g. Housekeeping Supervisor" />
      <Input label="Phone (login)" value={f.phone || ''} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" maxLength={10} />
      <Input label="Email (login, optional)" value={f.email || ''} onChangeText={(v) => set('email', v)} keyboardType="email-address" />
      <Input label="Username (optional)" value={f.username || ''} onChangeText={(v) => set('username', v)} />

      <Text style={styles.label}>Agency</Text>
      <TouchableOpacity onPress={() => setAgencyPicker(true)} style={styles.selectBox}>
        <Text style={{ color: f.agencyId ? colors.text : colors.textMuted, fontSize: 14 }}>{agencies.find((a: any) => a.id === f.agencyId)?.name || 'Select agency'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Text style={styles.label}>Zones ({zList.length} selected — none = all)</Text>
      <TouchableOpacity onPress={() => setZonePicker(true)} style={styles.selectBox}>
        <Text style={{ color: zList.length ? colors.text : colors.textMuted, fontSize: 13 }}>{zList.length ? zList.join(', ') : 'Tap to select zones'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <Text style={styles.label}>Shift</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
        {STAFF_SHIFTS.map((s) => (
          <TouchableOpacity key={s} onPress={() => set('shift', s)} style={[styles.chip, f.shift === s && styles.chipActive]}>
            <Text style={[styles.chipText, f.shift === s && { color: '#fff' }]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Status</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.lg }}>
        {['Active', 'Inactive'].map((s) => (
          <TouchableOpacity key={s} onPress={() => set('status', s)} style={[styles.chip, f.status === s && (s === 'Active' ? styles.chipActive : { backgroundColor: colors.danger, borderColor: colors.danger })]}>
            <Text style={[styles.chipText, f.status === s && { color: '#fff' }]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Button title={data.id ? 'Update Staff' : 'Create Staff'} icon="save" onPress={save} />
      {data.id && <Button title="Delete Staff" variant="danger" onPress={() => onDelete(data)} style={{ marginTop: spacing.sm }} />}

      <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zones">
        <ScrollView style={{ maxHeight: 400 }}>
          <TouchableOpacity onPress={() => set('zones', zList.includes('All Zones') ? [] : ['All Zones'])} style={styles.zoneRow}>
            <Text style={[styles.itemTitle, { fontWeight: '800', color: colors.primary }]}>All Area</Text>
            {zList.includes('All Zones') && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
          </TouchableOpacity>
          {(zones || []).filter((z: any) => z.status !== 'Inactive').map((z: any) => (
            <TouchableOpacity key={z.id || z.name} onPress={() => toggleZone(z.name)} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{z.name}</Text>
              {zList.includes(z.name) && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
      <AppModal visible={agencyPicker} onClose={() => setAgencyPicker(false)} title="Select Agency">
        <ScrollView style={{ maxHeight: 400 }}>
          {(agencies || []).map((a: any) => (
            <TouchableOpacity key={a.id} onPress={() => { set('agencyId', a.id); setAgencyPicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{a.name}</Text>
              {f.agencyId === a.id && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: spacing.md, marginTop: spacing.sm },
  searchRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, alignItems: 'center' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, height: 42 },
  searchInput: { flex: 1, fontSize: 14, color: colors.text, marginLeft: 8 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  segRow: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 4, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  itemDate: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 4 },
  zoneIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  editLink: { fontSize: 11.5, fontWeight: '700', color: colors.primaryDark },
  detailLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 2 },
  detailValue: { fontSize: 14, color: colors.text, marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '600', color: '#374151', marginBottom: 6 },
  selectBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, minHeight: 46, marginBottom: spacing.md },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  zoneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  photo: { width: 80, height: 80, borderRadius: 10, marginRight: spacing.sm, marginTop: spacing.sm },
  rowThumb: { width: 56, height: 56, borderRadius: 10, marginRight: spacing.sm },
})
