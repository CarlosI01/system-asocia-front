import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import { AlertTriangle, RefreshCw } from 'lucide-react'

type ModuleErrorBoundaryProps = {
  children: React.ReactNode
  moduleName?: string
}

function ModuleErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message = error instanceof Error ? error.message : 'Ocurrió un error inesperado.'

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-white p-6 text-center shadow-[0_1px_2px_rgba(16,24,40,0.035)]">
        <span className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#fbeceb] text-[#a8403c] ring-1 ring-inset ring-[#f0d2d1]">
          <AlertTriangle size={20} aria-hidden="true" />
        </span>
        <h2 className="text-base font-semibold text-[var(--foreground)]">No pudimos cargar este módulo</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--muted-foreground)]">{message}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="button button-primary" onClick={resetErrorBoundary}>
            <RefreshCw size={15} aria-hidden="true" />
            Reintentar
          </button>
          <a className="button button-secondary" href="/">
            Volver al inicio
          </a>
        </div>
      </div>
    </div>
  )
}

/**
 * Límite de errores por módulo. Cada feature puede envolver su árbol con este
 * componente para aislar fallos y ofrecer un reintento sin recargar la app.
 */
export function ModuleErrorBoundary({ children, moduleName = 'este módulo' }: ModuleErrorBoundaryProps) {
  return (
    <ErrorBoundary
      FallbackComponent={ModuleErrorFallback}
      onError={(error, info) => {
        // Punto único para conectar observabilidad (Sentry, OpenTelemetry, etc.).
        console.error(`[ASOCIA] Error en ${moduleName}`, error, info.componentStack)
      }}
    >
      {children}
    </ErrorBoundary>
  )
}
