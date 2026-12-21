import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string | null
  alt?: string
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  shape?: 'circle' | 'square'
  fallback?: React.ReactNode
}

const sizeStyles = {
  xs: 'w-6 h-6 text-caption',
  sm: 'w-8 h-8 text-body-s',
  md: 'w-10 h-10 text-body-m',
  lg: 'w-12 h-12 text-body-l',
  xl: 'w-16 h-16 text-heading-m',
}

const shapeStyles = {
  circle: 'rounded-full',
  square: 'rounded-lg',
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function stringToColor(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  const hue = hash % 360
  return `hsl(${hue}, 65%, 55%)`
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  (
    {
      src,
      alt = '',
      name,
      size = 'md',
      shape = 'circle',
      fallback,
      className,
      ...props
    },
    ref
  ) => {
    const hasImage = src && src.length > 0
    const bgColor = name ? stringToColor(name) : 'var(--color-neutral-700)'

    return (
      <div
        ref={ref}
        className={cn(
          'relative inline-flex items-center justify-center overflow-hidden bg-neutral-800',
          'select-none',
          sizeStyles[size],
          shapeStyles[shape],
          className
        )}
        aria-label={name || alt}
        role="img"
        {...props}
      >
        {hasImage ? (
          <img
            src={src}
            alt={alt || name || 'Avatar'}
            className="w-full h-full object-cover"
          />
        ) : fallback ? (
          <div className="w-full h-full flex items-center justify-center" style={{ backgroundColor: bgColor }}>
            {fallback}
          </div>
        ) : name ? (
          <div
            className="w-full h-full flex items-center justify-center font-semibold text-neutral-0"
            style={{ backgroundColor: bgColor }}
          >
            {getInitials(name)}
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-neutral-500" style={{ backgroundColor: bgColor }}>
            <svg className="w-1/2 h-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
        )}
      </div>
    )
  }
)

Avatar.displayName = 'Avatar'