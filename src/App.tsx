import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import AppShell from '@/app/AppShell'
import { ModuleErrorBoundary } from '@/app/ModuleErrorBoundary'
import { MemberProvider } from '@/context/MemberContext'
import { queryClient } from '@/lib/queryClient'
import LoginPage from '@/pages/LoginPage'
import { useAuthStore } from '@/stores/useAuthStore'

const DashboardPage = lazy(() => import('@/pages/agro/DashboardPage'))
const AccountsPage = lazy(() => import('@/pages/agro/AccountsPage'))
const SavingsPage = lazy(() => import('@/pages/agro/SavingsPage'))
const LoansPage = lazy(() => import('@/pages/agro/LoansPage'))
const ReportsPage = lazy(() => import('@/pages/agro/ReportsPage'))
const SettingsPage = lazy(() => import('@/pages/agro/SettingsPage'))
const MembersPage = lazy(() => import('@/features/members/MembersPage'))
const MemberDetailPage = lazy(() => import('@/features/members/MemberDetailPage'))
const SecretariatPage = lazy(() => import('@/features/secretariat/SecretariatPage'))
const CreditAdminPage = lazy(() => import('@/features/credit/CreditAdminPage'))
const GerenciaPage = lazy(() => import('@/features/management/GerenciaPage'))

function BrandLoader({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={fullScreen ? 'app-loader is-fullscreen' : 'app-loader'} role="status" aria-live="polite">
      <span className="app-loader-mark" aria-hidden="true">
        <span className="app-loader-ring" />
      </span>
      <span>Cargando tu información…</span>
    </div>
  )
}

function RequireAuth({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const location = useLocation()
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    )
  }
  return <>{children}</>
}

function section(name: string, element: ReactNode) {
  return <ModuleErrorBoundary moduleName={name}>{element}</ModuleErrorBoundary>
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<BrandLoader fullScreen />}>
          <Routes>
            <Route path="/login" element={section('el acceso', <LoginPage />)} />

            <Route
              element={
                <RequireAuth>
                  <MemberProvider>
                    <AppShell />
                  </MemberProvider>
                </RequireAuth>
              }
            >
              <Route index element={section('el inicio', <DashboardPage />)} />
              {/* Panel Administrativo · Módulo 1: Registro, Validación y Expediente Digital de Socios */}
              <Route
                path="members"
                element={section(
                  'el padrón de socios',
                  <div className="admin-legacy">
                    <MembersPage />
                  </div>,
                )}
              />
              <Route
                path="members/:memberId"
                element={section(
                  'la ficha del socio',
                  <div className="admin-legacy">
                    <MemberDetailPage />
                  </div>,
                )}
              />
              {/* Panel Administrativo · Módulo de Secretaría: Reuniones, Asistencia, Multas y Hoja imprimible */}
              <Route
                path="secretaria"
                element={section(
                  'la secretaría',
                  <div className="admin-legacy">
                    <SecretariatPage />
                  </div>,
                )}
              />
              {/* Panel Administrativo · Módulo de Créditos: Solicitud de crédito → Comité → Gerencia/Desembolso + Catálogo */}
              <Route
                path="creditos"
                element={section(
                  'el módulo de créditos',
                  <div className="admin-legacy">
                    <CreditAdminPage />
                  </div>,
                )}
              />
              {/* Panel Administrativo · Módulo de Gerencia: Aprobaciones de Crédito, Convocatorias y Multas */}
              <Route
                path="gerencia"
                element={section(
                  'gerencia',
                  <div className="admin-legacy">
                    <GerenciaPage />
                  </div>,
                )}
              />
              <Route path="cuentas" element={section('mis cuentas', <AccountsPage />)} />
              <Route path="depositos" element={section('depósitos y ahorros', <SavingsPage />)} />
              <Route path="prestamos" element={section('préstamos y crédito', <LoansPage />)} />
              <Route path="reportes" element={section('reportes', <ReportsPage />)} />
              <Route path="configuracion" element={section('configuración', <SettingsPage />)} />

              {/* Compatibilidad con direcciones anteriores */}
              <Route path="secretariat" element={<Navigate to="/secretaria" replace />} />
              <Route path="savings" element={<Navigate to="/depositos" replace />} />
              <Route path="credit" element={<Navigate to="/prestamos" replace />} />
              <Route path="settings" element={<Navigate to="/configuracion" replace />} />
              <Route path="me" element={<Navigate to="/cuentas" replace />} />
              <Route path="cuenta" element={<Navigate to="/cuentas" replace />} />
              {/* Metas de Ahorro fue retirado del sistema */}
              <Route path="metas" element={<Navigate to="/" replace />} />
              <Route path="metas-ahorro" element={<Navigate to="/" replace />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
