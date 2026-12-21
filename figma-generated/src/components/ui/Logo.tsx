import { SVGAttributes } from 'react'
import { cn } from '@/utils/cn'

export type ProductLogo =
  | 'devcore'
  | 'cloud'
  | 'devops'
  | 'security'
  | 'data'
  | 'ai'
  | 'enterprise'
  | 'digital'

export type LogoVariant = 'default' | 'monochrome' | 'colored'
export type LogoSize = 'sm' | 'md' | 'lg' | 'xl'

const productColors: Record<ProductLogo, string> = {
  devcore: 'var(--color-brand-500)',
  cloud: 'var(--color-cloud)',
  devops: 'var(--color-devops)',
  security: 'var(--color-security)',
  data: 'var(--color-data)',
  ai: 'var(--color-ai)',
  enterprise: 'var(--color-enterprise)',
  digital: 'var(--color-digital)',
}

const sizeStyles: Record<LogoSize, string> = {
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
  xl: 'w-10 h-10',
}

const devcoreLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="100" height="100" rx="24" fill="currentColor" />
    <path d="M30 35h40M30 55h30M30 75h20" stroke="white" strokeWidth="8" strokeLinecap="round" />
  </svg>
)

const cloudLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M25 50 Q40 20 75 50 Q85 80 50 75 Q25 80 25 50" stroke="white" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const devopsLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M30 50L50 30L70 50M50 30V70" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const securityLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="25" y="25" width="50" height="50" rx="10" stroke="white" strokeWidth="6" />
    <path d="M50 35v15M42 50h16" stroke="white" strokeWidth="4" strokeLinecap="round" />
  </svg>
)

const dataLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="25" y="30" width="50" height="40" rx="6" stroke="white" strokeWidth="6" />
    <circle cx="40" cy="45" r="6" fill="white" />
    <circle cx="60" cy="55" r="6" fill="white" />
  </svg>
)

const aiLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M30 30L50 50L70 30M50 50L50 70" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const enterpriseLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="25" y="25" width="50" height="50" rx="8" stroke="white" strokeWidth="6" />
    <path d="M35 35h30M35 50h30M35 65h20" stroke="white" strokeWidth="4" strokeLinecap="round" />
  </svg>
)

const digitalLogo = (
  <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M25 30h50M25 50h40M25 70h30" stroke="white" strokeWidth="6" strokeLinecap="round" />
    <circle cx="75" cy="70" r="8" stroke="white" strokeWidth="4" fill="none" />
  </svg>
)

const logos: Record<ProductLogo, React.ReactNode> = {
  devcore: devcoreLogo,
  cloud: cloudLogo,
  devops: devopsLogo,
  security: securityLogo,
  data: dataLogo,
  ai: aiLogo,
  enterprise: enterpriseLogo,
  digital: digitalLogo,
}

interface LogoProps extends SVGAttributes<SVGSVGElement> {
  product: ProductLogo
  variant?: LogoVariant
  size?: LogoSize
  className?: string
}

export function Logo({ product, variant = 'default', size = 'md', className, ...props }: LogoProps) {
  const logoNode = logos[product]
  const color = productColors[product]

  const style = {
    color: variant === 'colored' ? color : variant === 'monochrome' ? 'currentColor' : color,
  } as React.CSSProperties

  return (
    <svg
      className={cn('flex-shrink-0', sizeStyles[size], className)}
      style={style}
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {logoNode}
    </svg>
  )
}

interface WordmarkProps extends SVGAttributes<SVGSVGElement> {
  variant?: 'default' | 'monochrome'
  size?: LogoSize
  className?: string
}

export function Wordmark({ variant = 'default', size = 'md', className, ...props }: WordmarkProps) {
  const heightMap: Record<LogoSize, string> = {
    sm: 'h-5',
    md: 'h-6',
    lg: 'h-8',
    xl: 'h-10',
  }

  return (
    <svg
      className={cn('flex-shrink-0', heightMap[size], className)}
      viewBox="0 0 120 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <text
        x="0"
        y="24"
        fontFamily="Inter, system-ui, sans-serif"
        fontWeight="700"
        fontSize="28"
        letterSpacing="-0.5"
        fill={variant === 'monochrome' ? 'currentColor' : 'var(--color-brand-500)'}
      >
        DevCore
      </text>
    </svg>
  )
}