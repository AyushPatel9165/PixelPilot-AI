import { HTMLAttributes, forwardRef, ElementType } from 'react'
import { cn } from '@/utils/cn'

export type TextVariant =
  | 'body-xl'
  | 'body-l'
  | 'body-m'
  | 'body-s'
  | 'caption'
  | 'code'
  | 'button'

export interface TextProps extends HTMLAttributes<HTMLParagraphElement> {
  variant?: TextVariant
  color?: 'primary' | 'secondary' | 'muted' | 'brand' | 'success' | 'warning' | 'error' | 'info'
  as?: ElementType
  align?: 'left' | 'center' | 'right'
  balanced?: boolean
  truncate?: boolean
}

const variantStyles: Record<TextVariant, string> = {
  'body-xl': 'text-body-xl',
  'body-l': 'text-body-l',
  'body-m': 'text-body-m',
  'body-s': 'text-body-s',
  caption: 'text-caption',
  code: 'text-code font-mono',
  button: 'text-button',
}

const colorStyles = {
  primary: 'text-neutral-0',
  secondary: 'text-neutral-300',
  muted: 'text-neutral-400',
  brand: 'text-brand-400',
  success: 'text-success-500',
  warning: 'text-warning-500',
  error: 'text-error-500',
  info: 'text-info-500',
}

const alignStyles = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

export const Text = forwardRef<HTMLParagraphElement, TextProps>(
  (
    {
      className,
      variant = 'body-m',
      color = 'primary',
      as: Component = 'p',
      align = 'left',
      balanced = false,
      truncate = false,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <Component
        ref={ref as React.Ref<HTMLParagraphElement>}
        className={cn(
          variantStyles[variant],
          colorStyles[color],
          alignStyles[align],
          balanced && 'text-balance',
          truncate && 'truncate',
          className
        )}
        {...props}
      >
        {children}
      </Component>
    )
  }
)

Text.displayName = 'Text'