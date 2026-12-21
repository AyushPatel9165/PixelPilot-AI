import { HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/utils/cn'

export type HeadingVariant =
  | 'display-xl'
  | 'display-l'
  | 'display-m'
  | 'display-s'
  | 'heading-xl'
  | 'heading-l'
  | 'heading-m'
  | 'heading-s'

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  variant?: HeadingVariant
  level?: 1 | 2 | 3 | 4 | 5 | 6
  color?: 'primary' | 'secondary' | 'muted' | 'brand'
  align?: 'left' | 'center' | 'right'
  balanced?: boolean
}

const variantStyles: Record<HeadingVariant, string> = {
  'display-xl': 'text-display-xl',
  'display-l': 'text-display-l',
  'display-m': 'text-display-m',
  'display-s': 'text-display-s',
  'heading-xl': 'text-heading-xl',
  'heading-l': 'text-heading-l',
  'heading-m': 'text-heading-m',
  'heading-s': 'text-heading-s',
}

const colorStyles = {
  primary: 'text-neutral-0',
  secondary: 'text-neutral-300',
  muted: 'text-neutral-400',
  brand: 'text-gradient',
}

const alignStyles = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

export const Heading = forwardRef<HTMLHeadingElement, HeadingProps>(
  (
    {
      className,
      variant = 'heading-l',
      level = 2,
      color = 'primary',
      align = 'left',
      balanced = false,
      children,
      ...props
    },
    ref
  ) => {
    const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

    return (
      <Tag
        ref={ref}
        className={cn(
          'font-semibold tracking-tight',
          variantStyles[variant],
          colorStyles[color],
          alignStyles[align],
          balanced && 'text-balance',
          className
        )}
        {...props}
      >
        {children}
      </Tag>
    )
  }
)

Heading.displayName = 'Heading'