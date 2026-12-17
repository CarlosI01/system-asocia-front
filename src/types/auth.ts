/**
 * Contratos de autenticación compartidos entre el store, el cliente HTTP y
 * los módulos de features. Reflejan la respuesta real de `/api/v1/auth/*`.
 */

export type AuthUser = {
  id: string
  name: string
  email: string
  roles: string[]
  permissions: string[]
  status?: string
  createdAt?: string
  associationId?: string
  memberId?: string | null
}

export type AuthSession = {
  accessToken: string
  refreshToken?: string
  tokenType?: string
  expiresIn?: number
  refreshExpiresIn?: number
  user: AuthUser
  traceId?: string
}

export type RefreshSessionResponse = {
  accessToken: string
  refreshToken?: string
  tokenType?: string
  expiresIn?: number
  refreshExpiresIn?: number
  traceId?: string
}

export type ChangePasswordResponse = {
  changed: boolean
  revokedOtherSessions?: number
  traceId?: string
}
