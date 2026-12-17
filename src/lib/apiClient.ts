import { endSession } from '@/lib/session'
import { useAuthStore } from '@/stores/useAuthStore'
import type { RefreshSessionResponse } from '@/types/auth'

const DEFAULT_API_PORT = '4100'
const FALLBACK_API_HOST = '127.0.0.1'
const DEFAULT_API_ORIGIN = `http://${FALLBACK_API_HOST}:${DEFAULT_API_PORT}`
const DEFAULT_TIMEOUT_MS = 15_000
const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

function isLoopbackHostname(hostname: string): boolean {
  return LOOPBACK_HOSTNAMES.has(hostname.toLowerCase())
}

function pageHostname(): string | null {
  if (typeof window === 'undefined') return null
  return window.location.hostname || null
}

/**
 * Resuelve el origen de la API:
 * - `VITE_API_URL` fuerza una URL externa y se respeta tal cual.
 * - Sin URL forzada, usa el hostname de la página (`localhost` en el PC,
 *   `192.168.x.x` en el móvil) contra `VITE_API_PORT` (4100 por defecto).
 * - Si la URL configurada apunta a loopback pero la página se abrió desde una
 *   IP de red local, se reescribe al hostname de la página para que el móvil
 *   no intente conectarse a su propio 127.0.0.1.
 */
export function resolveApiOrigin(): string {
  const forcedUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  const apiPort = (import.meta.env.VITE_API_PORT as string | undefined)?.trim() || DEFAULT_API_PORT
  const hostname = pageHostname()

  if (forcedUrl) {
    if (hostname && !isLoopbackHostname(hostname)) {
      try {
        const forced = new URL(forcedUrl)
        if (isLoopbackHostname(forced.hostname)) {
          forced.hostname = hostname
          return forced.origin
        }
      } catch {
        // URL inválida: se devuelve tal cual para que normalizeApiRoot la use.
      }
    }
    return forcedUrl
  }

  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:'
  return `${protocol}//${hostname ?? FALLBACK_API_HOST}:${apiPort}`
}

function normalizeApiRoot(value: string): string {
  const base = value.trim().replace(/\/+$/, '')
  if (!base) return `${DEFAULT_API_ORIGIN}/api/v1`
  if (/\/api\/v\d+$/i.test(base)) return base
  if (/\/api$/i.test(base)) return `${base}/v1`
  return `${base}/api/v1`
}

export const API_ROOT = normalizeApiRoot(resolveApiOrigin())

type QueryValue = string | number | boolean | null | undefined
type QueryParams = Record<string, QueryValue | readonly QueryValue[]>

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: HeadersInit
  signal?: AbortSignal
  query?: QueryParams
  /** Se envía como header `Idempotency-Key` en mutaciones financieras. */
  idempotencyKey?: string
  /** `false` para endpoints públicos (login, forgot-password, etc.). */
  auth?: boolean
  /** Evita el intento de refresh en peticiones que no deben renovar sesión. */
  skipAuthRefresh?: boolean
}

export type ApiErrorInit = {
  status: number
  code: string
  message: string
  details?: unknown
  traceId?: string
  payload?: unknown
}

