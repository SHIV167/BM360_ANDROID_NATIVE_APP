import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, RefreshControl,
  StyleSheet, Alert,
} from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { Card, Button, Input, Badge, StatCard, EmptyState, AppModal } from '../components/ui'
import { api, API_BASE } from '../lib/api'
import { colors, spacing } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'

type ViewKey = 'hub' | 'reports' | 'qr' | 'escalation' | 'masterdata' | 'ranking' | 'performance' | 'activity'

const TOOLS: { key: Exclude<ViewKey, 'hub'>; label: string; icon: keyof typeof Ionicons.glyphMap; desc: string }[] = [
  { key: 'reports', label: 'Reports', icon: 'stats-chart', desc: 'Complaints & attendance analytics' },
  { key: 'qr', label: 'QR Manager', icon: 'qr-code', desc: 'Zone & custom QR codes' },
  { key: 'escalation', label: 'Escalation', icon: 'git-network', desc: 'Auto-escalation rules' },
  { key: 'masterdata', label: 'Master Data', icon: 'albums', desc: 'Categories & areas' },
  { key: 'ranking', label: 'Rankings', icon: 'trophy', desc: 'Agency performance ranking' },
  { key: 'performance', label: 'ITPO Perf.', icon: 'speedometer', desc: 'Official resolution stats' },
  { key: 'activity', label: 'Activity Logs', icon: 'list', desc: 'Audit trail of all actions' },
]

const isDone = (c: any) => c.status === 'COMPLETED' || c.status === 'RESOLVED'
const VIEW_TITLES: Record<ViewKey, string> = {
  hub: 'Admin Tools', reports: 'Reports & Analytics', qr: 'QR Manager',
  escalation: 'Escalation Settings', masterdata: 'Master Data',
  ranking: 'Housekeeping Ranking', performance: 'ITPO Performance',
  activity: 'Activity Logs',
}

export default function AdminMore({ complaints, zones, agencies, officials, attendance, onChanged, showToast }: any) {
  const [view, setView] = useState<ViewKey>('hub')
  const [refreshing, setRefreshing] = useState(false)

  const reload = useCallback(() => { setRefreshing(true); onChanged?.(); setTimeout(() => setRefreshing(false), 600) }, [onChanged])

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.primary} />}>
        {view !== 'hub' && (
          <TouchableOpacity onPress={() => setView('hub')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.md }}>
            <Ionicons name="chevron-back" size={18} color={colors.primaryDark} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primaryDark }}>All Tools</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.pageTitle}>{VIEW_TITLES[view]}</Text>
        {view === 'hub' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {TOOLS.map((t) => (
              <TouchableOpacity key={t.key} onPress={() => setView(t.key)} style={styles.toolCard}>
                <View style={styles.toolIcon}><Ionicons name={t.icon} size={22} color={colors.primary} /></View>
                <Text style={styles.toolLabel}>{t.label}</Text>
                <Text style={styles.toolDesc}>{t.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {view === 'reports' && <ReportsView complaints={complaints} attendance={attendance} zones={zones} agencies={agencies} />}
        {view === 'qr' && <QrManager zones={zones} agencies={agencies} showToast={showToast} onChanged={reload} />}
        {view === 'escalation' && <EscalationSettings showToast={showToast} />}
        {view === 'masterdata' && <MasterData zones={zones} showToast={showToast} onChanged={reload} />}
        {view === 'ranking' && <RankingView complaints={complaints} agencies={agencies} />}
        {view === 'performance' && <PerformanceView complaints={complaints} officials={officials} />}
        {view === 'activity' && <ActivityView />}
      </ScrollView>
    </View>
  )
}

/* ---------------- Reports ---------------- */

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', flex: 1 }}>
      <View style={{ height: '100%', width: `${Math.min(100, Math.max(2, pct))}%`, backgroundColor: color, borderRadius: 4 }} />
    </View>
  )
}

function Breakdown({ title, rows, onChanged }: { title: string; rows: { label: string; count: number; color: string }[]; onChanged?: () => void }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <Card style={{ marginBottom: spacing.md }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {rows.length ? rows.map((r) => (
        <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 8 }}>
          <Text style={[styles.itemSub, { width: 110 }]} numberOfLines={1}>{r.label}</Text>
          <Bar pct={(r.count / max) * 100} color={r.color} />
          <Text style={[styles.itemTitle, { width: 34, textAlign: 'right' }]}>{r.count}</Text>
        </View>
      )) : <Text style={styles.itemSub}>No data</Text>}
    </Card>
  )
}

