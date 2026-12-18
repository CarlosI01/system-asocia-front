import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/useAuthStore'
import { apiClient, isApiError } from '@/lib/apiClient'
import { getErrorMessage } from '@/lib/forms'
import { round2 } from '@/lib/agroFormat'
import {
  ACTIVE_ACCOUNT_KIND,
  ACTIVE_ACCOUNT_NAME,
  ACTIVE_ACCOUNT_TYPE,
  ACCOUNT_ORDER,
  buildMovementViews,
  isVisibleAccountType,
  lastFour,
  type AccountView,
  type MovementView,
} from '@/lib/agroMappers'
import { membersApi, type MemberDetail, type MemberListItem } from '@/features/members/api'
import { savingsApi, type MemberSavings, type StatementItem } from '@/features/savings/api'
import {
  creditApi,
  type CreditApplication,
  type CreditPolicy,
  type EligibilityResult,
  type LoanDetail,
} from '@/features/credit/api'
import { configurationApi, type SystemConfiguration } from '@/features/configuration/api'

/**
 * Roles de gestión de créditos (Ventanilla, Comité, Gerencia/Desembolso,
 * Catálogo) que no administran socios y no deben quedar bloqueados por el
 * contexto del socio gestionado del portal.
 */
const CREDIT_ADMIN_PERMISSIONS = [
  'loans.window',
  'loans.committee_approve',
  'loans.presidency_approve',
  'loans.disburse',
  'loans.policy',
] as const

/* ------------------------------------------------------------------ */
/* Tipos auxiliares                                                    */
/* ------------------------------------------------------------------ */

export type StaffMemberOption = {
  id: string
  memberCode: string
  name: string
  status: string
}

export type NotificationDto = {
  id: string
  memberId: string
  kind: string
  title: string
  message: string
  read: boolean
  readAt: string | null
  createdAt: string
  relatedEntity: { type: string; id: string } | null
}

type NotificationsResponse = {
  data: NotificationDto[]
  meta: { page: number; limit: number; total: number; totalPages: number; unread: number }
}

type StatementsResult = {
  items: StatementItem[]
  totals: { contributions: number; withdrawals: number; movements: number }
}

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

async function fetchStaffMembers(): Promise<StaffMemberOption[]> {
  try {
    const response = await apiClient.get<{ data: MemberListItem[] }>('/members', {
      query: { page: 1, limit: 100, sort: 'memberCode:asc' },
    })
    return (response.data ?? [])
      .map((item) => ({ id: item.id, memberCode: item.memberCode, name: item.name, status: item.status }))
      .sort((a, b) => a.memberCode.localeCompare(b.memberCode, 'es', { numeric: true }))
  } catch (error) {
    // Tesorería y auditoría no tienen `members.read`: obtenemos los socios con
    // cuenta en el fondo voluntario, que sí pueden consultar.
    if (isApiError(error) && (error.status === 403 || error.status === 404)) {
      const fund = await savingsApi.voluntaryFund()
      const unique = new Map<string, StaffMemberOption>()
      for (const row of fund.data ?? []) {
        if (!row.memberId || unique.has(row.memberId)) continue
        unique.set(row.memberId, {
          id: row.memberId,
          memberCode: row.memberCode,
          name: row.memberName,
          status: row.memberStatus ?? 'active',
        })
      }
      return Array.from(unique.values()).sort((a, b) =>
        a.memberCode.localeCompare(b.memberCode, 'es', { numeric: true }),
      )
    }
    throw error
  }
}

async function fetchAllStatement(memberId: string): Promise<StatementsResult> {
  const items: StatementItem[] = []
  let page = 1
  let totalPages = 1
  do {
    // El backend filtra por tipo de cuenta; solo se consulta el Fondo de la Caja.
    const response = await savingsApi.statement(memberId, {
      accountType: ACTIVE_ACCOUNT_TYPE,
      page,
      limit: 100,
    })
    items.push(...(response.data ?? []))
    totalPages = response.meta?.totalPages ?? 1
    page += 1
  } while (page <= totalPages && page <= 12)

  const contributions = round2(
    items
      .filter((item) => (Number(item.signedAmount) || 0) > 0)
      .reduce((sum, item) => sum + (Number(item.signedAmount) || 0), 0),
  )
  const withdrawals = round2(
    Math.abs(
      items
        .filter((item) => (Number(item.signedAmount) || 0) < 0)
        .reduce((sum, item) => sum + (Number(item.signedAmount) || 0), 0),
    ),
  )
  return { items, totals: { contributions, withdrawals, movements: items.length } }
}

