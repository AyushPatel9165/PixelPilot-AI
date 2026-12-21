import { forwardRef, ButtonHTMLAttributes } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/utils/cn'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  loading?: boolean
  fullWidth?: boolean
  icon?: React.ReactNode
  iconPosition?: 'left' | 'right'
  asChild?: boolean
}

const variantStyles = {
  primary: 'bg-brand-500 text-neutral-0 hover:bg-brand-600 focus:ring-brand-500 shadow-glow',
  secondary: 'bg-transparent border border-brand-500 text-brand-500 hover:bg-brand-500/10 focus:ring-brand-500',
  ghost: 'bg-transparent text-neutral-0 hover:bg-neutral-800 focus:ring-neutral-700',
  destructive: 'bg-error-500 text-neutral-0 hover:bg-error-600 focus:ring-error-500',
  outline: 'bg-transparent border border-neutral-700 text-neutral-0 hover:bg-neutral-800 focus:ring-neutral-600',
}

const sizeStyles = {
  sm: 'h-11 px-3 text-caption min-w-[44px]',
  md: 'h-11 px-4 text-button min-w-[44px]',
  lg: 'h-12 px-6 text-body-m min-w-[44px]',
  icon: 'h-11 w-11 p-0 min-w-[44px]',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      icon,
      iconPosition = 'left',
      disabled,
      children,
      asChild = false,
      ...restProps
    },
    ref
  ) => {
    const isDisabled = disabled || loading

    const buttonProps = {
      ref,
      className: cn(
        'inline-flex items-center justify-center font-semibold rounded-md',
        'transition-all duration-base ease-default',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        'active:scale-[0.98]',
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && 'w-full',
        className
      ),
      disabled: asChild ? undefined : isDisabled,
      'aria-busy': loading,
      ...restProps,
    }

    if (asChild) {
      return (
        <Slot {...buttonProps}>
          <span className="inline-flex items-center justify-center">
            {loading && (
              <svg
                className="animate-spin -ml-1 mr-2 h-4 w-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            )}
            {icon && iconPosition === 'left' && !loading && (
              <span className="mr-2 flex-shrink-0" aria-hidden="true">{icon}</span>
            )}
            <span className="truncate">{children}</span>
            {icon && iconPosition === 'right' && !loading && (
              <span className="ml-2 flex-shrink-0" aria-hidden="true">{icon}</span>
            )}
          </span>
        </Slot>
      )
    }

    return (
      <button {...buttonProps}>
        {loading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {icon && iconPosition === 'left' && !loading && (
          <span className="mr-2 flex-shrink-0" aria-hidden="true">{icon}</span>
        )}
        <span className="truncate">{children}</span>
        {icon && iconPosition === 'right' && !loading && (
          <span className="ml-2 flex-shrink-0" aria-hidden="true">{icon}</span>
        )}
      </button>
    )
  }
)

Button.displayName = 'Button'