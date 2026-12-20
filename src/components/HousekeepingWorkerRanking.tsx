import React, { useState, useEffect } from 'react'
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, RefreshControl,
} from 'react-native'
import { colors, spacing } from '../lib/theme'
import { Ionicons } from '@expo/vector-icons'
import { Card, EmptyState } from './ui'
import { api } from '../lib/api'
import { showToast as showAppToast } from '../lib/toastConfig'

interface HousekeepingWorkerRankingProps {
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void
}

export function HousekeepingWorkerRanking({ showToast: propShowToast }: HousekeepingWorkerRankingProps) {
  const [loading, setLoading] = useState(true)
  
  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (propShowToast) {
      propShowToast(msg, type)
    } else {
      showAppToast(msg, type)
    }
  }
  const [refreshing, setRefreshing] = useState(false)
  const [showScoringRules, setShowScoringRules] = useState(true)
  const [activeTab, setActiveTab] = useState<'daily' | 'register'>('daily')
  const [viewTab, setViewTab] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [eligibilityFilter, setEligibilityFilter] = useState('eligible')
  const [searchQuery, setSearchQuery] = useState('')
  
  // Mock data - in production, this would come from API
  const [summary, setSummary] = useState({
    eligibleWorkers: 0,
    notEligible: 0,
    resolved: 0,
    attended: 0,
    avgTime: 0,
    pending: 0,
    exempted: 0,
  })
  
  const [workers, setWorkers] = useState<any[]>([])

  const loadData = async () => {
    try {
      setLoading(true)
      // Try to fetch from API
      try {
        const data = await api.get('/api/housekeeping-ranking', true)
        if (data && data.summary && data.workers) {
          setSummary(data.summary)
          setWorkers(data.workers)
          return
        }
      } catch {
        // Fall back to mock data if API fails
        console.log('API not available, using mock data')
      }
      
      // Mock data for demo
      setSummary({
        eligibleWorkers: 12,
        notEligible: 3,
        resolved: 45,
        attended: 48,
        avgTime: 18.5,
        pending: 3,
        exempted: 1,
      })
      
      setWorkers([
        { id: 1, name: 'Ramesh Kumar', zone: 'Admin Building', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 8, attended: 8, avgTime: 12.5, pending: 0, score: 120, eligible: true },
        { id: 2, name: 'Suresh Singh', zone: 'Admin Building', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 7, attended: 8, avgTime: 15.2, pending: 1, score: 108, eligible: true },
        { id: 3, name: 'Mohan Lal', zone: 'Admin Building', shift: 'Evening', supervisor: 'Amit Verma', resolved: 6, attended: 7, avgTime: 18.8, pending: 1, score: 98, eligible: true },
        { id: 4, name: 'Rajesh Yadav', zone: 'Conference Hall', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 6, attended: 6, avgTime: 22.1, pending: 0, score: 90, eligible: true },
        { id: 5, name: 'Sunil Kumar', zone: 'Conference Hall', shift: 'Evening', supervisor: 'Amit Verma', resolved: 5, attended: 6, avgTime: 25.4, pending: 1, score: 82, eligible: true },
        { id: 6, name: 'Vijay Singh', zone: 'Parking Area', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 5, attended: 5, avgTime: 28.3, pending: 0, score: 75, eligible: true },
        { id: 7, name: 'Dinesh Kumar', zone: 'Parking Area', shift: 'Evening', supervisor: 'Amit Verma', resolved: 4, attended: 5, avgTime: 31.2, pending: 1, score: 68, eligible: true },
        { id: 8, name: 'Prakash Das', zone: 'Lobby Area', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 4, attended: 5, avgTime: 19.6, pending: 1, score: 66, eligible: true },
        { id: 9, name: 'Brijesh Kumar', zone: 'Lobby Area', shift: 'Evening', supervisor: 'Amit Verma', resolved: 3, attended: 5, avgTime: 26.8, pending: 2, score: 55, eligible: true },
        { id: 10, name: 'Amit Sharma', zone: 'Restrooms', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 3, attended: 4, avgTime: 22.4, pending: 1, score: 52, eligible: true },
        { id: 11, name: 'Vikram Singh', zone: 'Restrooms', shift: 'Evening', supervisor: 'Amit Verma', resolved: 2, attended: 4, avgTime: 29.1, pending: 2, score: 45, eligible: true },
        { id: 12, name: 'Deepak Kumar', zone: 'Common Areas', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 2, attended: 4, avgTime: 34.5, pending: 2, score: 40, eligible: true },
        { id: 13, name: 'Rahul Verma', zone: 'Common Areas', shift: 'Evening', supervisor: 'Amit Verma', resolved: 1, attended: 3, avgTime: 38.2, pending: 2, score: 30, eligible: false },
        { id: 14, name: 'Sanjay Kumar', zone: 'Outdoor Area', shift: 'Morning', supervisor: 'Shiv Kumar', resolved: 1, attended: 2, avgTime: 42.1, pending: 1, score: 25, eligible: false },
        { id: 15, name: 'Vinod Singh', zone: 'Outdoor Area', shift: 'Evening', supervisor: 'Amit Verma', resolved: 0, attended: 2, avgTime: 0, pending: 2, score: 20, eligible: false },
      ])
    } catch {
      showToast?.('Failed to load ranking data', 'error')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    // Trigger data load on mount
    const initialize = async () => {
      await loadData()
    }
    initialize()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onRefresh = () => {
    setRefreshing(true)
    loadData()
  }

  const getTimeColor = (avgTime: number) => {
    if (avgTime <= 10) return '#22c55e' // Green - +5 bonus
    if (avgTime <= 20) return '#3b82f6' // Blue - +3 bonus
    if (avgTime <= 30) return '#f59e0b' // Orange - +1 bonus
    return '#ef4444' // Red - no bonus
  }

  const getTimeBonus = (avgTime: number) => {
    if (avgTime <= 10) return '+5'
    if (avgTime <= 20) return '+3'
    if (avgTime <= 30) return '+1'
    return '+0'
  }

  const filteredWorkers = workers.filter(w => {
    const matchesSearch = !searchQuery || 
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(w.id).includes(searchQuery) ||
      w.zone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.shift.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesEligibility = eligibilityFilter === 'all' || 
      (eligibilityFilter === 'eligible' && w.eligible) ||
      (eligibilityFilter === 'notEligible' && !w.eligible)
    
    return matchesSearch && matchesEligibility
  })

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading ranking data...</Text>
      </View>
    )
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Housekeeping Worker Performance & Ranking</Text>
        <Text style={styles.headerSubtitle}>
          Complaint Resolution • Response Time Bonus • Pending Complaint Accountability
        </Text>
        <Text style={styles.headerNote}>
          (Min. 5 Attended Complaints for Daily Ranking Eligibility)
        </Text>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity onPress={() => setShowScoringRules(!showScoringRules)} style={styles.actionButton}>
          <Ionicons name={showScoringRules ? 'eye-off' : 'eye'} size={18} color={colors.primary} />
          <Text style={styles.actionButtonText}>{showScoringRules ? 'Hide Scoring Rules' : 'Show Scoring Rules'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onRefresh} style={styles.actionButton}>
          <Ionicons name="refresh" size={18} color={colors.primary} />
          <Text style={styles.actionButtonText}>Refresh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="download" size={18} color={colors.primary} />
          <Text style={styles.actionButtonText}>Export Daily MIS</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          onPress={() => setActiveTab('daily')}
          style={[styles.tab, activeTab === 'daily' && styles.tabActive]}
        >
          <Text style={[styles.tabText, activeTab === 'daily' && styles.tabTextActive]}>
            Daily Worker Performance Ranking ({summary.eligibleWorkers})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('register')}
          style={[styles.tab, activeTab === 'register' && styles.tabActive]}
        >
          <Text style={[styles.tabText, activeTab === 'register' && styles.tabTextActive]}>
            Complaint Closure Register (0)
          </Text>
        </TouchableOpacity>
      </View>

      {/* View Tabs */}
      <View style={styles.viewTabs}>
        {(['daily', 'weekly', 'monthly'] as const).map((v) => (
          <TouchableOpacity
            key={v}
            onPress={() => setViewTab(v)}
            style={[styles.viewTab, viewTab === v && styles.viewTabActive]}
          >
            <Text style={[styles.viewTabText, viewTab === v && styles.viewTabTextActive]}>
              {v === 'daily' ? 'Daily Shift View' : v === 'weekly' ? 'Weekly View' : 'Monthly View'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Scoring Rules */}
      {showScoringRules && (
        <Card style={styles.scoringRulesCard}>
          <Text style={styles.scoringRuleTitle}>1. ELIGIBILITY & ATTENDANCE THRESHOLD</Text>
          <Text style={styles.scoringRuleText}>
            Minimum qualifying requirement: At least 5 attended complaints during the assigned shift/day. 
            Workers with fewer than 5 attended complaints are marked &ldquo;Not Eligible&rdquo; and excluded from rank order.
          </Text>
          
          <Text style={[styles.scoringRuleTitle, styles.scoringRuleTitleMargin]}>2. PER-COMPLAINT SCORING (10 BASE + TIME BONUS)</Text>
          <View style={styles.scoringRuleGrid}>
            <View style={styles.scoringRuleItem}>
              <Text style={styles.scoringRuleLabel}>≤10 min:</Text>
              <Text style={styles.scoringRuleValue}>+5 bonus = 15 pts</Text>
            </View>
            <View style={styles.scoringRuleItem}>
              <Text style={styles.scoringRuleLabel}>11-20 min:</Text>
              <Text style={styles.scoringRuleValue}>+3 bonus = 13 pts</Text>
            </View>
            <View style={styles.scoringRuleItem}>
              <Text style={styles.scoringRuleLabel}>21-30 min:</Text>
              <Text style={styles.scoringRuleValue}>+1 bonus = 11 pts</Text>
            </View>
            <View style={styles.scoringRuleItem}>
              <Text style={styles.scoringRuleLabel}>{'> 30 min:'}</Text>
              <Text style={styles.scoringRuleValue}>+0 bonus = 10 pts</Text>
            </View>
          </View>
          
          <Text style={[styles.scoringRuleTitle, styles.scoringRuleTitleMargin]}>3. PENDING PENALTY & TIE-BREAKERS</Text>
          <Text style={styles.scoringRuleText}>
            Formula: Daily Score = Resolved Points - (5 * Worker-Attributable Pending). 
            Approved exceptions (Unavailable Materials, Restricted Access, Complainant Unavailability, Supervisor Instructions) carry 0 penalty.
          </Text>
          <Text style={styles.scoringRuleText}>
            Tie-Breakers: 1) Resolved Count 2) Lowest Avg. Time 3) Lowest Pending.
          </Text>
        </Card>
      )}

      {/* Performance Summary Cards */}
      <View style={styles.summaryGrid}>
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Eligible Ranked Workers</Text>
          <Text style={styles.summaryValue}>{summary.eligibleWorkers}</Text>
          <Text style={styles.summarySub}>Attended ≥ 5 complaints ({summary.notEligible} Not Eligible)</Text>
        </Card>
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Resolved / Attended</Text>
          <Text style={styles.summaryValue}>{summary.resolved} / {summary.attended}</Text>
          <Text style={styles.summarySub}>Single-worker verified closure credit</Text>
        </Card>
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Avg. Resolution Time</Text>
          <Text style={styles.summaryValue}>{summary.avgTime.toFixed(1)} min</Text>
          <Text style={styles.summarySub}>Calculated complaint-by-complaint</Text>
        </Card>
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Pending Accountability</Text>
          <Text style={styles.summaryValue}>{summary.pending} (-{summary.pending * 5} pts)</Text>
          <Text style={styles.summarySub}>{summary.exempted} Exempted via Supervisor Exception</Text>
        </Card>
      </View>

      {/* Filter Section */}
      <Card style={styles.filterCard}>
        <Text style={styles.filterTitle}>Daily Housekeeping Worker Ranking MIS</Text>
        <Text style={styles.filterSubtitle}>
          Filter by shift date, agency, eligibility status (≥5 attended), or worker name/ID
        </Text>
        
        <View style={styles.filterRow}>
          <View style={styles.dateFilter}>
            <Text style={styles.dateLabel}>From</Text>
            <TextInput
              value={fromDate}
              onChangeText={setFromDate}
              placeholder="dd-mm-yyyy"
              placeholderTextColor={colors.textMuted}
              style={styles.dateInput}
            />
          </View>
          <View style={styles.dateFilter}>
            <Text style={styles.dateLabel}>To</Text>
            <TextInput
              value={toDate}
              onChangeText={setToDate}
              placeholder="dd-mm-yyyy"
              placeholderTextColor={colors.textMuted}
              style={styles.dateInput}
            />
          </View>
        </View>
        
        <View style={styles.eligibilityFilter}>
          <Text style={styles.eligibilityLabel}>Eligibility:</Text>
          <View style={styles.eligibilityButtons}>
            {[
              { key: 'eligible', label: 'Eligible Active Workers (With Complaints)' },
              { key: 'notEligible', label: 'Not Eligible (<5 Attended)' },
              { key: 'all', label: 'All Workers' },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setEligibilityFilter(opt.key)}
                style={[styles.eligibilityButton, eligibilityFilter === opt.key && styles.eligibilityButtonActive]}
              >
                <Text style={[styles.eligibilityButtonText, eligibilityFilter === opt.key && styles.eligibilityButtonTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search worker name, ID, zone, shift, supervisor..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
        </View>
        
        <TouchableOpacity style={styles.workerCountButton}>
          <Text style={styles.workerCountText}>{filteredWorkers.length} workers</Text>
        </TouchableOpacity>
        
        {/* Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#22c55e' }]} />
            <Text style={styles.legendText}>≤10m (+5)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#3b82f6' }]} />
            <Text style={styles.legendText}>11-20m (+3)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#f59e0b' }]} />
            <Text style={styles.legendText}>21-30m (+1)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#ef4444' }]} />
            <Text style={styles.legendText}>Pending (-5)</Text>
          </View>
        </View>
      </Card>

      {/* Worker Ranking Register */}
      <Card style={styles.registerCard}>
        <Text style={styles.registerTitle}>Daily Worker Performance Ranking Register</Text>
        <Text style={styles.registerSubtitle}>
          Sorted by Eligibility (≥5 Attended) → Daily Score → Resolved Count → Lowest Avg. Time → Lowest Pending
        </Text>
        
        {filteredWorkers.length === 0 ? (
          <EmptyState icon="people-outline" title="No workers found" />
        ) : (
          filteredWorkers.map((worker, index) => (
            <View key={worker.id} style={[styles.workerRow, index < filteredWorkers.length - 1 && styles.workerRowBorder]}>
              {/* Rank */}
              <View style={[styles.rankBadge, !worker.eligible && styles.rankBadgeNotEligible]}>
                <Text style={styles.rankText}>{worker.eligible ? index + 1 : 'NE'}</Text>
              </View>
              
              {/* Worker Info */}
              <View style={styles.workerInfo}>
                <Text style={styles.workerName}>{worker.name}</Text>
                <View style={styles.workerMeta}>
                  <Text style={styles.workerMetaText}>{worker.zone}</Text>
                  <Text style={styles.workerMetaText}>•</Text>
                  <Text style={styles.workerMetaText}>{worker.shift}</Text>
                  <Text style={styles.workerMetaText}>•</Text>
                  <Text style={styles.workerMetaText}>{worker.supervisor}</Text>
                </View>
              </View>
              
              {/* Stats */}
              <View style={styles.workerStats}>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Resolved</Text>
                  <Text style={styles.statValue}>{worker.resolved}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Attended</Text>
                  <Text style={styles.statValue}>{worker.attended}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Avg Time</Text>
                  <Text style={[styles.statValue, { color: getTimeColor(worker.avgTime) }]}>
                    {worker.avgTime.toFixed(1)}m
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Pending</Text>
                  <Text style={[styles.statValue, { color: worker.pending > 0 ? '#ef4444' : colors.success }]}>
                    {worker.pending}
                  </Text>
                </View>
              </View>
              
              {/* Score */}
              <View style={styles.scoreSection}>
                <Text style={styles.scoreLabel}>Score</Text>
                <Text style={styles.scoreValue}>{worker.score}</Text>
                <View style={[styles.timeBonus, { backgroundColor: getTimeColor(worker.avgTime) + '20' }]}>
                  <Text style={[styles.timeBonusText, { color: getTimeColor(worker.avgTime) }]}>
                    {getTimeBonus(worker.avgTime)}
                  </Text>
                </View>
              </View>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.textMuted,
  },
  header: {
    backgroundColor: '#0b3c4a',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
    marginBottom: spacing.sm,
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
  },
  headerNote: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.6)',
    fontStyle: 'italic',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
  },
  viewTabs: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: '#fff',
    gap: spacing.sm,
  },
  viewTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  viewTabActive: {
    backgroundColor: colors.primary,
  },
  viewTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  viewTabTextActive: {
    color: '#fff',
  },
  scoringRulesCard: {
    margin: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
    borderWidth: 1,
  },
  scoringRuleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400e',
    marginBottom: spacing.sm,
  },
  scoringRuleTitleMargin: {
    marginTop: spacing.md,
  },
  scoringRuleText: {
    fontSize: 12,
    color: '#78350f',
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  scoringRuleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  scoringRuleItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fffbeb',
    padding: spacing.sm,
    borderRadius: 8,
  },
  scoringRuleLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400e',
  },
  scoringRuleValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#b45309',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  summaryCard: {
    flex: 1,
    minWidth: '45%',
    padding: spacing.md,
    marginBottom: 0,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 2,
  },
  summarySub: {
    fontSize: 10,
    color: colors.textMuted,
  },
  filterCard: {
    margin: spacing.lg,
    marginBottom: spacing.md,
  },
  filterTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  filterSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  dateFilter: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  dateInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
  },
  eligibilityFilter: {
    marginBottom: spacing.md,
  },
  eligibilityLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  eligibilityButtons: {
    gap: spacing.sm,
  },
  eligibilityButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: colors.border,
  },
  eligibilityButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  eligibilityButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  eligibilityButtonTextActive: {
    color: '#fff',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    marginLeft: spacing.sm,
  },
  workerCountButton: {
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  workerCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  registerCard: {
    margin: spacing.lg,
    marginBottom: spacing.xl,
  },
  registerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  registerSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  workerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: '#fff',
  },
  workerRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  rankBadgeNotEligible: {
    backgroundColor: '#9ca3af',
  },
  rankText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fff',
  },
  workerInfo: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  workerName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  workerMeta: {
    flexDirection: 'row',
    gap: 4,
    flexWrap: 'wrap',
  },
  workerMetaText: {
    fontSize: 10,
    color: colors.textMuted,
  },
  workerStats: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginRight: spacing.md,
  },
  statItem: {
    alignItems: 'center',
    minWidth: 45,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  scoreSection: {
    alignItems: 'center',
    minWidth: 60,
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 2,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 4,
  },
  timeBonus: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  timeBonusText: {
    fontSize: 11,
    fontWeight: '700',
  },
})
