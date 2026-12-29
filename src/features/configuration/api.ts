import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope } from '@/types/api'

export type CommitteeMember = {
  nombre: string
  cedula: string
  cargo: string
}

export type CreditAuthorities = {
  presidentaNombre: string
  presidentaCedula: string
  secretariaNombre: string
  secretariaCedula: string
  vocalNombre: string
  vocalCedula: string
  gerenteNombre: string
  gerenteCedula: string
}

export type SystemConfiguration = {
  id: string
  associationId: string
  montoAportacionMensual: string
  montoAportacionInicial: string
  initialContributionAmount: string
  permiteExcepcionMonto: boolean
  mesCierreAnual: number
  montoMinimoFondoVoluntario: string
  montoGastoAdministrativo: string
  montoGastoAdministrativoAhorroMensual: string
  plazoMinimoRetiroAhorroDias: number
  montoMultaInasistenciaReunion: string
  periodoVigenciaTasasAnio: number
  tasaInteresCreditoMensual: string
  planillaLuzObligatoria: boolean
  textoAutorizacionCaja: string
  textoTerminosCondiciones: string
  comiteIntegrantes?: CommitteeMember[]
  creditoGastosAdministrativos?: string
  creditoDesgravamen?: string
  creditoAutoridades?: CreditAuthorities
  ciudadCredito?: string
  createdAt: string
  updatedAt: string
}

export const configurationApi = {
  get(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SystemConfiguration>>('/configuration', { signal })
  },
  update(input: Record<string, unknown>) {
    return apiClient.put<ApiEnvelope<SystemConfiguration>>('/configuration', input)
  },
}
