import { useState } from 'react'
import type { ZodType, z } from 'zod'

export type FormErrors = Record<string, string>

export function zodFormErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): FormErrors {
  const errors: FormErrors = {}
  for (const issue of error.issues) {
    const key = issue.path[0]
    if (typeof key === 'string' && !errors[key]) errors[key] = issue.message
  }
  return errors
}

/**
 * Formulario controlado muy ligero para los formularios de negocio. Los
 * esquemas Zod son la única fuente de validación antes de llamar a la API.
 */
export function useZodForm<TValues extends object, TSchema extends ZodType = ZodType>(
  schema: TSchema,
  initialValues: TValues,
) {
  const [values, setValues] = useState<TValues>(initialValues)
  const [errors, setErrors] = useState<FormErrors>({})

  function setValue<K extends keyof TValues & string>(key: K, value: TValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function reset(next: TValues = initialValues) {
    setValues(next)
    setErrors({})
  }

  function validate(): z.infer<typeof schema> | null {
    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      setErrors(zodFormErrors(parsed.error))
      return null
    }
    setErrors({})
    return parsed.data as z.infer<typeof schema>
  }

  return { values, setValues, setValue, errors, setErrors, validate, reset }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'No pudimos completar la operación. Intenta nuevamente.'
}
