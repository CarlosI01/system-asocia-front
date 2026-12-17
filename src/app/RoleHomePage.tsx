import { lazy } from 'react'
import { useAuthStore } from '@/stores/useAuthStore'

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const MemberDetailPage = lazy(() => import('@/features/members/MemberDetailPage'))

const dashboardPermissions = [
  'members.manage',
  'treasury.read',
  'reports.view',
  'loans.read',
  'governance.read',
  'savings.collect',
  'insurance.collect',
  'fines.collect',
]

export default function RoleHomePage() {
  const canAny = useAuthStore((state) => state.canAny)
  return canAny(dashboardPermissions) ? <DashboardPage /> : <MemberDetailPage />
}
