// Staff identity matching + role resolution.
// Mirrors the web portal logic in agency-dashboard/page.tsx so native and web
// resolve the same staff record and role for a given login identifier.

export function staffIdentifierMatch(s: any, uid: string): boolean {
  const id = String(uid || '').trim()
  if (!id) return false
  // Web matches: username === uid || phone === uid || last10(phone) === last10(uid)
  if (s.username && String(s.username).trim() === id) return true
  if (s.email && String(s.email).trim().toLowerCase() === id.toLowerCase()) return true
  const sPhone = String(s.phone || '').replace(/\D/g, '')
  const uDigits = id.replace(/\D/g, '')
  if (sPhone && uDigits && (sPhone === uDigits || sPhone.slice(-10) === uDigits.slice(-10))) return true
  if (sPhone && String(s.phone || '').trim() === id) return true
  return false
}

// When multiple staff records share a login identifier, use the same priority
// as the web portal: Manager → Supervisor → others.
export function pickStaffMatch(staffList: any[], uid: string): any | null {
  const matches = (staffList || []).filter((s) => staffIdentifierMatch(s, uid))
  if (!matches.length) return null
  const rank = (s: any) =>
    (/manager/i.test(s.role || '') || /manager/i.test(s.designation || '') ? 0
      : /supervisor/i.test(s.role || '') || /supervisor/i.test(s.designation || '') ? 1 : 2)
  return [...matches].sort((a, b) => rank(a) - rank(b))[0]
}

export function staffZones(st: any): string[] {
  if (Array.isArray(st?.zones)) return st.zones.map((z: any) => String(z).trim()).filter(Boolean)
  const raw = String(st?.zones || '').trim()
  // Postgres array literal '{"Zone A","Zone, With Comma"}' — parse honoring quotes
  if (raw.startsWith('{') && raw.endsWith('}')) {
    const out: string[] = []
    let cur = ''
    let inQ = false
    for (const ch of raw.slice(1, -1)) {
      if (ch === '"') { inQ = !inQ; continue }
      if (ch === ',' && !inQ) { out.push(cur); cur = ''; continue }
      cur += ch
    }
    out.push(cur)
    return out.map((z) => z.trim()).filter(Boolean)
  }
  return raw.split(',').map((x: string) => x.trim().replace(/^"|"$/g, '')).filter(Boolean)
}

// Role label resolution identical to the web portal:
// designation containing "manager" or role exactly "Manager" → Agency Manager;
// agency contact_person name match → Agency Manager; supervisor in role/designation
// → Agency Supervisor; otherwise Field Staff.
export function resolveStaffRoleLabel(st: any, agencies: any[] = []): string {
  let isMgr = /manager/i.test(st.designation || '') || /^manager$/i.test(st.role || '')
  if (!isMgr && st.agency_id != null) {
    const ag = (agencies || []).find((a: any) => a.id === st.agency_id)
    if (ag?.contact_person && ag.contact_person.trim().toLowerCase() === String(st.name || '').trim().toLowerCase()) isMgr = true
  }
  if (isMgr) return 'Agency Manager'
  if (/supervisor/i.test(st.role || '') || /supervisor/i.test(st.designation || '')) return 'Agency Supervisor'
  return 'Field Staff'
}
