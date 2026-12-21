import type { AnalysisDemoSection } from '../types/analysis'

export const analysisDemoSections: AnalysisDemoSection[] = [
  {
    id: 'overview',
    title: 'Website Overview',
    summary: 'Illustrative summary for previewing this workspace.',
    details: [
      'Example: a product landing page introduces a value proposition and a primary action.',
      'No website or uploaded image has been inspected.',
    ],
  },
  {
    id: 'structure',
    title: 'Page Structure',
    summary: 'Example page hierarchy; these routes are not from your project.',
    details: ['Home', 'Features', 'Pricing', 'Contact'],
  },
  {
    id: 'navigation',
    title: 'Navigation and Routes',
    summary: 'Sample navigation inventory for a fictional product site.',
    details: ['Product', 'Solutions', 'Resources', 'Pricing', 'Sign in'],
  },
  {
    id: 'palette',
    title: 'Color Palette',
    summary: 'Illustrative PixelPilot UI colors, not colors extracted from your source.',
    details: ['Sample palette tokens only.'],
    colors: [
      { name: 'Indigo', value: '#4549A8' },
      { name: 'Canvas', value: '#F4F5F8' },
      { name: 'Ink', value: '#242E40' },
      { name: 'Border', value: '#CCD3DF' },
    ],
  },
  {
    id: 'typography',
    title: 'Typography',
    summary: 'Example type pairing for a hypothetical dashboard.',
    details: ['Inter — sample interface and heading font', 'Roboto Mono — sample metadata font'],
  },
  {
    id: 'layout',
    title: 'Layout and Spacing',
    summary: 'Sample layout notes, not observations of your website.',
    details: ['12-column desktop grid', '24 px sample section gap', '8 px sample spacing base'],
  },
  {
    id: 'components',
    title: 'UI Components',
    summary: 'Illustrative component inventory for the demo preview.',
    details: ['Top navigation and primary button', 'Summary cards and status badge', 'Labeled form fields'],
  },
  {
    id: 'responsive',
    title: 'Responsive Observations',
    summary: 'Example responsive behavior only; no viewport testing has occurred.',
    details: ['Navigation may collapse on narrow screens', 'Cards may stack to one column on mobile'],
  },
  {
    id: 'interactions',
    title: 'Interactions and Forms',
    summary: 'Example interaction checklist for a fictional site.',
    details: ['Menu open and close', 'Required-field feedback', 'Submit, success, and error states'],
  },
]