async function fetchNotifications(memberId: string): Promise<{ items: NotificationDto[]; unread: number }> {
  const response = await apiClient.get<NotificationsResponse>('/notifications', {
    query: { page: 1, limit: 30, memberId },
  })
  return { items: response.data ?? [], unread: response.meta?.unread ?? 0 }
}

function isActiveLoanStatus(status: string): boolean {
  const value = status.toLowerCase()
  return !['settled', 'closed', 'paid', 'liquidado', 'cerrado', 'written_off', 'cancelled', 'cancelado'].includes(value)
}

/* ------------------------------------------------------------------ */
/* Contexto                                                            */
/* ------------------------------------------------------------------ */

type MemberContextValue = {
  scope: string
  /** Socio vinculado al usuario autenticado (si existe). */
  ownMemberId: string | null
  /** Socio efectivo cuyos datos se muestran y gestionan. */
  memberId: string | null
  memberName: string
  memberCode: string
  memberStatus: string
  isStaff: boolean
  memberOptions: StaffMemberOption[]
  memberOptionsLoading: boolean
  setMemberId: (id: string) => void

  memberDetail: MemberDetail | undefined
  savings: MemberSavings | undefined
  accounts: AccountView[]
  movements: MovementView[]
  statementItems: StatementItem[]
  statementTotals: { contributions: number; withdrawals: number; movements: number }
  configuration: SystemConfiguration | undefined

  loans: LoanDetail[]
  mainLoan: LoanDetail | null
  loanDetailLoading: boolean
  applications: CreditApplication[]
  policies: CreditPolicy[]
  selectedPolicy: CreditPolicy | null
  eligibility: EligibilityResult | null
  eligibilityLoading: boolean
  eligibilityError: unknown

  notifications: NotificationDto[]
  unread: number

  canManageSavings: boolean
  canCollectLoans: boolean
  canManageMembers: boolean
  canEditConfig: boolean
  canViewLoans: boolean
  canRequestLoan: boolean
  canEditProfile: boolean

  contextLoading: boolean
  contextError: string | null
  refetchContext: () => void
  invalidateAll: () => void
}

const MemberContext = createContext<MemberContextValue | null>(null)

export function useMember(): MemberContextValue {
  const context = useContext(MemberContext)
  if (!context) throw new Error('useMember debe usarse dentro de MemberProvider')
  return context
}

