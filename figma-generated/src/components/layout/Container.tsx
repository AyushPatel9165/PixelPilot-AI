import { HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/utils/cn'

export type ContainerSize = 'default' | 'narrow' | 'wide' | 'full'

const sizeStyles: Record<ContainerSize, string> = {
  default: 'max-w-7xl',
  narrow: 'max-w-3xl',
  wide: 'max-w-[1440px]',
  full: 'max-full',
}

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  size?: ContainerSize
  padding?: boolean
}

export const Container = forwardRef<HTMLDivElement, ContainerProps>(
  ({ className, size = 'default', padding = true, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'mx-auto',
          'px-6 sm:px-8 lg:px-10',
          sizeStyles[size],
          padding && 'px-6 sm:px-8 lg:px-10',
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)

Container.displayName = 'Container'