function groupCount(items: any[], keyFn: (c: any) => string): { label: string; count: number; color: string }[] {
  const m = new Map<string, number>()
  items.forEach((c) => { const k = keyFn(c) || 'Unknown'; m.set(k, (m.get(k) || 0) + 1) })
  const palette = [colors.primary, colors.info, colors.warning, colors.accent, colors.success, colors.danger, colors.tealDeep]
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([label, count], i) => ({ label, count, color: palette[i % palette.length] }))
}

function ReportsView({ complaints, attendance, zones, agencies }: any) {
  const total = complaints.length
  const done = complaints.filter(isDone).length
  const pending = total - done
  const inProgress = complaints.filter((c: any) => c.status === 'IN_PROGRESS').length
  const todayAtt = (attendance || []).filter((r: any) => new Date(r.marked_at || r.dateTime || r.timestamp).toDateString() === new Date().toDateString()).length
  const resolved = complaints.filter((c: any) => c.status === 'RESOLVED' || c.status === 'COMPLETED')
  const avgMin = resolved.length
    ? Math.round(resolved.reduce((s: number, c: any) => {
        const created = c.created_at ? new Date(c.created_at).getTime() : NaN
        const closed = c.resolved_at ? new Date(c.resolved_at).getTime() : NaN
        return s + (isNaN(created) || isNaN(closed) ? 0 : Math.max(0, closed - created))
      }, 0) / resolved.length / 60000)
    : null

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <View style={{ width: '48%' }}><StatCard label="Total Complaints" value={total} icon="chatbox-ellipses" color={colors.primary} /></View>
        <View style={{ width: '48%' }}><StatCard label="Pending" value={pending} icon="time" color={colors.warning} /></View>
        <View style={{ width: '48%' }}><StatCard label="In Progress" value={inProgress} icon="sync" color={colors.info} /></View>
        <View style={{ width: '48%' }}><StatCard label="Completed" value={done} icon="checkmark-done" color={colors.success} /></View>
        <View style={{ width: '48%' }}><StatCard label="Resolution Rate" value={total ? `${Math.round((done / total) * 100)}%` : '—'} icon="stats-chart" color={colors.accent} /></View>
        <View style={{ width: '48%' }}><StatCard label="Avg Resolution" value={avgMin != null ? `${avgMin}m` : '—'} icon="timer" color={colors.tealDeep} /></View>
        <View style={{ width: '48%' }}><StatCard label="Today's Attendance" value={todayAtt} icon="calendar" color={colors.success} /></View>
        <View style={{ width: '48%' }}><StatCard label="Attendance Records" value={(attendance || []).length} icon="people" color={colors.info} /></View>
      </View>

      <Breakdown title="Complaints by Status" rows={[
        { label: 'Pending', count: complaints.filter((c: any) => c.status === 'PENDING').length, color: colors.warning },
        { label: 'In Progress', count: inProgress, color: colors.info },
        { label: 'Resolved', count: complaints.filter((c: any) => c.status === 'RESOLVED').length, color: colors.success },
        { label: 'Completed', count: complaints.filter((c: any) => c.status === 'COMPLETED').length, color: colors.primary },
      ]} />
      <Breakdown title="By Service" rows={groupCount(complaints, (c) => c.service || c.complaint_type)} />
      <Breakdown title="By Zone" rows={groupCount(complaints, (c) => c.zone)} />
      <Breakdown title="By Agency" rows={groupCount(complaints, (c) => c.agency_name)} />
      <Breakdown title="By Priority" rows={groupCount(complaints, (c) => c.priority || 'MEDIUM')} />
      <Text style={styles.footnote}>{zones?.length || 0} zones · {agencies?.length || 0} agencies · {attendance?.length || 0} attendance records</Text>
    </>
  )
}

/* ---------------- QR Manager ---------------- */

const QR_SIZE_OPTIONS = [128, 180, 220]
const QR_FG_PRESETS = ['#0b3c4a', '#111827', '#0f766e', '#4f46e5', '#b91c1c']
const QR_BG_PRESETS = ['#ffffff', '#f8fafc', '#e8f8ef', '#fff7ed']

function qrPayload(item: any): string {
  if (item.type === 'complaint') {
    const p = new URLSearchParams()
    if (item.zone) p.set('zone', item.zone)
    const agId = item.agency_id ?? item.agencyId
    const agName = item.agency_name ?? item.agencyName
    if (agId) p.set('agencyId', String(agId))
    if (agName) p.set('agency', agName)
    const qs = p.toString()
    return `${API_BASE}/raise-complaint${qs ? `?${qs}` : ''}`
  }
  return item.url || `${API_BASE}/raise-complaint`
}

