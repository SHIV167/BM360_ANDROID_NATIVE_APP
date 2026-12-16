import { describe, it, expect } from '@jest/globals'
import {
  staffIdentifierMatch,
  pickStaffMatch,
  staffZones,
  resolveStaffRoleLabel,
} from '../staff'

describe('staffIdentifierMatch', () => {
  const staff = { username: '@sup_ajay', phone: '9572645765', email: 'Ajay@Test.com' }

  it('matches username exactly', () => {
    expect(staffIdentifierMatch(staff, '@sup_ajay')).toBe(true)
    expect(staffIdentifierMatch(staff, '@other')).toBe(false)
  })

  it('matches email case-insensitively', () => {
    expect(staffIdentifierMatch(staff, 'ajay@test.com')).toBe(true)
    expect(staffIdentifierMatch(staff, 'AJAY@TEST.COM')).toBe(true)
  })

  it('matches full phone digits', () => {
    expect(staffIdentifierMatch(staff, '9572645765')).toBe(true)
    expect(staffIdentifierMatch(staff, '+91 95726 45765')).toBe(true)
  })

  it('matches on last 10 digits', () => {
    expect(staffIdentifierMatch(staff, '919572645765')).toBe(true)
  })

  it('rejects empty identifier', () => {
    expect(staffIdentifierMatch(staff, '')).toBe(false)
    expect(staffIdentifierMatch(staff, null as any)).toBe(false)
  })
})

describe('pickStaffMatch', () => {
  const list = [
    { name: 'Field', role: 'Field Staff', phone: '9000000001' },
    { name: 'Sup', role: 'Supervisor', phone: '9000000001' },
    { name: 'Mgr', role: 'Manager', phone: '9000000001' },
  ]

  it('returns null when nothing matches', () => {
    expect(pickStaffMatch(list, '0000000000')).toBeNull()
  })

  it('prefers Manager over Supervisor over Field Staff', () => {
    expect(pickStaffMatch(list, '9000000001')?.name).toBe('Mgr')
    expect(pickStaffMatch(list.slice(0, 2), '9000000001')?.name).toBe('Sup')
    expect(pickStaffMatch([list[0]], '9000000001')?.name).toBe('Field')
  })

  it('matches via designation containing manager', () => {
    const l = [{ name: 'X', role: 'Staff', designation: 'Agency Manager', phone: '1' }]
    expect(pickStaffMatch(l, '1')?.name).toBe('X')
  })
})

describe('staffZones', () => {
  it('handles array zones', () => {
    expect(staffZones({ zones: ['Hall 1', ' Hall 2 ', ''] })).toEqual(['Hall 1', 'Hall 2'])
  })

  it('parses Postgres array literal', () => {
    expect(staffZones({ zones: '{Hall 1,Hall 2}' })).toEqual(['Hall 1', 'Hall 2'])
  })

  it('parses quoted Postgres literal', () => {
    expect(staffZones({ zones: '{"Hall 1","Zone, With Comma"}' })).toEqual(['Hall 1', 'Zone, With Comma'])
  })

  it('parses comma-separated text', () => {
    expect(staffZones({ zones: 'Hall 1, Hall 2' })).toEqual(['Hall 1', 'Hall 2'])
  })

  it('returns [] for empty/missing', () => {
    expect(staffZones({})).toEqual([])
    expect(staffZones({ zones: '' })).toEqual([])
    expect(staffZones(null)).toEqual([])
  })
})

describe('resolveStaffRoleLabel', () => {
  it('designation containing manager → Agency Manager', () => {
    expect(resolveStaffRoleLabel({ name: 'A', role: 'Staff', designation: 'Agency Manager' })).toBe('Agency Manager')
  })

  it('role exactly Manager → Agency Manager', () => {
    expect(resolveStaffRoleLabel({ name: 'A', role: 'Manager' })).toBe('Agency Manager')
  })

  it('agency contact_person name match → Agency Manager', () => {
    const st = { name: 'Boss Person', role: 'Field Staff', agency_id: 1 }
    const agencies = [{ id: 1, contact_person: 'boss person' }]
    expect(resolveStaffRoleLabel(st, agencies)).toBe('Agency Manager')
  })

  it('supervisor in role or designation → Agency Supervisor', () => {
    expect(resolveStaffRoleLabel({ name: 'S', role: 'Supervisor' })).toBe('Agency Supervisor')
    expect(resolveStaffRoleLabel({ name: 'S', role: 'Staff', designation: 'Housekeeping Supervisor' })).toBe('Agency Supervisor')
  })

  it('defaults to Field Staff', () => {
    expect(resolveStaffRoleLabel({ name: 'F', role: 'Field Staff' })).toBe('Field Staff')
  })
})
