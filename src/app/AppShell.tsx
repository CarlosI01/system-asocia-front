import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowDownToLine,
  Bell,
  Briefcase,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  HandCoins,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  RefreshCw,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { ModuleErrorBoundary } from '@/app/ModuleErrorBoundary'
import { FinanceUiProvider } from '@/context/FinanceUi'
import { useMember, type NotificationDto } from '@/context/MemberContext'
import { logout as apiLogout } from '@/features/auth/api'
import { apiClient } from '@/lib/apiClient'
import { formatDate, formatTodayLong, initials } from '@/lib/agroFormat'
import { useAuthStore } from '@/stores/useAuthStore'
import { cn } from '@/lib/utils'

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; end?: boolean }

const SECRETARIAT_NAV_PERMISSIONS = [
  'governance.read',
  'governance.manage',
  'meetings.create',
  'attendance.record',
  'fines.review',
  'fines.approve',
  'fines.collect',
  'fines.read',
] as const

const CREDIT_ADMIN_NAV_PERMISSIONS = [
  'loans.window',
  'loans.committee_approve',
  'loans.presidency_approve',
  'loans.disburse',
  'loans.policy',
] as const

const GERENCIA_NAV_PERMISSIONS = [
  'loans.presidency_approve',
  'loans.disburse',
] as const

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador general',
  treasurer: 'Tesorería',
  credit_committee: 'Comité de crédito',
  credit_officer: 'Oficial de crédito',
  auditor_contador: 'Auditoría contable',
  member: 'Socio',
  president: 'Presidencia',
  vice_president: 'Vicepresidencia',
  secretary: 'Secretaría',
}

function roleLabel(roles: string[]): string {
  if (roles.length === 0) return 'Usuario'
  return roles
    .map((role) => ROLE_LABELS[role] ?? role.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()))
    .join(' · ')
}

function memberStatusLabel(status: string): string {
  switch (status) {
    case 'active':
      return 'Activo'
    case 'pending':
      return 'Pendiente'
    case 'warning':
      return 'En advertencia'
    case 'suspended':
      return 'Suspendido'
    case 'withdrawn':
      return 'Retirado'
    default:
      return status
  }
}

function resolvePageTitle(pathname: string): string {
  if (pathname === '/') return 'Inicio'
  if (pathname === '/members') return 'Socios'
  if (pathname.startsWith('/members/')) return 'Ficha del socio'
  if (pathname.startsWith('/cuentas')) return 'Mis Cuentas'
  if (pathname.startsWith('/depositos')) return 'Depósitos / Ahorros'
  if (pathname.startsWith('/prestamos')) return 'Préstamos / Crédito'
  if (pathname.startsWith('/secretaria')) return 'Secretaría'
  if (pathname.startsWith('/creditos')) return 'Créditos'
  if (pathname.startsWith('/gerencia')) return 'Gerencia'
  if (pathname.startsWith('/reportes')) return 'Reportes'
  if (pathname.startsWith('/configuracion')) return 'Configuración'
  return 'Inicio'
}

function notificationMeta(item: NotificationDto) {
  const kind = item.kind.toLowerCase()
  if (kind.includes('credit') || kind.includes('loan')) {
    return { tone: 'gold' as const, icon: <Landmark size={16} /> }
  }
  if (kind.includes('governance') || kind.includes('meeting')) {
    return { tone: 'brown' as const, icon: <CalendarDays size={16} /> }
  }
  if (kind.includes('security')) {
    return { tone: 'orange' as const, icon: <ShieldCheck size={16} /> }
  }
  if (kind.includes('contribution') || kind.includes('saving')) {
    return { tone: 'green' as const, icon: <ArrowDownToLine size={16} /> }
  }
  return { tone: 'green' as const, icon: <Bell size={16} /> }
}

function useOutsideClose(onClose: () => void, active: boolean) {
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!active) return
    const handler = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    window.addEventListener('pointerdown', handler)
    return () => window.removeEventListener('pointerdown', handler)
  }, [active, onClose])
  return ref
}

function ShellLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const user = useAuthStore((state) => state.user)
  const roles = useAuthStore((state) => state.roles)
  const canViewMembers = useAuthStore((state) => state.canAny(['members.manage', 'members.read']))
  const canViewCreditAdmin = useAuthStore((state) => state.canAny(CREDIT_ADMIN_NAV_PERMISSIONS))
  const canViewGerencia = useAuthStore((state) => state.canAny(GERENCIA_NAV_PERMISSIONS))
  const canViewSecretariat = useAuthStore((state) => state.canAny(SECRETARIAT_NAV_PERMISSIONS))
  const member = useMember()

  const navItems = useMemo<NavItem[]>(() => {
    const items: NavItem[] = [{ to: '/', label: 'Inicio', icon: LayoutDashboard, end: true }]
    if (canViewMembers) items.push({ to: '/members', label: 'Socios', icon: Users })
    if (canViewCreditAdmin) items.push({ to: '/creditos', label: 'Créditos', icon: HandCoins })
    if (canViewGerencia) items.push({ to: '/gerencia', label: 'Gerencia', icon: Briefcase })
    items.push(
      { to: '/depositos', label: 'Depósitos / Ahorros', icon: PiggyBank },
      { to: '/prestamos', label: 'Préstamos / Crédito', icon: Landmark },
    )
    if (canViewSecretariat) {
      items.push({ to: '/secretaria', label: 'Secretaría', icon: ClipboardList })
    }
    items.push(
      { to: '/reportes', label: 'Reportes', icon: FileText },
      { to: '/configuracion', label: 'Configuración', icon: Settings },
    )
    return items
  }, [canViewMembers, canViewCreditAdmin, canViewGerencia, canViewSecretariat])

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) => apiClient.patch(`/notifications/${notificationId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agro', member.scope, 'notifications'] })
    },
  })

  const markAllMutation = useMutation({
    mutationFn: () => apiClient.post('/notifications/read-all', { memberId: member.memberId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agro', member.scope, 'notifications'] })
    },
  })

  const pageTitle = resolvePageTitle(location.pathname)

  const bellRef = useOutsideClose(() => setNotificationsOpen(false), notificationsOpen)
  const userRef = useOutsideClose(() => setUserMenuOpen(false), userMenuOpen)

  useEffect(() => {
    setMobileOpen(false)
    setNotificationsOpen(false)
    setUserMenuOpen(false)
  }, [location.pathname, member.memberId])

  useEffect(() => {
    if (!mobileOpen) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [mobileOpen])

  const todayLabel = useMemo(() => {
    const label = formatTodayLong()
    return label.charAt(0).toUpperCase() + label.slice(1)
  }, [])

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    setUserMenuOpen(false)
    try {
      await apiLogout()
    } catch {
      // La sesión local se limpia igualmente dentro de apiLogout (finally).
    } finally {
      queryClient.clear()
      navigate('/login', { replace: true })
    }
  }

  const notifications = member.notifications
  const unreadCount = member.unread

  return (
    <div className="app-frame">
      {mobileOpen ? (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Cerrar menú de navegación"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside className={cn('sidebar', mobileOpen && 'is-open')} aria-label="Navegación principal">
        <div className="sidebar-brand-row">
          <div className="sidebar-brand">
            <span className="sidebar-brand-kicker">Caja de Ahorro</span>
            <strong>Innovación del Agro</strong>
          </div>
          <button
            type="button"
            className="sidebar-close"
            aria-label="Cerrar menú"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        {member.isStaff ? (
          <div className="sidebar-member">
            <div className="sidebar-member-head">
              <span>Socio gestionado</span>
              <span className="sidebar-member-tag">Gestión</span>
            </div>
            <div className="sidebar-member-select">
              {/*<select*/}
              {/*  aria-label="Seleccionar socio gestionado"*/}
              {/*  value={member.memberId ?? ''}*/}
              {/*  onChange={(event) => member.setMemberId(event.target.value)}*/}
              {/*  disabled={member.memberOptionsLoading || member.memberOptions.length === 0}*/}
              {/*>*/}
              {/*  {member.memberOptions.length === 0 ? (*/}
              {/*    <option value="">{member.memberOptionsLoading ? 'Cargando socios…' : 'Sin socios disponibles'}</option>*/}
              {/*  ) : (*/}
              {/*    member.memberOptions.map((option) => (*/}
              {/*      <option key={option.id} value={option.id}>*/}
              {/*        {option.memberCode} · {option.name}*/}
              {/*      </option>*/}
              {/*    ))*/}
              {/*  )}*/}
              {/*</select>*/}
            </div>
            {member.memberName ? (
              <div className="sidebar-member-current">
                <span className="sidebar-member-dot" aria-hidden="true" />
                <span>
                  {member.memberCode} · {memberStatusLabel(member.memberStatus)}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        <p className="sidebar-label">Menú principal</p>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cn('side-link', isActive && 'is-active')}
            >
              <span className="side-link-icon">
                <item.icon size={19} strokeWidth={1.9} />
              </span>
              <span className="side-link-text">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        {/*<div className="sidebar-connection">*/}
        {/*  <span className="sidebar-connection-icon" aria-hidden="true">*/}
        {/*    <TrendingUp size={16} />*/}
        {/*  </span>*/}
        {/*  <div>*/}
        {/*    <b>Datos en línea</b>*/}
        {/*    <small>Saldos y movimientos reales</small>*/}
        {/*  </div>*/}
        {/*  <i className="sidebar-connection-dot" aria-hidden="true" />*/}
        {/*</div>*/}

        <div className="sidebar-profile">
          <span className="avatar avatar-green">{initials(user?.name ?? '')}</span>
          <div className="sidebar-profile-copy">
            <b>{user?.name ?? 'Usuario'}</b>
            <span>{roleLabel(roles)}</span>
          </div>
          <button
            type="button"
            className="sidebar-logout"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button
            type="button"
            className="topbar-menu"
            aria-label="Abrir menú de navegación"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={21} />
          </button>

          <div className="topbar-crumb">
            <span>
              {member.isStaff
                ? member.memberCode
                  ? `Gestionando ${member.memberCode}`
                  : 'Gestión de socios'
                : 'Mi espacio'}
            </span>
            <span className="crumb-sep" aria-hidden="true">
              /
            </span>
            <b>{pageTitle}</b>
          </div>

          <div className="topbar-right">
            <span className="topbar-date">
              <CalendarDays size={15} />
              {todayLabel}
            </span>

            <div className="popover-anchor" ref={bellRef}>
              <button
                type="button"
                className={cn('topbar-icon-btn', notificationsOpen && 'is-active')}
                aria-label={`Notificaciones${unreadCount > 0 ? `: ${unreadCount} sin leer` : ''}`}
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((current) => !current)
                  setUserMenuOpen(false)
                }}
              >
                <Bell size={19} />
                {unreadCount > 0 ? <span className="topbar-badge">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
              </button>

              {notificationsOpen ? (
                <div className="popover popover-notifications" role="dialog" aria-label="Notificaciones">
                  <div className="popover-head">
                    <div>
                      <strong>Notificaciones</strong>
                      <span>
                        {unreadCount > 0
                          ? `${unreadCount} sin leer${member.memberCode ? ` · ${member.memberCode}` : ''}`
                          : `Estás al día${member.memberCode ? ` · ${member.memberCode}` : ''}`}
                      </span>
                    </div>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => markAllMutation.mutate()}
                        disabled={markAllMutation.isPending}
                      >
                        {markAllMutation.isPending ? 'Marcando…' : 'Marcar todas como leídas'}
                      </button>
                    ) : null}
                  </div>
                  <div className="notification-list">
                    {notifications.length === 0 ? (
                      <p className="popover-empty">No tienes notificaciones por ahora.</p>
                    ) : (
                      notifications.slice(0, 10).map((item) => {
                        const meta = notificationMeta(item)
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={cn('notification-item', !item.read && 'is-unread')}
                            onClick={() => {
                              if (!item.read && !markReadMutation.isPending) markReadMutation.mutate(item.id)
                            }}
                          >
                            <span className={cn('notification-icon', `tone-${meta.tone}`)}>{meta.icon}</span>
                            <span className="notification-copy">
                              <b>{item.title}</b>
                              <span>{item.message}</span>
                              <small>{formatDate(item.createdAt)}</small>
                            </span>
                            {!item.read ? <span className="notification-unread-dot" aria-hidden="true" /> : null}
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="popover-anchor" ref={userRef}>
              <button
                type="button"
                className={cn('user-chip', userMenuOpen && 'is-active')}
                aria-expanded={userMenuOpen}
                onClick={() => {
                  setUserMenuOpen((current) => !current)
                  setNotificationsOpen(false)
                }}
              >
                <span className="avatar avatar-green avatar-sm">{initials(user?.name ?? '')}</span>
                <span className="user-chip-copy">
                  <b>{(user?.name ?? 'Usuario').split(' ')[0]}</b>
                  <small>{roles.includes('admin') ? 'Administrador' : roles.includes('treasurer') ? 'Tesorería' : roleLabel(roles)}</small>
                </span>
                <ChevronDown size={15} className="user-chip-chevron" />
              </button>

              {userMenuOpen ? (
                <div className="popover popover-user" role="menu">
                  <div className="user-popover-head">
                    <span className="avatar avatar-green">{initials(user?.name ?? '')}</span>
                    <div>
                      <strong>{user?.name}</strong>
                      <span>{user?.email}</span>
                    </div>
                  </div>
                  <div className="user-popover-meta">
                    <span>{roleLabel(roles)}</span>
                    <span className="badge badge-green" style={{ padding: '3px 8px', fontSize: 10 }}>
                      Sesión activa
                    </span>
                  </div>
                  <NavLink to="/configuracion" className="user-popover-link" role="menuitem">
                    <Settings size={16} /> Mi perfil y configuración
                  </NavLink>
                  <NavLink to="/reportes" className="user-popover-link" role="menuitem">
                    <FileText size={16} /> Mis reportes
                  </NavLink>
                  <button
                    type="button"
                    className="user-popover-link is-danger"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={loggingOut}
                  >
                    <LogOut size={16} /> {loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="page-content">
          <ModuleErrorBoundary moduleName={pageTitle}>
            <Suspense fallback={<div className="module-loader">Cargando módulo…</div>}>
              {member.contextLoading ? (
                <div className="app-loader page-loader" role="status" aria-live="polite">
                  <span className="app-loader-mark" aria-hidden="true">
                    <span className="app-loader-ring" />
                  </span>
                  <span>Consultando la información en la Caja…</span>
                </div>
              ) : member.contextError ? (
                <div className="context-error" role="alert">
                  <span className="context-error-icon" aria-hidden="true">
                    <AlertTriangle size={24} />
                  </span>
                  <h2>No pudimos cargar la información</h2>
                  <p>{member.contextError}</p>
                  <div className="context-error-actions">
                    <button type="button" className="btn btn-primary btn-md" onClick={() => member.refetchContext()}>
                      <RefreshCw size={15} /> Reintentar
                    </button>
                    <button type="button" className="btn btn-secondary btn-md" onClick={handleLogout}>
                      <LogOut size={15} /> Cerrar sesión
                    </button>
                  </div>
                </div>
              ) : (
                <Outlet />
              )}
            </Suspense>
          </ModuleErrorBoundary>
        </main>
      </div>
    </div>
  )
}

export default function AppShell() {
  return (
    <FinanceUiProvider>
      <ShellLayout />
    </FinanceUiProvider>
  )
}

export function ShellSection({ children }: { children: ReactNode }) {
  return <div className="page-stack">{children}</div>
}
