import React from 'react'
import { Redirect } from 'expo-router'
import { useAuth } from '../lib/auth'
import AdminDashboard from '../screens/AdminDashboard'
import AgencyDashboard from '../screens/AgencyDashboard'
import OfficialDashboard from '../screens/OfficialDashboard'
import ItpoDashboard from '../screens/ItpoDashboard'

export default function Dashboard() {
  const { session, loading } = useAuth()
  if (loading) return null
  if (!session) return <Redirect href="/login" />

  switch (session.role) {
    case 'Admin':
      return <AdminDashboard />
    case 'ITPO Official':
      return <OfficialDashboard />
    case 'Agency Manager':
    case 'Agency Supervisor':
    case 'Field Staff':
      return <AgencyDashboard />
    default:
      // ITPO Administrator / other portal roles
      return <ItpoDashboard />
  }
}
