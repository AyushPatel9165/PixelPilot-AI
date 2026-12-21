import { Company } from '@/data/companies'

export const companyLogos: Record<string, React.ReactNode> = {
  airbnb: (
    <svg viewBox="0 0 98 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M49 0C21.95 0 0 21.95 0 49s21.95 49 49 49 49-21.95 49-49S76.05 0 49 0zm0 88.25C27.14 88.25 9.75 70.86 9.75 49S27.14 9.75 49 9.75 88.25 27.14 88.25 49 70.86 88.25 49 88.25z" fill="currentColor"/>
      <path d="M34.5 49c0-8.284 6.716-15 15-15s15 6.716 15 15-6.716 15-15 15-15-6.716-15-15zm0-2.5c6.9 0 12.5 5.6 12.5 12.5S41.4 71.5 34.5 71.5 22 65.9 22 59 27.6 46.5 34.5 46.5z" fill="white"/>
    </svg>
  ),
  atlassian: (
    <svg viewBox="0 0 155 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M0 32L77.5 0 155 32H0z" fill="currentColor"/>
      <path d="M38.75 12L77.5 28 116.25 12H38.75z" fill="white"/>
    </svg>
  ),
  dropbox: (
    <svg viewBox="0 0 124 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M62 0L0 24v8l62 24 62-24V24L62 0zm0 32L12.4 14.4v11.2L62 37.6l49.6-12V14.4L62 32z" fill="currentColor"/>
    </svg>
  ),
  duolingo: (
    <svg viewBox="0 0 107 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M53.5 0C23.96 0 0 23.96 0 53.5S23.96 107 53.5 107 107 83.04 107 53.5 83.04 0 53.5 0zm0 94.5C30.9 94.5 12 75.6 12 53.5S30.9 12.5 53.5 12.5 95 31.4 95 53.5 76.1 94.5 53.5 94.5z" fill="#58CC02"/>
      <path d="M53.5 23c-3.3 0-6 2.7-6 6v20c0 3.3 2.7 6 6 6s6-2.7 6-6V29c0-3.3-2.7-6-6-6zm0 38c-2.2 0-4-1.8-4-4V29c0-2.2 1.8-4 4-4s4 1.8 4 4v28c0 2.2-1.8 4-4 4z" fill="white"/>
    </svg>
  ),
  github: (
    <svg viewBox="0 0 87 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M43.5 0C19.5 0 0 19.5 0 43.5s19.5 43.5 43.5 43.5 43.5-19.5 43.5-43.5S67.5 0 43.5 0zm0 77C25 77 10 62 10 43.5S25 10 43.5 10 77 25 77 43.5 62 77 43.5 77z" fill="currentColor"/>
      <path d="M28 43.5c0-5.5 4.5-10 10-10s10 4.5 10 10-4.5 10-10 10-10-4.5-10-10zm15 0c0 8.3-6.7 15-15 15s-15-6.7-15-15 6.7-15 15-15 15 6.7 15 15z" fill="white"/>
    </svg>
  ),
  'mercado-libre': (
    <svg viewBox="0 0 380 56" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <text x="0" y="40" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="40" fill="currentColor">Mercado Libre</text>
    </svg>
  ),
  microsoft: (
    <svg viewBox="0 0 120 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="0" y="0" width="56" height="56" rx="4" fill="#F25022"/>
      <rect x="64" y="0" width="56" height="56" rx="4" fill="#7FBA00"/>
      <rect x="0" y="64" width="56" height="56" rx="4" fill="#00A4EF"/>
      <rect x="64" y="64" width="56" height="56" rx="4" fill="#FFB900"/>
    </svg>
  ),
  netflix: (
    <svg viewBox="0 0 84 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M0 0h84v32H0z" fill="#E50914"/>
      <path d="M12 8h60v16H12z" fill="none" stroke="white" strokeWidth="4"/>
      <path d="M24 8v16M42 8v16M60 8v16" stroke="white" strokeWidth="4"/>
    </svg>
  ),
  pentagram: (
    <svg viewBox="0 0 130 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <text x="0" y="24" fontFamily="Georgia, serif" fontWeight="bold" fontSize="24" fill="currentColor">PENTAGRAM</text>
    </svg>
  ),
  slack: (
    <svg viewBox="0 0 97 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M48.5 0C21.7 0 0 21.7 0 48.5S21.7 97 48.5 97 97 75.3 97 48.5 75.3 0 48.5 0zm0 85.5C28.2 85.5 11.5 68.8 11.5 48.5S28.2 11.5 48.5 11.5 85.5 28.2 85.5 48.5 68.8 85.5 48.5 85.5z" fill="#4A154B"/>
      <path d="M24 36h49v6H24zM24 48h32v6H24zM24 60h16v6H24z" fill="white"/>
    </svg>
  ),
  stripe: (
    <svg viewBox="0 0 66 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M66 0H0v32h66V0z" fill="#635BFF"/>
      <text x="33" y="22" fontFamily="system-ui, sans-serif" fontWeight="bold" fontSize="20" fill="white" textAnchor="middle">STRIPE</text>
    </svg>
  ),
  nytimes: (
    <svg viewBox="0 0 180 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <text x="0" y="24" fontFamily="Georgia, serif" fontWeight="bold" fontSize="24" fill="currentColor">The New York Times</text>
    </svg>
  ),
  zoom: (
    <svg viewBox="0 0 86 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M43 0C19.3 0 0 19.3 0 43s19.3 43 43 43 43-19.3 43-43S66.7 0 43 0zm0 77.4C24.1 77.4 8.6 61.9 8.6 43S24.1 8.6 43 8.6 77.4 24.1 77.4 43 61.9 77.4 43 77.4z" fill="#2D8CFF"/>
      <path d="M28 43c0-8.3 6.7-15 15-15s15 6.7 15 15-6.7 15-15 15-15-6.7-15-15zm0-2.5c6.9 0 12.5 5.6 12.5 12.5S51.4 66 43 66 30.5 60.4 30.5 53 37.1 40.5 43 40.5z" fill="white"/>
    </svg>
  ),
}

export function CompanyLogo({ company }: { company: Company }) {
  return (
    <span
      className="inline-block h-8 w-auto opacity-60 hover:opacity-100 transition-opacity duration-300 filter grayscale hover:grayscale-0"
      aria-label={company.name}
    >
      {companyLogos[company.logo] || <span className="text-body-s font-medium">{company.name}</span>}
    </span>
  )
}