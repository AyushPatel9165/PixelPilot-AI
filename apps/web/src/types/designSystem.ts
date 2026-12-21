export type DesignSystemColorName =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'background'
  | 'surface'
  | 'text'
  | 'border'
  | 'success'
  | 'warning'
  | 'error'

export interface DesignSystemColorToken {
  name: DesignSystemColorName
  label: string
  light: string
  dark: string
  usage: string
}

export interface FontFamilyToken {
  label: string
  stack: string
}

export type FontFamilyName = 'sans' | 'mono'

export interface FontWeightToken {
  label: string
  value: number
}

export interface TypographyToken {
  name: string
  label: string
  fontFamily: FontFamilyName
  weight: number
  sizePx: number
  lineHeight: number
  sample: string
}

export interface SpacingToken {
  name: string
  pixels: number
}

export interface RadiusToken {
  name: string
  label: string
  value: string
}

export interface ShadowToken {
  name: string
  label: string
  light: string
  dark: string
}

export interface BreakpointToken {
  name: string
  device: 'mobile' | 'tablet' | 'desktop'
  label: string
  minWidth: number
  maxWidth?: number
  diagramWidthPercent: number
}

export interface DesignSystemDemoData {
  colors: readonly DesignSystemColorToken[]
  fontFamilies: Readonly<Record<FontFamilyName, FontFamilyToken>>
  fontWeights: readonly FontWeightToken[]
  typography: readonly TypographyToken[]
  spacing: readonly SpacingToken[]
  radii: readonly RadiusToken[]
  shadows: readonly ShadowToken[]
  breakpoints: readonly BreakpointToken[]
}
