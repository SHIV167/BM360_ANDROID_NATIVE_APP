import React, { useState, useEffect, useCallback } from 'react'
import { View, Text, ScrollView, TouchableOpacity, TextInput, RefreshControl, StyleSheet, Image } from 'react-native'
import { DashboardShell } from '../components/DashboardShell'
import { Card, Button, Input, Badge, StatCard, EmptyState, AppModal, Toast } from '../components/ui'
import { ModernLoader } from '../components/ModernLoader'
import { api, photoUrl } from '../lib/api'
import { colors, spacing } from '../lib/theme'
import { useAuth } from '../lib/auth'
import { Ionicons } from '@expo/vector-icons'

type Tab = 'overview' | 'officials' | 'complaints' | 'notifications'
const TABS = [
  { key: 'overview', label: 'Overview', icon: 'grid-outline' as const },
  { key: 'officials', label: 'Officials', icon: 'id-card-outline' as const },
  { key: 'complaints', label: 'Complaints', icon: 'chatbox-ellipses-outline' as const },
  { key: 'notifications', label: 'Alerts', icon: 'notifications-outline' as const },
]

export default function ItpoDashboard() {
  const { session } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [tabLoading, setTabLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [officials, setOfficials] = useState<any[]>([])
  const [complaints, setComplaints] = useState<any[]>([])
  const [zones, setZones] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null)
  const [detail, setDetail] = useState<any>(null)
  const [offDetail, setOffDetail] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [offSearch, setOffSearch] = useState('')

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => setToast({ msg, type })

  const handleTabChange = (newTab: string) => {
    if (newTab === tab) return
    setTabLoading(true)
    setTab(newTab as Tab)
    setTimeout(() => setTabLoading(false), 300)
  }

  const load = useCallback(async () => {
    try {
      const [o, c, z, n] = await Promise.all([
        api.get('/api/officials').catch(() => ({ officials: [] })),
        api.get('/api/complaints').catch(() => ({ complaints: [] })),
        api.get('/api/zones').catch(() => ({ zones: [] })),
        api.get('/api/notifications').catch(() => ({ notifications: [] })),
      ])
      setOfficials(o.officials || [])
      setComplaints(c.complaints || [])
      setZones(z.zones || [])
      setNotifications(n.notifications || [])
    } catch {} finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const pending = complaints.filter((c) => c.status !== 'COMPLETED' && c.status !== 'RESOLVED')
  const activeOfficials = officials.filter((o) => o.status === 'Active')

  const filteredComplaints = complaints.filter((c) => {
    const q = search.toLowerCase()
    const mq = !q || (c.public_id || String(c.id || '')).toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q) || (c.zone || '').toLowerCase().includes(q) || (c.service || c.complaint_type || '').toLowerCase().includes(q) || (c.agency_name || '').toLowerCase().includes(q) || (c.reporter_name || c.reported_by || '').toLowerCase().includes(q)
    const ms = statusFilter === 'All' || (statusFilter === 'PENDING' ? c.status !== 'COMPLETED' && c.status !== 'RESOLVED' : c.status === statusFilter)
    return mq && ms
  })
  const filteredOfficials = officials.filter((o) => {
    const q = offSearch.toLowerCase()
    return !q || (o.name || '').toLowerCase().includes(q) || (o.designation || '').toLowerCase().includes(q) || (o.phone || '').includes(q)
  })

  const slaInfo = (c: any) => {
    const iso = c.dueDateIso || c.due_date
    if (!iso) return null
    const diff = new Date(iso).getTime() - Date.now()
    const h = Math.floor(Math.abs(diff) / 3600000), m = Math.floor((Math.abs(diff) % 3600000) / 60000)
    return { breached: diff < 0, label: diff < 0 ? `BREACHED ${h}h ${m}m` : `${h}h ${m}m left` }
  }

  const markRead = async (id: number) => {
    await api.patch('/api/notifications', { id, read: true }).catch(() => {})
    setNotifications((p) => p.map((n) => n.id === id ? { ...n, read: true } : n))
  }

  if (loading) {
    return <DashboardShell title="BM360" role="ITPO Administrator" tabs={TABS} activeTab={tab} onTabChange={handleTabChange} loading={loading}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ModernLoader size={100} logoSize={50} /></View></DashboardShell>
  }

  return (
    <DashboardShell
      title="ITPO Administrator"
      subtitle={session?.name || 'Operations Overview'}
      role="ITPO Administrator"
      tabs={TABS} activeTab={tab} onTabChange={handleTabChange}
      loading={tabLoading}
    >
      {toast && <Toast message={toast.msg} type={toast.type} onHide={() => setToast(null)} />}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor={colors.primary} />}>

        {tab === 'overview' && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <View style={{ width: '48%' }}><StatCard label="Total Complaints" value={complaints.length} icon="chatbox-ellipses" color={colors.primary} /></View>
              <View style={{ width: '48%' }}><StatCard label="Pending" value={pending.length} icon="time" color={colors.warning} /></View>
              <View style={{ width: '48%' }}><StatCard label="Completed" value={complaints.length - pending.length} icon="checkmark-done" color={colors.success} /></View>
              <View style={{ width: '48%' }}><StatCard label="Active Officials" value={activeOfficials.length} icon="id-card" color={colors.info} /></View>
            </View>
            <Text style={styles.sectionTitle}>Recent Complaints</Text>
            {complaints.slice(0, 5).map((c) => <ComplaintRow key={c.id} c={c} onPress={() => setDetail(c)} sla={slaInfo(c)} />)}
            {!complaints.length && <EmptyState title="No complaints" />}
          </>
        )}

        {tab === 'officials' && (
          <>
            <View style={styles.searchRow}>
              <View style={[styles.inputWrap, { flex: 1 }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={offSearch} onChangeText={setOffSearch} placeholder="Search officials..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
              </View>
            </View>
            {filteredOfficials.map((o) => (
              <TouchableOpacity key={o.id} onPress={() => setOffDetail(o)}>
                <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={styles.avatar}><Text style={styles.avatarText}>{(o.name || '?')[0]}</Text></View>
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text style={styles.itemTitle}>{o.name}</Text>
                    <Text style={styles.itemSub}>{o.designation || 'Official'} • {o.phone || o.email || '—'}</Text>
                    <Text style={styles.itemSub} numberOfLines={1}>{zonesOf(o).join(', ') || 'All Zones'}</Text>
                  </View>
                  <Badge text={o.status === 'Active' ? 'Active' : 'Inactive'} />
                </Card>
              </TouchableOpacity>
            ))}
            {!filteredOfficials.length && <EmptyState icon="id-card-outline" title="No officials found" />}
          </>
        )}

        {tab === 'complaints' && (
          <>
            <View style={styles.searchRow}>
              <View style={[styles.inputWrap, { flex: 1 }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={search} onChangeText={setSearch} placeholder="Search by ID, title, description, zone, agency, service..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {['All', 'PENDING', 'IN_PROGRESS', 'COMPLETED'].map((f) => (
                <TouchableOpacity key={f} onPress={() => setStatusFilter(f)} style={[styles.filterChip, statusFilter === f && styles.filterChipActive]}>
                  <Text style={[styles.filterText, statusFilter === f && { color: '#fff' }]}>{f === 'PENDING' ? 'Pending' : f === 'IN_PROGRESS' ? 'In Progress' : f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {filteredComplaints.map((c) => <ComplaintRow key={c.id} c={c} onPress={() => setDetail(c)} sla={slaInfo(c)} />)}
            {!filteredComplaints.length && <EmptyState icon="chatbox-ellipses-outline" title="No complaints found" />}
          </>
        )}

        {tab === 'notifications' && (
          <>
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

      <ComplaintDetailModal complaint={detail} visible={!!detail} onClose={() => setDetail(null)} />
      <OfficialDetailModal official={offDetail} visible={!!offDetail} onClose={() => setOffDetail(null)} />
    </DashboardShell>
  )
}

function zonesOf(o: any): string[] {
  return Array.isArray(o.zones) ? o.zones : String(o.zones || '').split(',').map((z: string) => z.trim()).filter(Boolean)
}

function ComplaintRow({ c, onPress, sla }: { c: any; onPress: () => void; sla?: { breached: boolean; label: string } | null }) {
  const done = c.status === 'COMPLETED' || c.status === 'RESOLVED'
  return (
    <TouchableOpacity onPress={onPress}>
      <Card style={{ borderLeftWidth: 3, borderLeftColor: done ? colors.success : colors.warning }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle} numberOfLines={1}>{c.public_id ? `${c.public_id} — ` : ''}{c.title || c.description?.slice(0, 60) || 'Complaint'}</Text>
            <Text style={styles.itemSub}>{c.zone}{c.sub_area ? ` • ${c.sub_area}` : ''} • {c.service || 'General'} • {c.agency_name || 'Unassigned'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <Badge text={c.priority || 'MEDIUM'} />
              <Badge text={done ? 'Completed' : 'Pending'} />
              {sla && <Badge text={sla.label} color={sla.breached ? colors.danger : colors.warning} />}
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
      </Card>
    </TouchableOpacity>
  )
}

function ComplaintDetailModal({ complaint, visible, onClose, showToast, onStatusChange, onDelete }: any) {
  if (!visible || !complaint) return null
  let photos: string[] = []
  try { const p = typeof complaint.photos === 'string' ? JSON.parse(complaint.photos) : complaint.photos; if (Array.isArray(p)) photos = p } catch {}
  if (!photos.length && complaint.photo_url) photos = [complaint.photo_url]
  const done = complaint.status === 'COMPLETED' || complaint.status === 'RESOLVED'
  return (
    <AppModal visible={visible} onClose={onClose} title={complaint.public_id || `#${complaint.id}`}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
        <Badge text={done ? 'Completed' : 'Pending'} /><Badge text={complaint.priority || 'MEDIUM'} /><Badge text={complaint.service || 'General'} />
      </View>
      <DetailRow label="Title" value={complaint.title} />
      <DetailRow label="Description" value={complaint.description} />
      <DetailRow label="Zone" value={complaint.zone} />
      <DetailRow label="Sub-area" value={complaint.sub_area} />
      <DetailRow label="Agency" value={complaint.agency_name} />
      <DetailRow label="Reported By" value={complaint.reporter_name || complaint.reported_by} />
      <DetailRow label="Due Date" value={complaint.dueDate} />
      {photos.length > 0 && (
        <>
          <Text style={styles.detailLabel}>Photos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {photos.map((p: string, i: number) => {
              const uri = photoUrl(p) || p
              return <Image key={i} source={{ uri: uri.startsWith('/') ? `https://facility-management-housekeeping.onrender.com${uri}` : uri }} style={styles.photo} resizeMode="cover" />
            })}
          </ScrollView>
        </>
      )}
    </AppModal>
  )
}

function OfficialDetailModal({ official, visible, onClose }: any) {
  if (!visible || !official) return null
  return (
    <AppModal visible={visible} onClose={onClose} title={official.name}>
      <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
        <View style={[styles.avatar, { width: 64, height: 64, borderRadius: 32 }]}><Text style={[styles.avatarText, { fontSize: 24 }]}>{(official.name || '?')[0]}</Text></View>
        <Text style={[styles.itemTitle, { marginTop: spacing.sm }]}>{official.designation || 'ITPO Official'}</Text>
        <Badge text={official.status === 'Active' ? 'Active' : 'Inactive'} />
      </View>
      <DetailRow label="Employee ID" value={official.employee_id} />
      <DetailRow label="Username" value={official.username} />
      <DetailRow label="Phone" value={official.phone} />
      <DetailRow label="Email" value={official.email} />
      <DetailRow label="Tagged Zones" value={zonesOf(official).join(', ')} />
    </AppModal>
  )
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return <View style={{ marginBottom: spacing.sm }}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text></View>
}

const styles = StyleSheet.create({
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
  detailLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 2 },
  detailValue: { fontSize: 14, color: colors.text, marginBottom: 4 },
  photo: { width: 90, height: 90, borderRadius: 10, marginRight: spacing.sm },
})