/**
 * Error normalizado de la API. Conserva el código estable del backend
 * (`FORBIDDEN`, `SESSION_REVOKED`, `VALIDATION_ERROR`, etc.) y el detalle.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown
  readonly traceId?: string
  readonly payload?: unknown

  constructor({ status, code, message, details, traceId, payload }: ApiErrorInit) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.traceId = traceId
    this.payload = payload
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }

  get isSessionRevoked(): boolean {
    return this.code === 'SESSION_REVOKED'
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

const DEFAULT_ERROR_CODES: Record<number, string> = {
  0: 'NETWORK_ERROR',
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMIT_EXCEEDED',
  500: 'INTERNAL_ERROR',
}

function defaultMessage(status: number): string {
  switch (status) {
    case 0:
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.'
    case 401:
      return 'Tu sesión expiró. Inicia sesión nuevamente.'
    case 403:
      return 'No tienes permisos para realizar esta acción.'
    case 404:
      return 'No encontramos el recurso solicitado.'
    case 409:
      return 'La operación entra en conflicto con el estado actual.'
    case 422:
      return 'Los datos enviados no son válidos.'
    case 429:
      return 'Demasiadas solicitudes. Espera un momento antes de reintentar.'
    default:
      return 'No pudimos completar la solicitud. Intenta nuevamente.'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readMessage(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value
  if (Array.isArray(value)) {
    const messages = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    if (messages.length > 0) return messages.join(' ')
  }
  return undefined
}

function readTraceId(payload: Record<string, unknown>, response: Response): string | undefined {
  const fromPayload = typeof payload.traceId === 'string' ? payload.traceId : undefined
  return fromPayload ?? response.headers.get('X-Request-Id') ?? undefined
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let payload: unknown

  try {
    const text = await response.text()
    payload = text ? JSON.parse(text) : undefined
  } catch {
    payload = undefined
  }

  const body = isRecord(payload) ? payload : {}
  const status = response.status || 0
  const code = (typeof body.code === 'string' && body.code) || DEFAULT_ERROR_CODES[status] || `HTTP_${status}`
  const message =
    readMessage(body.message) ??
    readMessage(body.detail) ??
    readMessage(body.title) ??
    readMessage(response.statusText) ??
    defaultMessage(status)
  const details = body.errors ?? body.details ?? (payload && typeof payload === 'string' ? payload : undefined)

  return new ApiError({
    status,
    code,
    message,
    details,
    traceId: readTraceId(body, response),
    payload,
  })
}

export class NetworkError extends ApiError {
  constructor(cause: unknown) {
    super({
      status: 0,
      code: 'NETWORK_ERROR',
      message: defaultMessage(0),
      details: cause,
    })
    this.name = 'NetworkError'
  }
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  )
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('La petición fue cancelada.', 'AbortError')
  }
}

function buildUrl(path: string, query?: QueryParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${API_ROOT}${normalizedPath}`)

  for (const [key, rawValue] of Object.entries(query ?? {})) {
    if (rawValue === undefined || rawValue === null || rawValue === '') continue
    const values = Array.isArray(rawValue) ? rawValue : [rawValue]

    for (const value of values) {
      if (value === undefined || value === null || value === '') continue
      url.searchParams.append(key, String(value))
    }
  }

  return url.toString()
}

function buildInit(options: ApiRequestOptions): RequestInit {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')

  if (options.idempotencyKey) {
    headers.set('Idempotency-Key', options.idempotencyKey)
  }

  let body: BodyInit | undefined
  if (options.body !== undefined) {
    if (
      options.body instanceof FormData ||
      options.body instanceof Blob ||
      options.body instanceof URLSearchParams ||
      options.body instanceof ArrayBuffer ||
      typeof options.body === 'string'
    ) {
      body = options.body as BodyInit
    } else {
      body = JSON.stringify(options.body)
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    }
  }

  if (options.auth !== false) {
    const token = useAuthStore.getState().accessToken
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }

  return {
    method: options.method ?? 'GET',
    headers,
    body,
    signal: options.signal,
  }
}

let refreshInFlight: Promise<string | null> | null = null

async function performRefresh(): Promise<string | null> {
  const currentRefreshToken = useAuthStore.getState().refreshToken

  if (!currentRefreshToken) {
    endSession()
    return null
  }

  try {
    // El refresh no propaga el AbortSignal de la vista original: si la vista se
    // desmontó, la rotación del token debe completarse igualmente para no dejar
    // el refresh token usado a medias.
    const response = await fetch(buildUrl('/auth/refresh'), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken: currentRefreshToken }),
    })

    if (!response.ok) {
      const error = await parseApiError(response)
      console.warn(`[ASOCIA] No se pudo renovar la sesión (${error.code}).`)
      endSession()
      return null
    }

    const payload = (await response.json()) as RefreshSessionResponse

    if (!payload.accessToken) {
      endSession()
      return null
    }

    const state = useAuthStore.getState()

    // El usuario pudo cerrar sesión o iniciar otra mientras el refresh estaba
    // en vuelo. Solo aplicamos la rotación si la sesión sigue siendo la misma.
    if (!state.isAuthenticated || state.refreshToken !== currentRefreshToken) {
      return null
    }

    state.setTokens({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken ?? currentRefreshToken,
    })

    return payload.accessToken
  } catch (error) {
    if (isAbortError(error)) return null
    // Cualquier fallo del refresh deja la sesión inutilizable: se limpia todo.
    endSession()
    return null
  }
}

/**
 * Mutex/cola de refresh: todas las peticiones que reciben 401 en paralelo
 * comparten una única llamada a `/auth/refresh`.
 */