export function MemberProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const roles = useAuthStore((state) => state.roles)
  const can = useAuthStore((state) => state.can)
  const canAny = useAuthStore((state) => state.canAny)

  const userId = user?.id ?? 'anon'
  const canManageSavings = can('savings.collect')
  const canCollectLoans = can('loans.collect')
  const canManageMembers = can('members.manage')
  const canEditConfig = canAny(['members.manage', 'savings.collect'])
  const canViewLoans = canAny([
    'loans.read',
    'loans.apply',
    'loans.collect',
    'loans.disburse',
    'loans.evaluate',
    'loans.policy',
    'members.manage',
  ])
  const canRequestLoan = canAny(['loans.apply', 'members.manage', 'loans.evaluate']) || roles.includes('admin')
  const canEditProfile = can('members.manage')
  const canViewMembers = canAny(['members.read', 'members.manage'])
  // Los perfiles exclusivos de crédito no cargan el contexto de un socio
  // gestionado; se validan aquí para documentar que el portal no es su ruta.
  const canAccessCreditAdmin = canAny(CREDIT_ADMIN_PERMISSIONS)
  // El rol admin es comodín en `can()`, por eso verificamos explícitamente el
  // rol de socio: administración y tesorería gestionan un socio seleccionado.
  const hasOwnMember = roles.includes('member') && can('member.own')
  const isStaff =
    Boolean(user) &&
    !hasOwnMember &&
    (roles.includes('admin') ||
      canAny(['members.read', 'members.manage', 'treasury.read', 'savings.read', 'savings.collect']))

  /* ---------- Socio propio (portal de socios) ---------- */
  const ownQuery = useQuery({
    queryKey: ['agro', userId, 'own-member'],
    queryFn: () => membersApi.me(),
    select: (response) => response.data,
    enabled: Boolean(user) && hasOwnMember,
    retry: false,
  })
  const ownMemberId = ownQuery.data?.member.id ?? null

  /* ---------- Socios gestionados (admin / tesorería) ---------- */
  const staffMembersQuery = useQuery({
    queryKey: ['agro', userId, 'staff-members'],
    queryFn: fetchStaffMembers,
    enabled: Boolean(user) && isStaff,
    retry: false,
    staleTime: 60_000,
  })

  const storageKey = `agro:managed-member:${userId}`
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    try {
      return window.sessionStorage.getItem(`agro:managed-member:${userId}`)
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (!isStaff) return
    const options = staffMembersQuery.data
    if (!options || options.length === 0) return
    setSelectedMemberId((current) => {
      if (current && options.some((option) => option.id === current)) return current
      let saved: string | null = null
      try {
        saved = window.sessionStorage.getItem(storageKey)
      } catch {
        saved = null
      }
      if (saved && options.some((option) => option.id === saved)) return saved
      const preferred =
        options.find((option) => option.memberCode === 'AS-005' && option.status === 'active') ??
        options.find((option) => option.status === 'active') ??
        options[0]
      return preferred?.id ?? null
    })
  }, [isStaff, staffMembersQuery.data, storageKey])

  const setMemberId = useCallback(
    (id: string) => {
      setSelectedMemberId(id)
      try {
        window.sessionStorage.setItem(storageKey, id)
      } catch {
        // sessionStorage puede no estar disponible; la selección sigue en memoria.
      }
      queryClient.invalidateQueries({ queryKey: ['agro'] })
    },
    [queryClient, storageKey],
  )

  const memberId = hasOwnMember ? ownMemberId : isStaff ? selectedMemberId : null
  const scope = `${userId}:${memberId ?? 'none'}`

  /* ---------- Detalle del socio ---------- */
  const staffDetailQuery = useQuery({
    queryKey: ['agro', scope, 'member-detail'],
    queryFn: () => membersApi.get(memberId!),
    select: (response) => response.data,
    enabled: Boolean(user) && !hasOwnMember && Boolean(memberId) && canViewMembers,
    retry: false,
  })
  const memberDetail = hasOwnMember ? ownQuery.data : staffDetailQuery.data

  /* ---------- Ahorros ---------- */
  const savingsQuery = useQuery({
    queryKey: ['agro', scope, 'savings'],
    queryFn: ({ signal }) => savingsApi.memberSavings(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(user) && Boolean(memberId),
    retry: false,
  })

  const statementQuery = useQuery({
    queryKey: ['agro', scope, 'statement'],
    queryFn: () => fetchAllStatement(memberId!),
    enabled: Boolean(user) && Boolean(memberId),
    retry: false,
  })

  const configurationQuery = useQuery({
    queryKey: ['agro', 'configuration'],
    queryFn: ({ signal }) => configurationApi.get(signal),
    select: (response) => response.data,
    enabled: Boolean(user),
    staleTime: 60_000,
  })

  /* ---------- Crédito ---------- */
  const loansQuery = useQuery({
    queryKey: ['agro', scope, 'loans'],
    queryFn: ({ signal }) => creditApi.loans({ page: 1, limit: 20, memberId: memberId! }, signal),
    enabled: Boolean(user) && Boolean(memberId) && canViewLoans,
    retry: false,
  })

  const loanList = loansQuery.data?.data ?? []
  const mainLoanId = useMemo(() => {
    const active = loanList.find((loan) => isActiveLoanStatus(loan.status))
    return (active ?? loanList[0])?.id ?? null
  }, [loanList])

  const loanDetailQuery = useQuery({
    queryKey: ['agro', scope, 'loan-detail', mainLoanId],
    queryFn: ({ signal }) => creditApi.loan(mainLoanId!, signal),
    select: (response) => response.data,
    enabled: Boolean(user) && Boolean(mainLoanId) && canViewLoans,
    retry: false,
  })

  const applicationsQuery = useQuery({
    queryKey: ['agro', scope, 'applications'],
    queryFn: ({ signal }) => creditApi.applications({ page: 1, limit: 20, memberId: memberId! }, signal),
    enabled: Boolean(user) && Boolean(memberId) && canViewLoans,
    retry: false,
  })

  const policiesQuery = useQuery({
    queryKey: ['agro', 'credit-policies'],
    queryFn: ({ signal }) => creditApi.policies(signal),
    select: (response) => response.data,
    enabled: Boolean(user) && canViewLoans,
    staleTime: 60_000,
    retry: false,
  })

  const policies = useMemo(() => (policiesQuery.data ?? []).filter((policy) => policy.active), [policiesQuery.data])
  const selectedPolicy = policies[0] ?? null

  const eligibilityQuery = useQuery({
    queryKey: ['agro', scope, 'eligibility', selectedPolicy?.policy.id ?? 'none'],
    queryFn: () => {
      const source = selectedPolicy!
      return creditApi.eligibility({
        memberId,
        policyId: source.policy.id,
        termMonths: source.policy.minTermMonths || 6,
        amount: source.policy.minAmount,
      })
    },
    select: (response) => response.data,
    enabled: Boolean(user) && Boolean(memberId) && Boolean(selectedPolicy) && canViewLoans,
    retry: false,
    staleTime: 20_000,
  })

  /* ---------- Notificaciones ---------- */
  const notificationsQuery = useQuery({
    queryKey: ['agro', scope, 'notifications'],
    queryFn: () => fetchNotifications(memberId!),
    enabled: Boolean(user) && Boolean(memberId),
    retry: false,
  })

  /* ---------- Invalidación ---------- */
  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['agro'] })
  }, [queryClient])

  /* ---------- Vistas derivadas ---------- */
  const rawSavings = savingsQuery.data

  // El extracto solo contiene movimientos del Fondo de la Caja. Se filtra también
  // en el cliente como salvaguarda ante respuestas no filtradas.
  const statementItems = useMemo(
    () => (statementQuery.data?.items ?? []).filter((item) => isVisibleAccountType(item.accountType)),
    [statementQuery.data],
  )

  const statementTotals = useMemo(() => {
    const contributions = round2(
      statementItems
        .filter((item) => (Number(item.signedAmount) || 0) > 0)
        .reduce((sum, item) => sum + (Number(item.signedAmount) || 0), 0),
    )
    const withdrawals = round2(
      Math.abs(
        statementItems
          .filter((item) => (Number(item.signedAmount) || 0) < 0)
          .reduce((sum, item) => sum + (Number(item.signedAmount) || 0), 0),
      ),
    )
    return { contributions, withdrawals, movements: statementItems.length }
  }, [statementItems])

  // Los totales del contexto se limitan al Fondo de la Caja para que ningún KPI
  // (saldo total, bloqueo, disponible) sume los saldos de cuentas ocultas.
  const savings = useMemo<MemberSavings | undefined>(() => {
    if (!rawSavings) return undefined
    const ordinaryBalance = round2(Number(rawSavings.balances.ordinarySavings) || 0)
    const ordinaryAvailable = round2(Number(rawSavings.balances.available.ordinarySavings) || 0)
    const ordinaryBlocked = Math.max(0, round2(ordinaryBalance - ordinaryAvailable))
    return {
      ...rawSavings,
      accounts: (rawSavings.accounts ?? []).filter((account) =>
        isVisibleAccountType(account.accountType),
      ),
      balance: ordinaryBalance.toFixed(2),
      balances: {
        ...rawSavings.balances,
        contributionCertificate: '0.00',
        voluntaryCreditFund: '0.00',
        total: ordinaryBalance.toFixed(2),
        blocked: ordinaryBlocked.toFixed(2),
        available: {
          ...rawSavings.balances.available,
          contributionCertificate: '0.00',
          voluntaryCreditFund: '0.00',
          total: ordinaryAvailable.toFixed(2),
        },
      },
      totals: {
        contributions: statementTotals.contributions.toFixed(2),
        withdrawals: statementTotals.withdrawals.toFixed(2),
        credits: statementTotals.contributions.toFixed(2),
        debits: statementTotals.withdrawals.toFixed(2),
        entries: statementTotals.movements,
      },
    }
  }, [rawSavings, statementTotals])

  const accounts = useMemo<AccountView[]>(() => {
    if (!savings) return []
    const config = configurationQuery.data
    const list = savings.accounts ?? []
    const ordinaryAccount = list.find((account) => account.accountType === ACTIVE_ACCOUNT_TYPE)
    const openedOn = ordinaryAccount?.openedOn ?? savings.member.joinedOn
    const accountId = ordinaryAccount?.id ?? ''
    const b = savings.balances
    const av = b.available
    const month = new Date().getMonth() + 1
    const closingMonth = config?.mesCierreAnual ?? 12
    const withdrawalOpen = month === closingMonth
    const balance = Number(b.ordinarySavings) || 0
    const available = Number(av.ordinarySavings) || 0

    const views: AccountView[] = [
      {
        id: ACTIVE_ACCOUNT_KIND,
        accountType: ACTIVE_ACCOUNT_TYPE,
        name: ACTIVE_ACCOUNT_NAME,
        shortName: ACTIVE_ACCOUNT_NAME,
        balance,
        available,
        blocked: Math.max(0, round2(balance - available)),
        number: lastFour(accountId),
        openedOn,
        accent: 'green',
        description: 'Tu ahorro principal en la Caja, disponible para retiro según las reglas vigentes.',
        canDeposit: true,
        canWithdraw: true,
        withdrawNote: withdrawalOpen
          ? undefined
          : `Los retiros del Fondo de la Caja se habilitan en el mes de cierre anual (mes ${closingMonth}).`,
      },
    ]
    return views
      .filter((account) => ACCOUNT_ORDER.includes(account.id))
      .sort((a, b) => ACCOUNT_ORDER.indexOf(a.id) - ACCOUNT_ORDER.indexOf(b.id))
  }, [savings, configurationQuery.data])

  const movements = useMemo(() => buildMovementViews(statementItems, accounts), [statementItems, accounts])

  const loans = useMemo(() => (loanDetailQuery.data ? [loanDetailQuery.data] : []), [loanDetailQuery.data])
  const mainLoan = loanDetailQuery.data ?? null

  const memberOption = staffMembersQuery.data?.find((option) => option.id === memberId)
  const memberName = hasOwnMember
    ? memberDetail?.person.name ?? ownQuery.data?.person.name ?? user?.name ?? ''
    : memberDetail?.person.name ?? memberOption?.name ?? savings?.member.name ?? ''
  const memberCode = hasOwnMember
    ? memberDetail?.member.memberCode ?? ownQuery.data?.member.memberCode ?? ''
    : memberDetail?.member.memberCode ?? memberOption?.memberCode ?? savings?.member.memberCode ?? ''
  const memberStatus = hasOwnMember
    ? memberDetail?.member.status ?? ownQuery.data?.member.status ?? 'active'
    : memberDetail?.member.status ?? memberOption?.status ?? savings?.member.status ?? 'active'

  /* ---------- Estado de carga / error ---------- */
  const ownLoading = hasOwnMember && ownQuery.isPending
  const staffOptionsLoading = isStaff && staffMembersQuery.isPending
  const waitingStaffSelection = isStaff && !memberId && !staffMembersQuery.isError
  const savingsLoading = Boolean(memberId) && savingsQuery.isPending
  const statementLoading = Boolean(memberId) && statementQuery.isPending
  const loanLoading = Boolean(memberId) && canViewLoans && (loansQuery.isPending || Boolean(mainLoanId && loanDetailQuery.isPending))
  const contextLoading = Boolean(user) && (ownLoading || staffOptionsLoading || waitingStaffSelection || savingsLoading || statementLoading || loanLoading)

  const needsMemberContext = hasOwnMember || isStaff || (!canAccessCreditAdmin && !hasOwnMember && !isStaff && roles.length > 0)
  const firstError =
    ownQuery.error ??
    staffMembersQuery.error ??
    savingsQuery.error ??
    statementQuery.error ??
    (loansQuery.error && !loansQuery.data ? loansQuery.error : null) ??
    (!contextLoading && needsMemberContext && !memberId
      ? new Error('No hay un socio disponible para mostrar.')
      : null)
  const contextError = firstError ? getErrorMessage(firstError) : null

  const refetchContext = useCallback(() => {
    invalidateAll()
    void ownQuery.refetch()
    void staffMembersQuery.refetch()
    void savingsQuery.refetch()
    void statementQuery.refetch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalidateAll])

  const value: MemberContextValue = {
    scope,
    ownMemberId,
    memberId,
    memberName,
    memberCode,
    memberStatus,
    isStaff,
    memberOptions: staffMembersQuery.data ?? [],
    memberOptionsLoading: staffMembersQuery.isPending && isStaff,
    setMemberId,
    memberDetail,
    savings,
    accounts,
    movements,
    statementItems,
    statementTotals,
    configuration: configurationQuery.data,
    loans,
    mainLoan,
    loanDetailLoading: Boolean(mainLoanId) && loanDetailQuery.isPending,
    applications: applicationsQuery.data?.data ?? [],
    policies,
    selectedPolicy,
    eligibility: eligibilityQuery.data ?? null,
    eligibilityLoading: Boolean(memberId && selectedPolicy) && eligibilityQuery.isPending,
    eligibilityError: eligibilityQuery.error,
    notifications: notificationsQuery.data?.items ?? [],
    unread: notificationsQuery.data?.unread ?? 0,
    canManageSavings,
    canCollectLoans,
    canManageMembers,
    canEditConfig,
    canViewLoans,
    canRequestLoan,
    canEditProfile,
    contextLoading,
    contextError,
    refetchContext,
    invalidateAll,
  }

  return <MemberContext.Provider value={value}>{children}</MemberContext.Provider>
}
