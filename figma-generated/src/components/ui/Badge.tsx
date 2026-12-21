import { HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/utils/cn'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'brand'
  size?: 'sm' | 'md' | 'lg'
  dot?: boolean
}

const variantStyles = {
  default: 'bg-neutral-800 text-neutral-300 border border-neutral-700',
  success: 'bg-success-500/10 text-success-500 border border-success-500/20',
  warning: 'bg-warning-500/10 text-warning-500 border border-warning-500/20',
  error: 'bg-error-500/10 text-error-500 border border-error-500/20',
  info: 'bg-info-500/10 text-info-500 border border-info-500/20',
  brand: 'bg-brand-500/10 text-brand-400 border border-brand-500/20',
}

const sizeStyles = {
  sm: 'px-2 py-0.5 text-caption',
  md: 'px-2.5 py-1 text-caption',
  lg: 'px-3 py-1 text-body-s',
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot = false, children, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 font-medium rounded-full border',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className={cn(
              'rounded-full',
              variant === 'success' && 'bg-success-500',
              variant === 'warning' && 'bg-warning-500',
              variant === 'error' && 'bg-error-500',
              variant === 'info' && 'bg-info-500',
              variant === 'brand' && 'bg-brand-500',
              variant === 'default' && 'bg-neutral-500',
              size === 'sm' && 'w-1.5 h-1.5',
              size === 'md' && 'w-2 h-2',
              size === 'lg' && 'w-2.5 h-2.5'
            )}
            aria-hidden="true"
          />
        )}
        {children}
      </span>
    )
  }
)

Badge.displayName = 'Badge'