function QrManager({ zones, agencies, showToast, onChanged }: any) {
  const [records, setRecords] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Status')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [f, setF] = useState<any>({})
  const [saving, setSaving] = useState(false)
  const [zonePicker, setZonePicker] = useState(false)
  const [agencyPicker, setAgencyPicker] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await api.get('/api/qrcodes').catch(() => ({ codes: [] }))
      setRecords(d.codes || [])
    } catch {} finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const items = [
    ...(zones || []).filter((z: any) => z.status !== 'Inactive').map((z: any) => ({
      id: `zone:${z.name}`, title: z.name, type: 'complaint', zone: z.name,
      fgColor: '#0b3c4a', bgColor: '#ffffff', size: 220, status: 'Active', system: true,
    })),
    ...records.map((r: any) => ({ ...r, id: String(r.id), system: false })),
  ]

  const q = search.trim().toLowerCase()
  const filtered = items.filter((i: any) => {
    const mq = !q || [i.title, i.zone || '', i.url || '', i.type].some((v: any) => String(v).toLowerCase().includes(q))
    const ms = statusFilter === 'All Status' || i.status === statusFilter
    return mq && ms
  })

  const openForm = (item?: any) => {
    setEditing(item || null)
    setF(item ? {
      title: item.title || '', type: item.type || 'complaint', zone: item.zone || '',
      url: item.url || '', agencyId: item.agency_id ?? item.agencyId ?? null, agencyName: (item.agency_name ?? item.agencyName) || '',
      fgColor: item.fg_color || item.fgColor || '#0b3c4a',
      bgColor: item.bg_color || item.bgColor || '#ffffff', size: item.size || 220, status: item.status || 'Active',
    } : { title: '', type: 'complaint', zone: '', url: '', agencyId: null, agencyName: '', fgColor: '#0b3c4a', bgColor: '#ffffff', size: 220, status: 'Active' })
    setFormOpen(true)
  }

  const save = async () => {
    if (!f.title?.trim()) { showToast('Title is required', 'error'); return }
    if (f.type === 'complaint' && !f.zone) { showToast('Zone is required for complaint QR', 'error'); return }
    setSaving(true)
    try {
      const ag = (agencies || []).find((a: any) => a.id === f.agencyId)
      await api.post('/api/qrcodes', { ...(editing ? { id: Number(editing.id) } : {}), ...f, agencyName: ag?.name || f.agencyName || '' })
      showToast(editing ? 'QR updated' : 'QR created')
      setFormOpen(false); load(); onChanged?.()
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
    setSaving(false)
  }

  const toggleStatus = async (item: any) => {
    try {
      await api.post('/api/qrcodes', {
        id: Number(item.id), title: item.title, type: item.type, zone: item.zone,
        url: item.url, agencyId: item.agency_id ?? item.agencyId ?? null, agencyName: item.agency_name ?? item.agencyName ?? '',
        fgColor: item.fg_color || item.fgColor, bgColor: item.bg_color || item.bgColor,
        size: item.size, status: item.status === 'Active' ? 'Inactive' : 'Active',
      })
      load()
    } catch (e: any) { showToast(e.message || 'Update failed', 'error') }
  }

  const remove = (item: any) => {
    Alert.alert('Delete QR', `Delete "${item.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await api.del('/api/qrcodes', { id: Number(item.id) }); showToast('QR deleted', 'info'); load(); onChanged?.() }
        catch (e: any) { showToast(e.message || 'Delete failed', 'error') }
      } },
    ])
  }

  if (loading) return <Text style={styles.itemSub}>Loading…</Text>

  const customCount = records.length
  const complaintCount = items.filter((i: any) => i.type === 'complaint').length
  const activeCount = items.filter((i: any) => i.status === 'Active').length

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: spacing.md }}>
        <View style={{ width: '48%' }}><StatCard label="Total QRs" value={items.length} icon="qr-code" color={colors.primary} /></View>
        <View style={{ width: '48%' }}><StatCard label="Complaint" value={complaintCount} icon="chatbox" color={colors.tealDeep} /></View>
        <View style={{ width: '48%' }}><StatCard label="Custom" value={customCount} icon="link" color={colors.info} /></View>
        <View style={{ width: '48%' }}><StatCard label="Active" value={activeCount} icon="checkmark-circle" color={colors.success} /></View>
      </View>

      <View style={styles.searchRow}>
        <View style={[styles.inputWrap, { flex: 1 }]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search QR codes..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
        </View>
        <Button title="Generate" icon="add" onPress={() => openForm()} style={{ width: 96, height: 42 }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
        {['All Status', 'Active', 'Inactive'].map((s) => (
          <TouchableOpacity key={s} onPress={() => setStatusFilter(s)} style={[styles.filterChip, statusFilter === s && styles.filterChipActive]}>
            <Text style={[styles.filterText, statusFilter === s && { color: '#fff' }]}>{s === 'All Status' ? 'All' : s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {filtered.map((item: any) => (
          <Card key={item.id} style={{ width: '48%', alignItems: 'center', paddingVertical: spacing.md, marginBottom: spacing.md }}>
            <View style={{ backgroundColor: item.bgColor || '#fff', padding: 6, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}>
              <QRCode value={qrPayload(item)} size={96} color={item.fgColor || '#0b3c4a'} backgroundColor={item.bgColor || '#ffffff'} />
            </View>
            <Text style={[styles.itemTitle, { marginTop: 8, textAlign: 'center' }]} numberOfLines={1}>{item.title}</Text>
            <View style={{ flexDirection: 'row', gap: 4, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Badge text={item.type === 'complaint' ? 'Complaint' : 'Custom'} color={item.type === 'complaint' ? colors.tealDeep : colors.info} />
              {item.system && <Badge text="Auto" color={colors.textMuted} />}
              {!item.system && (item.agency_name || item.agencyName) ? <Badge text={item.agency_name || item.agencyName} color={colors.info} /> : null}
              <Badge text={item.status === 'Active' ? 'Active' : 'Inactive'} color={item.status === 'Active' ? colors.success : colors.textMuted} />
            </View>
            <Text style={[styles.itemDate, { fontSize: 9 }]} numberOfLines={1}>{qrPayload(item)}</Text>
            {!item.system && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity onPress={() => toggleStatus(item)}>
                  <Text style={[styles.editLink, { color: colors.warning }]}>{item.status === 'Active' ? 'Deactivate' : 'Activate'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => openForm(item)}><Text style={styles.editLink}>Edit</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => remove(item)}><Text style={[styles.editLink, { color: colors.danger }]}>Delete</Text></TouchableOpacity>
              </View>
            )}
          </Card>
        ))}
      </View>
      {!filtered.length && <EmptyState icon="qr-code-outline" title="No QR codes found" />}

      <AppModal visible={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit QR Code' : 'Generate QR Code'}>
        <Input label="Title *" value={f.title || ''} onChangeText={(v) => setF({ ...f, title: v })} placeholder="e.g. Main Hall Entry" />
        <Text style={styles.label}>Type</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
          {(['complaint', 'custom'] as const).map((t) => (
            <TouchableOpacity key={t} onPress={() => setF({ ...f, type: t })} style={[styles.chip, f.type === t && styles.chipActive]}>
              <Text style={[styles.chipText, f.type === t && { color: '#fff' }]}>{t === 'complaint' ? 'Complaint' : 'Custom URL'}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {f.type === 'complaint' ? (
          <>
            <View style={{ marginBottom: spacing.md }}>
              <Text style={styles.label}>Zone</Text>
              <TouchableOpacity onPress={() => setZonePicker(true)} style={styles.selectBox}>
                <Text style={{ color: f.zone ? colors.text : colors.textMuted, fontSize: 14 }}>{f.zone || 'Select zone'}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={{ marginBottom: spacing.md }}>
              <Text style={styles.label}>Assign Agency</Text>
              <TouchableOpacity onPress={() => setAgencyPicker(true)} style={styles.selectBox}>
                <Text style={{ color: f.agencyId ? colors.text : colors.textMuted, fontSize: 14 }}>{(agencies || []).find((a: any) => a.id === f.agencyId)?.name || 'Auto (by zone)'}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <Input label="URL" value={f.url || ''} onChangeText={(v) => setF({ ...f, url: v })} placeholder="https://..." />
        )}
        <Text style={styles.label}>QR Color</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
          {QR_FG_PRESETS.map((c) => (
            <TouchableOpacity key={c} onPress={() => setF({ ...f, fgColor: c })} style={[styles.colorDot, { backgroundColor: c, borderColor: f.fgColor === c ? colors.primary : colors.border }]} />
          ))}
        </View>
        <Text style={styles.label}>Background</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md, flexWrap: 'wrap' }}>
          {QR_BG_PRESETS.map((c) => (
            <TouchableOpacity key={c} onPress={() => setF({ ...f, bgColor: c })} style={[styles.colorDot, { backgroundColor: c, borderColor: f.bgColor === c ? colors.primary : colors.border }]} />
          ))}
        </View>
        <Text style={styles.label}>Size</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.lg }}>
          {QR_SIZE_OPTIONS.map((s) => (
            <TouchableOpacity key={s} onPress={() => setF({ ...f, size: s })} style={[styles.chip, f.size === s && styles.chipActive]}>
              <Text style={[styles.chipText, f.size === s && { color: '#fff' }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Button title={editing ? 'Save Changes' : 'Generate QR'} icon="qr-code" loading={saving} onPress={save} />

        <AppModal visible={zonePicker} onClose={() => setZonePicker(false)} title="Select Zone">
          <ScrollView style={{ maxHeight: 400 }}>
            {(zones || []).filter((z: any) => z.status !== 'Inactive').map((z: any) => (
              <TouchableOpacity key={z.id || z.name} onPress={() => { setF({ ...f, zone: z.name }); setZonePicker(false) }} style={styles.zoneRow}>
                <Text style={styles.itemTitle}>{z.name}</Text>
                {f.zone === z.name && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </AppModal>
        <AppModal visible={agencyPicker} onClose={() => setAgencyPicker(false)} title="Assign Agency">
          <ScrollView style={{ maxHeight: 400 }}>
            <TouchableOpacity onPress={() => { setF({ ...f, agencyId: null, agencyName: '' }); setAgencyPicker(false) }} style={styles.zoneRow}>
              <Text style={styles.itemTitle}>Auto (by zone)</Text>
              {!f.agencyId && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
            </TouchableOpacity>
            {(agencies || []).filter((a: any) => a.status !== 'Inactive').map((a: any) => (
              <TouchableOpacity key={a.id} onPress={() => { setF({ ...f, agencyId: a.id, agencyName: a.name }); setAgencyPicker(false) }} style={styles.zoneRow}>
                <Text style={styles.itemTitle}>{a.name}</Text>
                {f.agencyId === a.id && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </AppModal>
      </AppModal>
    </>
  )
}

/* ---------------- Escalation Settings ---------------- */

const DEFAULT_RULES = [
  { id: 1, level: 'Level 1', minutes: 30, escalateTo: 'Zone Supervisor', priority: 'MEDIUM', active: true },
  { id: 2, level: 'Level 2', minutes: 60, escalateTo: 'ITPO Manager', priority: 'HIGH', active: true },
  { id: 3, level: 'Level 3', minutes: 120, escalateTo: 'ITPO Director', priority: 'CRITICAL', active: true },
]
const ESC_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

function EscalationSettings({ showToast }: any) {
  const [rules, setRules] = useState<any[]>(DEFAULT_RULES)
  const [loading, setLoading] = useState(true)
  const [dirty, setDirty] = useState(false)
  const [editRule, setEditRule] = useState<any>(null)
  const [er, setEr] = useState<any>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get('/api/settings?key=escalation_rules').then((d) => {
      if (Array.isArray(d.value) && d.value.length) setRules(d.value)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const update = (id: any, patch: any) => { setRules((p) => p.map((r) => r.id === id ? { ...r, ...patch } : r)); setDirty(true) }
  const removeRule = (r: any) => {
    Alert.alert('Delete Rule', `Delete ${r.level}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { setRules((p) => p.filter((x) => x.id !== r.id)); setDirty(true) } },
    ])
  }
  const openEdit = (r?: any) => {
    setEr(r ? { ...r } : { id: Date.now(), level: `Level ${rules.length + 1}`, minutes: 60, escalateTo: '', priority: 'MEDIUM', active: true })
    setEditRule(r || 'new')
  }
  const saveRule = () => {
    if (!er.level?.trim() || !er.escalateTo?.trim()) { showToast('Level and escalate-to are required', 'error'); return }
    const rule = { ...er, minutes: Number(er.minutes) || 0 }
    setRules((p) => editRule === 'new' ? [...p, rule] : p.map((r) => r.id === rule.id ? rule : r))
    setDirty(true); setEditRule(null)
  }
  const saveAll = async () => {
    setSaving(true)
    try {
      await api.patch('/api/settings', { key: 'escalation_rules', value: rules })
      showToast('Escalation rules saved'); setDirty(false)
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
    setSaving(false)
  }

  if (loading) return <Text style={styles.itemSub}>Loading…</Text>

  return (
    <>
      <Text style={styles.sectionTitle}>Auto-Escalation Rules</Text>
      <Text style={styles.itemSub}>Complaints auto-escalate when unresolved past the configured time.</Text>
      {rules.map((r: any, i: number) => (
        <Card key={r.id} style={{ marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{r.level || `Level ${i + 1}`}</Text>
              <Text style={styles.itemSub}>Escalate after {r.minutes} min</Text>
            </View>
            <Badge text={r.active ? 'Active' : 'Inactive'} color={r.active ? colors.success : colors.textMuted} />
          </View>
          <View style={{ backgroundColor: colors.bg, borderRadius: 8, padding: spacing.sm, marginTop: spacing.sm }}>
            <Text style={styles.itemSub}><Text style={{ fontWeight: '700' }}>Escalate to: </Text>{r.escalateTo || '—'}</Text>
            <Text style={styles.itemSub}><Text style={{ fontWeight: '700' }}>Priority: </Text>{r.priority || 'MEDIUM'}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: spacing.sm }}>
            <TouchableOpacity onPress={() => openEdit(r)}><Text style={styles.editLink}>Edit</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => update(r.id, { active: !r.active })}><Text style={styles.editLink}>{r.active ? 'Disable' : 'Enable'}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => removeRule(r)}><Text style={[styles.editLink, { color: colors.danger }]}>Delete</Text></TouchableOpacity>
          </View>
        </Card>
      ))}
      {!rules.length && <EmptyState icon="git-network-outline" title="No escalation rules" />}
      <Button title="Add Rule" icon="add" variant="outline" onPress={() => openEdit()} style={{ marginBottom: spacing.md }} />
      {dirty && <Button title="Save Rules" icon="save" loading={saving} onPress={saveAll} />}

      <AppModal visible={!!editRule} onClose={() => setEditRule(null)} title={editRule === 'new' ? 'Add Rule' : 'Edit Rule'}>
        <Input label="Level Name" value={er.level || ''} onChangeText={(v) => setEr({ ...er, level: v })} placeholder="e.g. Level 1" />
        <Input label="Escalate After (minutes)" value={String(er.minutes ?? '')} onChangeText={(v) => setEr({ ...er, minutes: v.replace(/\D/g, '') })} placeholder="30" keyboardType="number-pad" />
        <Input label="Escalate To" value={er.escalateTo || ''} onChangeText={(v) => setEr({ ...er, escalateTo: v })} placeholder="e.g. Zone Supervisor" />
        <Text style={styles.label}>Priority</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.lg, flexWrap: 'wrap' }}>
          {ESC_PRIORITIES.map((p) => (
            <TouchableOpacity key={p} onPress={() => setEr({ ...er, priority: p })} style={[styles.chip, er.priority === p && { backgroundColor: p === 'CRITICAL' || p === 'HIGH' ? colors.danger : p === 'MEDIUM' ? colors.warning : colors.info }]}>
              <Text style={[styles.chipText, er.priority === p && { color: '#fff' }]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Button title="Save Rule" icon="checkmark" onPress={saveRule} />
      </AppModal>
    </>
  )
}

/* ---------------- Master Data (Categories & Areas) ---------------- */

function MasterData({ zones, showToast, onChanged }: any) {
  const [sub, setSub] = useState<'categories' | 'areas'>('categories')
  const [categories, setCategories] = useState<any[]>([])
  const [areas, setAreas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<any>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const [c, a] = await Promise.all([
      api.get('/api/categories').catch(() => ({ categories: [] })),
      api.get('/api/areas').catch(() => ({ areas: [] })),
    ])
    setCategories(c.categories || []); setAreas(a.areas || [])
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const openNew = () => setForm(sub === 'categories'
    ? { name: '', description: '', status: 'Active' }
    : { name: '', zone: '', type: '', status: 'Active' })
  const openEdit = (item: any) => setForm({ ...item })

  const save = async () => {
    if (!form.name?.trim()) { showToast('Name is required', 'error'); return }
    setSaving(true)
    try {
      const path = sub === 'categories' ? '/api/categories' : '/api/areas'
      if (form.id) await api.patch(path, form); else await api.post(path, form)
      showToast(sub === 'categories' ? 'Category saved' : 'Area saved')
      setForm(null); load(); onChanged?.()
    } catch (e: any) { showToast(e.message || 'Save failed', 'error') }
    setSaving(false)
  }

  const remove = (item: any) => {
    const path = sub === 'categories' ? '/api/categories' : '/api/areas'
    Alert.alert('Delete', `Delete "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await api.del(path, { id: item.id }); showToast('Deleted', 'info'); load(); onChanged?.() }
        catch (e: any) { showToast(e.message || 'Delete failed', 'error') }
      } },
    ])
  }

  if (loading) return <Text style={styles.itemSub}>Loading…</Text>
  const items = sub === 'categories' ? categories : areas

  return (
    <>
      <View style={styles.segRow}>
        {(['categories', 'areas'] as const).map((s) => (
          <TouchableOpacity key={s} onPress={() => setSub(s)} style={[styles.segBtn, sub === s && styles.segBtnActive]}>
            <Text style={[styles.segText, sub === s && { color: '#fff' }]}>{s === 'categories' ? `Categories (${categories.length})` : `Areas (${areas.length})`}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Button title={sub === 'categories' ? 'Add Category' : 'Add Area'} icon="add" variant="outline" onPress={openNew} style={{ marginBottom: spacing.md }} />
      {items.map((item: any) => (
        <Card key={item.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm }}>
          <View style={styles.zoneIcon}><Ionicons name={sub === 'categories' ? 'pricetag' : 'location'} size={18} color={colors.primary} /></View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={styles.itemTitle}>{item.name}</Text>
            <Text style={styles.itemSub}>
              {sub === 'categories'
                ? (item.description || '—')
                : `${item.zone || '—'}${item.type ? ` • ${item.type}` : ''}`}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <Badge text={item.status === 'Active' ? 'Active' : 'Inactive'} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => openEdit(item)}><Text style={styles.editLink}>Edit</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => remove(item)}><Text style={[styles.editLink, { color: colors.danger }]}>Delete</Text></TouchableOpacity>
            </View>
          </View>
        </Card>
      ))}
      {!items.length && <EmptyState icon="albums-outline" title={sub === 'categories' ? 'No categories' : 'No areas'} />}
      <Text style={styles.footnote}>Zones, agencies, officials and staff are managed under the Directory and Zones tabs.</Text>

      <AppModal visible={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit' : sub === 'categories' ? 'Add Category' : 'Add Area'}>
        <Input label="Name *" value={form?.name || ''} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Name" />
        {sub === 'categories' ? (
          <Input label="Description" value={form?.description || ''} onChangeText={(v) => setForm({ ...form, description: v })} placeholder="Optional description" />
        ) : (
          <>
            <Input label="Zone" value={form?.zone || ''} onChangeText={(v) => setForm({ ...form, zone: v })} placeholder="e.g. Hall 1" />
            <Input label="Type" value={form?.type || ''} onChangeText={(v) => setForm({ ...form, type: v })} placeholder="e.g. Floor, Wing, Room" />
          </>
        )}
        <Text style={styles.label}>Status</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.lg }}>
          {['Active', 'Inactive'].map((s) => (
            <TouchableOpacity key={s} onPress={() => setForm({ ...form, status: s })} style={[styles.chip, form?.status === s && styles.chipActive]}>
              <Text style={[styles.chipText, form?.status === s && { color: '#fff' }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Button title="Save" icon="checkmark" loading={saving} onPress={save} />
      </AppModal>
    </>
  )
}

/* ---------------- Housekeeping Ranking ---------------- */

function RankingView({ complaints, agencies }: any) {
  const rows = (agencies || []).map((a: any) => {
    const mine = complaints.filter((c: any) => c.agency_id === a.id || (c.agency_name || '') === a.name)
    const closed = mine.filter(isDone).length
    return {
      id: a.id, name: a.name,
      assigned: mine.length, closed,
      rate: mine.length ? Math.round((closed / mine.length) * 100) : 0,
    }
  }).sort((x: any, y: any) => y.closed - x.closed || y.rate - x.rate)

  return (
    <>
      <Text style={styles.sectionTitle}>Agency Ranking</Text>
      <Text style={styles.itemSub}>Ranked by complaints closed, then resolution rate.</Text>
      {rows.map((r: any, i: number) => (
        <Card key={r.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm }}>
          <View style={[styles.rankBadge, i === 0 && { backgroundColor: colors.warning }]}>
            <Text style={styles.rankText}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={styles.itemTitle}>{r.name}</Text>
            <Text style={styles.itemSub}>{r.assigned} assigned • {r.closed} closed • {r.rate}% resolved</Text>
          </View>
          <Text style={[styles.itemTitle, { color: i === 0 ? colors.warning : colors.primary }]}>{r.closed}</Text>
        </Card>
      ))}
      {!rows.length && <EmptyState icon="trophy-outline" title="No agencies" />}
    </>
  )
}

/* ---------------- ITPO Performance ---------------- */

function PerformanceView({ complaints, officials }: any) {
  const rows = (officials || []).map((o: any) => {
    const mine = complaints.filter((c: any) =>
      c.assigned_official_id === o.id || (c.official_name || '') === o.name || (o.name && (c.reporter_name || '') === o.name))
    const closed = mine.filter(isDone).length
    return {
      id: o.id, name: o.name, designation: o.designation,
      assigned: mine.length, closed,
      rate: mine.length ? Math.round((closed / mine.length) * 100) : 0,
      active: o.status === 'Active',
    }
  }).sort((x: any, y: any) => y.closed - x.closed || y.rate - x.rate)

  const totalAssigned = rows.reduce((s: number, r: any) => s + r.assigned, 0)
  const totalClosed = rows.reduce((s: number, r: any) => s + r.closed, 0)
  const rate = totalAssigned ? Math.round((totalClosed / totalAssigned) * 100) : 0

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: spacing.md }}>
        <View style={{ width: '48%' }}><StatCard label="Assigned" value={totalAssigned} icon="clipboard" color={colors.primary} /></View>
        <View style={{ width: '48%' }}><StatCard label="Resolved" value={totalClosed} icon="checkmark-done" color={colors.success} /></View>
        <View style={{ width: '48%' }}><StatCard label="Resolution Rate" value={`${rate}%`} icon="stats-chart" color={colors.accent} /></View>
        <View style={{ width: '48%' }}><StatCard label="Officials" value={rows.length} icon="id-card" color={colors.info} /></View>
      </View>
      <Text style={styles.sectionTitle}>Official Leaderboard</Text>
      {rows.map((r: any, i: number) => (
        <Card key={r.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm }}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(r.name || '?')[0]}</Text></View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={styles.itemTitle}>{i + 1}. {r.name}</Text>
            <Text style={styles.itemSub}>{r.designation || 'Official'} • {r.assigned} assigned • {r.closed} resolved</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.itemTitle, { color: colors.success }]}>{r.rate}%</Text>
            <Badge text={r.active ? 'Active' : 'Inactive'} />
          </View>
        </Card>
      ))}
      {!rows.length && <EmptyState icon="id-card-outline" title="No officials" />}
    </>
  )
}

/* ---------------- Activity Logs ---------------- */

function ActivityView() {
  const [logs, setLogs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [actorFilter, setActorFilter] = useState('All')

  useEffect(() => {
    api.get('/api/activity').then((d) => setLogs(d.logs || d.activity || [])).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const actors = Array.from(new Set(logs.map((l: any) => l.actor).filter(Boolean))).sort() as string[]
  const q = search.trim().toLowerCase()
  const filtered = logs.filter((l: any) => {
    const mq = !q || [l.actor, l.action, l.details, l.entity_type, l.timestamp].some((v) => String(v || '').toLowerCase().includes(q))
    const ma = actorFilter === 'All' || l.actor === actorFilter
    return mq && ma
  })

  if (loading) return <Text style={styles.itemSub}>Loading…</Text>

  return (
    <>
      <View style={styles.searchRow}>
        <View style={[styles.inputWrap, { flex: 1 }]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search activity..." placeholderTextColor={colors.textMuted} style={styles.searchInput} />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
        {['All', ...actors.slice(0, 10)].map((a) => (
          <TouchableOpacity key={a} onPress={() => setActorFilter(a)} style={[styles.filterChip, actorFilter === a && styles.filterChipActive]}>
            <Text style={[styles.filterText, actorFilter === a && { color: '#fff' }]}>{a}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={styles.sectionTitle}>Activity ({filtered.length})</Text>
      {filtered.slice(0, 200).map((l: any, i: number) => (
        <Card key={l.id || i} style={{ marginBottom: spacing.sm, paddingVertical: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.itemTitle}>{l.action}</Text>
            <Badge text={l.role || 'System'} />
          </View>
          <Text style={styles.itemSub}>{l.actor}{l.entity_type ? ` • ${l.entity_type}` : ''}{l.entity_id ? ` #${l.entity_id}` : ''}</Text>
          {!!l.details && <Text style={styles.itemSub}>{l.details}</Text>}
          <Text style={styles.itemDate}>{l.timestamp ? new Date(l.timestamp).toLocaleString('en-IN') : ''}</Text>
        </Card>
      ))}
      {!filtered.length && <EmptyState icon="list-outline" title="No activity found" />}
    </>
  )
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: spacing.sm, marginTop: spacing.xs },
  toolCard: {
    width: '48%', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: colors.border,
    padding: spacing.md, marginBottom: spacing.md, alignItems: 'center',
  },
  toolIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  toolLabel: { fontSize: 13.5, fontWeight: '800', color: colors.text, textAlign: 'center' },
  toolDesc: { fontSize: 10.5, color: colors.textMuted, textAlign: 'center', marginTop: 3 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  itemDate: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  footnote: { fontSize: 11, color: colors.textMuted, marginTop: spacing.sm, textAlign: 'center' },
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
  label: { fontSize: 12.5, fontWeight: '600', color: '#374151', marginBottom: 6 },
  selectBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, minHeight: 46, marginBottom: spacing.md },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  colorDot: { width: 34, height: 34, borderRadius: 17, borderWidth: 2 },
  zoneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  zoneIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  editLink: { fontSize: 11.5, fontWeight: '700', color: colors.primaryDark },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  rankBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  rankText: { color: '#fff', fontWeight: '800', fontSize: 14 },
})
