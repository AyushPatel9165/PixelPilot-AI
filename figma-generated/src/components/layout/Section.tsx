import { HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/utils/cn'

export type SectionVariant = 'default' | 'alt' | 'gradient' | 'hero'
export type SectionPadding = 'none' | 'sm' | 'default' | 'lg' | 'xl'

const variantStyles: Record<SectionVariant, string> = {
  default: '',
  alt: 'bg-neutral-900/50',
  gradient: 'bg-gradient-to-b from-neutral-950 via-neutral-900/50 to-neutral-950',
  hero: 'bg-hero-pattern',
}

const paddingStyles: Record<SectionPadding, string> = {
  none: '',
  sm: 'py-12 sm:py-16 lg:py-20',
  default: 'py-20 sm:py-24 lg:py-32',
  lg: 'py-24 sm:py-32 lg:py-40',
  xl: 'py-32 sm:py-40 lg:py-48',
}

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  variant?: SectionVariant
  padding?: SectionPadding
  containerSize?: 'default' | 'narrow' | 'wide' | 'full'
  fullWidth?: boolean
}

export const Section = forwardRef<HTMLElement, SectionProps>(
  (
    {
      className,
      variant = 'default',
      padding = 'default',
      containerSize = 'default',
      fullWidth = false,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <section
        ref={ref}
        className={cn(
          variantStyles[variant],
          paddingStyles[padding],
          className
        )}
        {...props}
      >
        {fullWidth ? (
          children
        ) : (
          <div className={cn('mx-auto px-6 sm:px-8 lg:px-10', {
            'max-w-7xl': containerSize === 'default',
            'max-w-3xl': containerSize === 'narrow',
            'max-w-[1440px]': containerSize === 'wide',
            'max-w-full': containerSize === 'full',
          })}>
            {children}
          </div>
        )}
      </section>
    )
  }
)

Section.displayName = 'Section'