export type PaginationMeta = {
  page: number
  limit: number
  total: number
  totalPages: number
}

export type ApiEnvelope<T> = {
  data: T
  traceId?: string
}

export type PaginatedEnvelope<T> = ApiEnvelope<T[]> & {
  meta: PaginationMeta
}

export type ApiMessage = {
  data?: unknown
  message?: string
  traceId?: string
}
