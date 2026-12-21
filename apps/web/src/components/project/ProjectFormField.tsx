import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'

interface FieldControlProps {
  id: string
  describedBy?: string
  invalid: boolean
}

interface ProjectFormFieldProps {
  id: string
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: (control: FieldControlProps) => ReactNode
}

export function ProjectFormField({
  id,
  label,
  required = false,
  hint,
  error,
  children,
}: ProjectFormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-primary">
            *
          </span>
        )}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && (
        <p id={hintId} className="text-xs leading-5 text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs leading-5 text-red-700 dark:text-red-300">
          <AlertCircle aria-hidden="true" size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}

export const projectInputClassName =
  'w-full rounded-control border bg-surface px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'

export function projectInputStateClass(invalid: boolean) {
  return invalid ? 'border-red-500' : 'border-border'
}
