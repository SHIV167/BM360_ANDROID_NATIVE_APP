import React, { useState, useEffect, useCallback } from 'react'
import { View, Text, ScrollView, TouchableOpacity, TextInput, RefreshControl, StyleSheet, Alert } from 'react-native'
import { DashboardShell } from '../components/DashboardShell'
import { Card, Button, Input, Badge, StatCard, EmptyState, AppModal } from '../components/ui'
import { ModernLoader } from '../components/ModernLoader'
import ZoneSelectModal from '../components/ZoneSelectModal'
import { api, photoUrl } from '../lib/api'
import { useServiceOptions } from '../lib/useServices'
import { colors, spacing } from '../lib/theme'
import { useAuth } from '../lib/auth'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { showToast as showAppToast } from '../lib/toastConfig'

type Tab = 'overview' | 'complaints' | 'zones' | 'notifications'
const TABS = [
  { key: 'overview', label: 'Overview', icon: 'grid-outline' as const },
  { key: 'complaints', label: 'Complaints', icon: 'chatbox-ellipses-outline' as const },
  { key: 'zones', label: 'My Zones', icon: 'pin-outline' as const },
  { key: 'notifications', label: 'Alerts', icon: 'notifications-outline' as const },
]

export default function OfficialDashboard() {
  const { session } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [tabLoading, setTabLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [official, setOfficial] = useState<any>(null)
  const [complaints, setComplaints] = useState<any[]>([])
  const [zones, setZones] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [detail, setDetail] = useState<any>(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [operationalZone, setOperationalZone] = useState('All Zones')
  const [zoneModalOpen, setZoneModalOpen] = useState(false)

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
      const [of, c, z, n] = await Promise.all([
        api.get('/api/officials').catch(() => ({ officials: [] })),
        api.get('/api/complaints').catch(() => ({ complaints: [] })),
        api.get('/api/zones').catch(() => ({ zones: [] })),
        api.get('/api/notifications').catch(() => ({ notifications: [] })),
      ])
      setZones(z.zones || [])
      setNotifications(n.notifications || [])
      const list = of.officials || []
      const me = list.find((o: any) => o.id === session?.officialId)
        || list.find((o: any) => o.username === session?.uid || o.email === session?.uid)
        || list[0]
      setOfficial(me || null)
      setComplaints(c.complaints || [])
    } catch {} finally { setLoading(false); setRefreshing(false) }
  }, [session])

  useEffect(() => { load() }, [load])

  // Load saved operational zone from AsyncStorage
  useEffect(() => {
    AsyncStorage.getItem('bm360_operational_zone').then((z) => {
      if (z) setOperationalZone(z === 'All Campus Zones (Entire Complex)' ? 'All Zones' : z)
    })
  }, [])

  const zonesList: string[] = official
    ? (Array.isArray(official.zones) ? official.zones : String(official.zones || '').split(',').map((z: string) => z.trim()).filter(Boolean))
    : []
  const isAllZones = zonesList.some((z) => /all zones/i.test(z))

  const myComplaints = complaints.filter((c) =>
    c.assigned_official_id === official?.id || c.assignedOfficialId === official?.id ||
    (official && (isAllZones ? !!c.zone : zonesList.some((z) => c.zone === z || (c.zone || '').includes(z) || (c.location || '').includes(z)))))

  const pending = myComplaints.filter((c) => c.status !== 'COMPLETED' && c.status !== 'RESOLVED')
  const filtered = myComplaints.filter((c) => {
    const q = search.toLowerCase()
    const mq = !q || (c.public_id || String(c.id || '')).toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q) || (c.zone || '').toLowerCase().includes(q) || (c.service || c.complaint_type || '').toLowerCase().includes(q) || (c.reporter_name || c.reported_by || '').toLowerCase().includes(q)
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

  const markRead = async (id: number) => {
    await api.patch('/api/notifications', { id, read: true }).catch(() => {})
    setNotifications((p) => p.map((n) => n.id === id ? { ...n, read: true } : n))
  }

  if (loading) {
    return <DashboardShell title="BM360" role="ITPO Official" tabs={TABS} activeTab={tab} onTabChange={handleTabChange} loading={loading}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ModernLoader size={100} logoSize={50} /></View></DashboardShell>
  }

  return (
    <DashboardShell
      title="ITPO Official"
      subtitle={`${official?.name || session?.name} • ${official?.designation || 'Official'}`}
      role="ITPO Official"
      tabs={TABS} activeTab={tab} onTabChange={handleTabChange}
      loading={tabLoading}
    >
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor={colors.primary} />}>

        {tab === 'overview' && (
          <>
            <View style={styles.zoneBanner}>
              <Ionicons name="pin" size={16} color="#fff" />
              <Text style={styles.zoneBannerText}>{operationalZone}</Text>
              <TouchableOpacity onPress={() => setZoneModalOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginLeft: spacing.sm }}>
                <Ionicons name="create" size={12} color="#fff" />
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#fff' }}>Change</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <View style={{ width: '48%' }}><StatCard label="Total Complaints" value={myComplaints.length} icon="chatbox-ellipses" color={colors.primary} /></View>
              <View style={{ width: '48%' }}><StatCard label="Pending" value={pending.length} icon="time" color={colors.warning} /></View>
              <View style={{ width: '48%' }}><StatCard label="Resolved" value={myComplaints.length - pending.length} icon="checkmark-done" color={colors.success} /></View>
              <View style={{ width: '48%' }}><StatCard label="Tagged Zones" value={isAllZones ? 'All' : zonesList.length} icon="pin" color={colors.info} /></View>
            </View>
            <Text style={styles.sectionTitle}>Recent Complaints</Text>
            {myComplaints.slice(0, 5).map((c) => <ComplaintRow key={c.id} c={c} onPress={() => setDetail(c)} sla={slaInfo(c)} />)}
            {!myComplaints.length && <EmptyState title="No complaints in your zones" subtitle="Complaints assigned to your tagged zones appear here" />}
          </>
        )}

        {tab === 'complaints' && (
          <>
            <View style={styles.searchRow}>
              <View style={[styles.inputWrap, { flex: 1 }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput value={search} onChangeText={setSearch} placeholder="Search by ID, title, description, zone, service..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
              </View>
              <Button title="New" icon="add" onPress={() => setShowForm(true)} style={{ width: 76, height: 42 }} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
              {['All', 'PENDING', 'IN_PROGRESS', 'COMPLETED'].map((f) => (
                <TouchableOpacity key={f} onPress={() => setStatusFilter(f)} style={[styles.filterChip, statusFilter === f && styles.filterChipActive]}>
                  <Text style={[styles.filterText, statusFilter === f && { color: '#fff' }]}>{f === 'PENDING' ? 'Pending' : f === 'IN_PROGRESS' ? 'In Progress' : f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {filtered.map((c) => <ComplaintRow key={c.id} c={c} onPress={() => setDetail(c)} sla={slaInfo(c)} />)}
            {!filtered.length && <EmptyState icon="chatbox-ellipses-outline" title="No complaints found" />}
          </>
        )}

        {tab === 'zones' && (
          <>
            {(isAllZones ? ['All Campus Zones (Entire Complex)'] : zonesList).map((z) => {
              const zc = myComplaints.filter((c) => c.zone === z || (c.zone || '').includes(z))
              const done = zc.filter((c) => c.status === 'COMPLETED' || c.status === 'RESOLVED').length
              return (
                <Card key={z}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={styles.zoneIcon}><Ionicons name="location" size={18} color={colors.primary} /></View>
                    <View style={{ flex: 1, marginLeft: spacing.md }}>
                      <Text style={styles.itemTitle}>{z}</Text>
                      <Text style={styles.itemSub}>{zc.length} complaints • {done} resolved</Text>
                    </View>
                    <Badge text={zc.length ? `${Math.round((done / zc.length) * 100)}%` : '—'} />
                  </View>
                </Card>
              )
            })}
            {!zonesList.length && !isAllZones && <EmptyState icon="pin-outline" title="No zones assigned" subtitle="Contact admin to tag your zones" />}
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

      <ComplaintDetailModal complaint={detail} visible={!!detail} onClose={() => setDetail(null)} showToast={showToast} onStatusChange={() => load()} onDelete={() => { setComplaints(complaints.filter((c) => c.id !== detail.id)); load() }} />
      <NewComplaintModal visible={showForm} onClose={() => setShowForm(false)} official={official} zones={zones} zonesList={zonesList} isAllZones={isAllZones}
        onCreated={() => { setShowForm(false); showToast('Complaint registered'); load() }} showToast={showToast} />
      <ZoneSelectModal
        visible={zoneModalOpen}
        onClose={() => setZoneModalOpen(false)}
        currentZone={operationalZone}
        allowedZones={zonesList}
        onConfirm={(zone) => {
          const z = zone === 'All Campus Zones (Entire Complex)' ? 'All Zones (Entire Complex)' : zone
          setOperationalZone(z)
          AsyncStorage.setItem('bm360_operational_zone', z)
          setZoneModalOpen(false)
          showToast(`Zone switched to ${z}`, 'info')
        }}
      />
    </DashboardShell>
  )
}

function ComplaintRow({ c, onPress, sla }: { c: any; onPress: () => void; sla?: { breached: boolean; label: string } | null }) {
  const done = c.status === 'COMPLETED' || c.status === 'RESOLVED'
  return (
    <TouchableOpacity onPress={onPress}>
      <Card style={{ borderLeftWidth: 3, borderLeftColor: done ? colors.success : colors.warning }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle} numberOfLines={1}>{c.public_id ? `${c.public_id} — ` : ''}{c.title || c.description?.slice(0, 60) || 'Complaint'}</Text>
            <Text style={styles.itemSub}>{c.zone}{c.sub_area ? ` • ${c.sub_area}` : ''} • {c.service || 'General'}</Text>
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
  const [tab, setTab] = useState<'details' | 'photos' | 'actions'>('details')
  const [editMode, setEditMode] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editZone, setEditZone] = useState('')
  const [editService, setEditService] = useState('')
  const [editPriority, setEditPriority] = useState('')

  useEffect(() => {
    setTab('details')
    setEditMode(false)
    if (complaint) {
      setEditTitle(complaint.title || '')
      setEditDesc(complaint.description || '')
      setEditZone(complaint.zone || '')
      setEditService(complaint.service || '')
      setEditPriority(complaint.priority || 'MEDIUM')
    }
  }, [complaint?.id])

  if (!visible || !complaint) return null
  let photos: string[] = []
  try { const p = typeof complaint.photos === 'string' ? JSON.parse(complaint.photos) : complaint.photos; if (Array.isArray(p)) photos = p } catch {}
  if (!photos.length && complaint.photo_url) photos = [complaint.photo_url]
  const done = complaint.status === 'COMPLETED' || complaint.status === 'RESOLVED'

  const changeStatus = async (newStatus: string) => {
    try {
      await api.patch('/api/complaints', { id: complaint.id, status: newStatus, actor: 'ITPO Official', role: 'ITPO Official' })
      showToast(`Status changed to ${newStatus}`)
      onStatusChange?.()
      onClose()
    } catch (e: any) { showToast(e.message || 'Failed to update status', 'error') }
  }

  const saveEdit = async () => {
    try {
      await api.patch('/api/complaints', {
        id: complaint.id,
        edit: true,
        title: editTitle,
        description: editDesc,
        zone: editZone,
        service: editService,
        priority: editPriority,
        status: complaint.status || 'PENDING',
        complaintType: complaint.complaint_type || complaint.complaintType || 'General',
        subArea: complaint.sub_area || complaint.subArea || '',
        dueDate: complaint.dueDateIso || complaint.due_date || '',
        slaMinutes: complaint.sla_minutes ?? 60,
        agencyId: complaint.agency_id ?? complaint.agencyId ?? null,
        agencyName: complaint.agency_name || '',
        actor: 'ITPO Official',
        role: 'ITPO Official',
      })
      showToast('Complaint updated')
      setEditMode(false)
      onStatusChange?.()
      onClose()
    } catch (e: any) { showToast(e.message || 'Failed to update complaint', 'error') }
  }

  const handleDelete = () => {
    Alert.alert(
      'Delete Complaint',
      `Are you sure you want to delete complaint ${complaint.public_id || '#' + complaint.id}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.del('/api/complaints', { id: complaint.id })
              showToast('Complaint deleted', 'info')
              onDelete?.()
              onClose()
            } catch (e: any) { showToast(e.message || 'Failed to delete', 'error') }
          },
        },
      ]
    )
  }

  return (
    <AppModal visible={visible} onClose={onClose} title={complaint.public_id || `#${complaint.id}`}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
        <Badge text={done ? 'Completed' : 'Pending'} /><Badge text={complaint.priority || 'MEDIUM'} /><Badge text={complaint.service || 'General'} />
      </View>
      <View style={{ flexDirection: 'row', marginBottom: spacing.md, backgroundColor: '#fff', borderRadius: 10, padding: 4 }}>
        {(['details', 'photos', 'actions'] as const).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={{ flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: tab === t ? colors.primary : 'transparent', alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: tab === t ? '#fff' : colors.textSecondary }}>{t === 'details' ? 'Details' : t === 'photos' ? 'Photos ' + String(photos.length) : 'Actions'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'details' ? (
        <>
          {editMode ? (
            <>
              <Input label="Title" value={editTitle} onChangeText={setEditTitle} placeholder="Complaint title" />
              <Input label="Description" value={editDesc} onChangeText={setEditDesc} placeholder="Describe the issue..." multiline />
              <Input label="Zone" value={editZone} onChangeText={setEditZone} placeholder="Zone" />
              <Text style={styles.label}>Service</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }}>
                {SERVICES.map((s) => (
                  <TouchableOpacity key={s} onPress={() => setEditService(s)} style={[styles.chip, editService === s && styles.chipActive]}>
                    <Text style={[styles.chipText, editService === s && { color: '#fff' }]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Priority</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
                {PRIORITIES.map((p) => (
                  <TouchableOpacity key={p} onPress={() => setEditPriority(p)} style={[styles.chip, editPriority === p && { backgroundColor: p === 'CRITICAL' || p === 'HIGH' ? colors.danger : p === 'MEDIUM' ? colors.warning : colors.info }]}>
                    <Text style={[styles.chipText, editPriority === p && { color: '#fff' }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button title="Save" icon="checkmark" onPress={saveEdit} style={{ flex: 1 }} />
                <Button title="Cancel" variant="outline" onPress={() => setEditMode(false)} style={{ flex: 1 }} />
              </View>
            </>
          ) : (
            <>
              <DetailRow label="Title" value={complaint.title} />
              <DetailRow label="Description" value={complaint.description} />
              <DetailRow label="Zone" value={complaint.zone} />
              <DetailRow label="Sub-area" value={complaint.sub_area} />
              <DetailRow label="Agency" value={complaint.agency_name} />
              <DetailRow label="Assigned Official" value={complaint.official_name} />
              <DetailRow label="Reported By" value={complaint.reporter_name || complaint.reported_by} />
              <DetailRow label="Due Date" value={complaint.dueDate} />
              <Button title="Edit Complaint" icon="create-outline" variant="outline" onPress={() => setEditMode(true)} style={{ marginTop: spacing.sm }} />
            </>
          )}
        </>
      ) : tab === 'photos' ? (
        <>
          {photos.length > 0 && (
            <>
              <Text style={styles.detailLabel}>Photos</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {photos.map((p: string, i: number) => {
                  const uri = photoUrl(p) || p
                  return uri.startsWith('http') || uri.startsWith('/') ? (
                    <Card key={i} style={{ width: 110, height: 110, padding: 0, overflow: 'hidden', marginRight: spacing.sm }}>
                      <ComplaintPhoto uri={uri} />
                    </Card>
                  ) : null
                })}
              </ScrollView>
            </>
          )}
          {!photos.length && <Text style={styles.itemSub}>No photos attached</Text>}
        </>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Status Actions</Text>
          {!done && (
            <Button title="Mark In Progress" icon="time" variant="outline" onPress={() => changeStatus('IN_PROGRESS')} style={{ marginBottom: spacing.sm }} />
          )}
          <Button title="Mark Resolved" icon="checkmark-circle" variant="outline" onPress={() => changeStatus('RESOLVED')} style={{ marginBottom: spacing.sm }} />
          {done && (
            <Button title="Reopen Complaint" icon="refresh" variant="outline" onPress={() => changeStatus('PENDING')} style={{ marginBottom: spacing.sm }} />
          )}

          <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Danger Zone</Text>
          <Button title="Delete Complaint" icon="trash" variant="danger" onPress={handleDelete} />
        </>
      )}
    </AppModal>
  )
}

import { Image } from 'react-native'
function ComplaintPhoto({ uri }: { uri: string }) {
  const full = uri.startsWith('/') ? `https://facility-management-housekeeping.onrender.com${uri}` : uri
  return <Image source={{ uri: full }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
}
function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null
  return <View style={{ marginBottom: spacing.sm }}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text></View>
}

const SERVICES = ['Housekeeping', 'Electrical', 'Plumbing', 'HVAC', 'Civil', 'Pest Control', 'Other']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

function NewComplaintModal({ visible, onClose, official, zones, zonesList, isAllZones, onCreated, showToast }: any) {
  const serviceOptions = useServiceOptions(SERVICES)
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState('')
  const [zone, setZone] = useState(''); const [service, setService] = useState('Housekeeping')
  const [priority, setPriority] = useState('MEDIUM'); const [saving, setSaving] = useState(false)
  const [zonePicker, setZonePicker] = useState(false)
  const [subArea, setSubArea] = useState(''); const [subAreaPicker, setSubAreaPicker] = useState(false)
  const [areaRecords, setAreaRecords] = useState<{ name: string; zone: string }[]>([])
  useEffect(() => { if (visible) { setTitle(''); setDesc(''); setZone(''); setService('Housekeeping'); setPriority('MEDIUM'); setSubArea('') } }, [visible])
  useEffect(() => { api.get('/api/areas').then((d) => { const list = (d.areas || []).filter((a: any) => a.status !== 'Inactive' && a.name); setAreaRecords(list.map((a: any) => ({ name: a.name, zone: a.zone || '' }))) }).catch(() => {}) }, [])

  const allowedZones = isAllZones ? zones : zones.filter((z: any) => zonesList.includes(z.name))
  const subAreaOptions = (() => {
    if (!zone || zone === 'All Zones') return [] as string[]
    const sz = String(zone).trim().toLowerCase()
    return areaRecords.filter((a) => { const az = (a.zone || '').trim().toLowerCase(); return !!az && (az === sz || az.includes(sz) || sz.includes(az)) }).map((a) => a.name)
  })()

  const submit = async () => {
    if (!desc.trim()) { showToast('Complaint details are required', 'error'); return }
    if (!zone) { showToast('Please select a zone', 'error'); return }
    setSaving(true)
    try {
      await api.post('/api/complaints', {
        title: title.trim() || desc.trim().slice(0, 60), description: desc.trim(), zone, subArea: subArea || undefined,
        service, priority, source: 'itpo', reportedBy: 'ITPO Official', name: official?.name || 'ITPO Official',
        assignedOfficialId: official?.id,
      })
      onCreated()
    } catch (e: any) { showToast(e.message || 'Failed', 'error') }
    setSaving(false)
  }

  if (!visible) return null
  return (
    <AppModal visible={visible} onClose={onClose} title="New Complaint">
      <Input label="Title (optional)" value={title} onChangeText={setTitle} placeholder="Short summary" />
      <Input label="Complaint Details *" value={desc} onChangeText={setDesc} placeholder="Describe the issue..." multiline />
      <View style={{ marginBottom: spacing.md }}>
        <Text style={styles.label}>Zone *</Text>
        <TouchableOpacity onPress={() => setZonePicker(true)} style={styles.selectBox}>
          <Text style={{ color: zone ? colors.text : colors.textMuted, fontSize: 14 }}>{zone || 'Select zone'}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
      {zone && zone !== 'All Zones' && (
        <View style={{ marginBottom: spacing.md }}>
          <Text style={styles.label}>Sub-Area / Specific Location</Text>
          {subAreaOptions.length > 0 ? (
            <TouchableOpacity onPress={() => setSubAreaPicker(true)} style={styles.selectBox}>
              <Text style={{ color: subArea ? colors.text : colors.textMuted, fontSize: 14 }}>{subArea || 'Choose sub-area...'}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ) : (
            <Input value={subArea} onChangeText={setSubArea} placeholder="Enter specific location (optional)" />
          )}
        </View>
      )}
      <Text style={styles.label}>Service</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }}>
        {serviceOptions.map((s) => <TouchableOpacity key={s} onPress={() => setService(s)} style={[styles.chip, service === s && styles.chipActive]}><Text style={[styles.chipText, service === s && { color: '#fff' }]}>{s}</Text></TouchableOpacity>)}
      </View>
      <Text style={styles.label}>Priority</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
        {PRIORITIES.map((p) => <TouchableOpacity key={p} onPress={() => setPriority(p)} style={[styles.chip, priority === p && { backgroundColor: p === 'CRITICAL' || p === 'HIGH' ? colors.danger : p === 'MEDIUM' ? colors.warning : colors.info }]}><Text style={[styles.chipText, priority === p && { color: '#fff' }]}>{p}</Text></TouchableOpacity>)}
      </View>
      <Button title="Submit Complaint" icon="send" loading={saving} onPress={submit} />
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
      <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zone">
        <ScrollView style={{ maxHeight: 400 }}>
          {allowedZones.map((z: any) => (
            <TouchableOpacity key={z.id || z.name} onPress={() => { setZone(z.name); setZonePicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>{z.name}</Text>
              {zone === z.name && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </AppModal>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  zoneBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.tealDark, borderRadius: 12, padding: spacing.md, marginBottom: spacing.md },
  zoneBannerText: { color: '#fff', fontSize: 13, fontWeight: '600', flex: 1 },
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
  zoneIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 4 },
  detailLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 2 },
  detailValue: { fontSize: 14, color: colors.text, marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '600', color: '#374151', marginBottom: 6 },
  selectBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, height: 46, marginBottom: spacing.md },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  zoneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
})