function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null
    })
  }

  return refreshInFlight
}

async function execute(path: string, options: ApiRequestOptions, retried = false): Promise<Response> {
  throwIfAborted(options.signal)

  const timeoutController = new AbortController()
  let timedOut = false
  const forwardAbort = () => timeoutController.abort()
  options.signal?.addEventListener('abort', forwardAbort, { once: true })
  const timeout = setTimeout(() => {
    timedOut = true
    timeoutController.abort()
  }, DEFAULT_TIMEOUT_MS)

  let response: Response

  try {
    response = await fetch(buildUrl(path, options.query), {
      ...buildInit(options),
      signal: timeoutController.signal,
    })
  } catch (error) {
    if (timedOut) {
      throw new ApiError({
        status: 0,
        code: 'REQUEST_TIMEOUT',
        message: 'La solicitud tardó demasiado tiempo. Verifica tu conexión e inténtalo nuevamente.',
        details: error,
      })
    }
    if (isAbortError(error)) throw error
    throw new NetworkError(error)
  } finally {
    clearTimeout(timeout)
    options.signal?.removeEventListener('abort', forwardAbort)
  }

  const isProtectedRequest = options.auth !== false

  if (response.status !== 401 || !isProtectedRequest) {
    return response
  }

  if (!retried && !options.skipAuthRefresh) {
    const token = await refreshAccessToken()

    if (token) {
      throwIfAborted(options.signal)
      return execute(path, options, true)
    }

    return response
  }

  // Reintento agotado o refresh deshabilitado: la sesión ya no es utilizable.
  return response
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.status === 205) {
    return undefined as T
  }

  const contentType = response.headers.get('Content-Type') ?? ''

  if (contentType.includes('json')) {
    return (await response.json()) as T
  }

  const text = await response.text()
  return (text ? text : undefined) as T
}

async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await execute(path, options)

  if (!response.ok) {
    if (response.status === 401 && options.auth !== false) {
      // Un 401 definitivo (sin refresh posible o reintento fallido) cierra sesión.
      endSession()
    }
    throw await parseApiError(response)
  }

  return parseResponse<T>(response)
}

async function raw(path: string, options: ApiRequestOptions = {}): Promise<Response> {
  const response = await execute(path, options)

  if (!response.ok) {
    if (response.status === 401 && options.auth !== false) {
      endSession()
    }
    throw await parseApiError(response)
  }

  return response
}

type RequestOptionsWithoutBody = Omit<ApiRequestOptions, 'method' | 'body'>

export const apiClient = {
  request,
  raw,
  get<T>(path: string, options: RequestOptionsWithoutBody = {}) {
    return request<T>(path, { ...options, method: 'GET' })
  },
  post<T>(path: string, body?: unknown, options: RequestOptionsWithoutBody = {}) {
    return request<T>(path, { ...options, method: 'POST', body })
  },
  put<T>(path: string, body?: unknown, options: RequestOptionsWithoutBody = {}) {
    return request<T>(path, { ...options, method: 'PUT', body })
  },
  patch<T>(path: string, body?: unknown, options: RequestOptionsWithoutBody = {}) {
    return request<T>(path, { ...options, method: 'PATCH', body })
  },
  delete<T>(path: string, options: RequestOptionsWithoutBody = {}) {
    return request<T>(path, { ...options, method: 'DELETE' })
  },
}
