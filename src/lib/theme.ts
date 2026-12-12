// BM360 theme — matches the web portal palette
export const colors = {
  primary: '#1B8F84',
  primaryDark: '#0F766E',
  primaryBg: '#E8F8F0',
  tealDark: '#0B3C4A',
  tealDeep: '#14586A',
  tealMid: '#0E4C5E',
  accent: '#14B8A6',
  bg: '#F4F8F7',
  card: '#FFFFFF',
  border: '#E5E7EB',
  text: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  success: '#16A34A',
  successBg: '#E8F8EF',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  info: '#2563EB',
  infoBg: '#EFF6FF',
  pending: '#0E7490',
  pendingBg: '#CFFAFE',
}

export const radius = { sm: 8, md: 12, lg: 16, xl: 20 }
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }

export const statusColors: Record<string, { bg: string; fg: string }> = {
  COMPLETED: { bg: colors.successBg, fg: colors.success },
  RESOLVED: { bg: colors.successBg, fg: colors.success },
  PENDING: { bg: colors.pendingBg, fg: colors.pending },
  IN_PROGRESS: { bg: colors.warningBg, fg: colors.warning },
  ACTIVE: { bg: colors.successBg, fg: colors.success },
  INACTIVE: { bg: colors.dangerBg, fg: colors.danger },
  HIGH: { bg: colors.dangerBg, fg: colors.danger },
  MEDIUM: { bg: colors.warningBg, fg: colors.warning },
  LOW: { bg: colors.infoBg, fg: colors.info },
}
