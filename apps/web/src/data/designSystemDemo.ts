import type { DesignSystemDemoData } from '../types/designSystem'

export const designSystemDemo = {
  colors: [
    { name: 'primary', label: 'Primary', light: '#4549A8', dark: '#B8BCFF', usage: 'Primary actions and emphasis' },
    { name: 'secondary', label: 'Secondary', light: '#EDF0F5', dark: '#232A38', usage: 'Secondary surfaces and controls' },
    { name: 'accent', label: 'Accent', light: '#DDE2F8', dark: '#2C3155', usage: 'Subtle highlights and selections' },
    { name: 'background', label: 'Background', light: '#F4F5F8', dark: '#10131B', usage: 'Application canvas' },
    { name: 'surface', label: 'Surface', light: '#FFFFFF', dark: '#181D28', usage: 'Cards, panels, and inputs' },
    { name: 'text', label: 'Text', light: '#242E40', dark: '#F0F2F7', usage: 'Primary readable content' },
    { name: 'border', label: 'Border', light: '#CCD3DF', dark: '#323A4A', usage: 'Dividers and outlines' },
    { name: 'success', label: 'Success', light: '#175B43', dark: '#A4DCC1', usage: 'Positive feedback and status' },
    { name: 'warning', label: 'Warning', light: '#854D0E', dark: '#FCD34D', usage: 'Caution and review status' },
    { name: 'error', label: 'Error', light: '#B91C1C', dark: '#FDA4AF', usage: 'Validation and error feedback' },
  ],
  fontFamilies: {
    sans: { label: 'Inter', stack: 'Inter, system-ui, sans-serif' },
    mono: { label: 'Roboto Mono', stack: '"Roboto Mono", Consolas, monospace' },
  },
  fontWeights: [
    { label: 'Regular', value: 400 },
    { label: 'Medium', value: 500 },
    { label: 'Semibold', value: 600 },
    { label: 'Bold', value: 700 },
  ],
  typography: [
    { name: 'type.heading', label: 'Heading', fontFamily: 'sans', weight: 700, sizePx: 32, lineHeight: 1.2, sample: 'A clear page heading' },
    { name: 'type.body', label: 'Body', fontFamily: 'sans', weight: 400, sizePx: 16, lineHeight: 1.5, sample: 'Readable body text for interface content.' },
    { name: 'type.caption', label: 'Caption', fontFamily: 'sans', weight: 400, sizePx: 12, lineHeight: 1.4, sample: 'Supportive caption and metadata' },
    { name: 'type.label', label: 'Label', fontFamily: 'sans', weight: 600, sizePx: 14, lineHeight: 1.4, sample: 'Form label' },
  ],
  spacing: [
    { name: 'space-1', pixels: 4 },
    { name: 'space-2', pixels: 8 },
    { name: 'space-3', pixels: 12 },
    { name: 'space-4', pixels: 16 },
    { name: 'space-5', pixels: 20 },
    { name: 'space-6', pixels: 24 },
    { name: 'space-8', pixels: 32 },
    { name: 'space-12', pixels: 48 },
  ],
  radii: [
    { name: 'radius-none', label: 'None', value: '0px' },
    { name: 'radius-sm', label: 'Small', value: '4px' },
    { name: 'radius-control', label: 'Control', value: '8px' },
    { name: 'radius-card', label: 'Card', value: '12px' },
    { name: 'radius-full', label: 'Full', value: '9999px' },
  ],
  shadows: [
    { name: 'shadow-none', label: 'None', light: 'none', dark: 'none' },
    { name: 'shadow-card', label: 'Card', light: '0 1px 2px rgb(16 19 27 / 0.08)', dark: '0 1px 3px rgb(0 0 0 / 0.28)' },
    { name: 'shadow-floating', label: 'Floating', light: '0 10px 28px rgb(16 19 27 / 0.14)', dark: '0 12px 32px rgb(0 0 0 / 0.38)' },
  ],
  breakpoints: [
    { name: 'breakpoint-mobile', device: 'mobile', label: 'Mobile', minWidth: 0, maxWidth: 639, diagramWidthPercent: 38 },
    { name: 'breakpoint-tablet', device: 'tablet', label: 'Tablet', minWidth: 640, maxWidth: 1023, diagramWidthPercent: 66 },
    { name: 'breakpoint-desktop', device: 'desktop', label: 'Desktop', minWidth: 1024, diagramWidthPercent: 100 },
  ],
} satisfies DesignSystemDemoData
