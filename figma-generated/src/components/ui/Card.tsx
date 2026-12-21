import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'product' | 'feature' | 'resource' | 'testimonial' | 'stats' | 'pricing'
  hover?: boolean
  padded?: boolean
}

const variantStyles = {
  default: 'bg-neutral-900 border border-neutral-800',
  product: 'bg-neutral-900 border border-neutral-800',
  feature: 'bg-neutral-900/50 border border-neutral-800/50',
  resource: 'bg-neutral-900 border border-neutral-800 overflow-hidden',
  testimonial: 'bg-neutral-900/50 border border-neutral-800/50',
  stats: 'bg-neutral-900 border border-neutral-800',
  pricing: 'bg-neutral-900 border border-neutral-800 relative',
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', hover = true, padded = true, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-lg transition-all duration-base ease-default',
          variantStyles[variant],
          padded && 'p-6 sm:p-8',
          hover && 'hover:border-neutral-700 hover:shadow-md hover:-translate-y-0.5',
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)

Card.displayName = 'Card'

export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('mb-4', className)} {...props} />
  )
)

CardHeader.displayName = 'CardHeader'

export const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn('text-heading-m font-semibold text-neutral-0', className)}
      {...props}
    />
  )
)

CardTitle.displayName = 'CardTitle'

export const CardDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('mt-1 text-body-m text-neutral-400', className)} {...props} />
  )
)

CardDescription.displayName = 'CardDescription'

export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('', className)} {...props} />
  )
)

CardContent.displayName = 'CardContent'

export const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('mt-4 flex items-center gap-3', className)} {...props} />
  )
)

CardFooter.displayName = 'CardFooter'