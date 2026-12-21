export interface PricingTier {
  name: string
  slug: string
  description: string
  monthlyPrice: number
  annualPrice: number
  badge?: string
  badgeColor?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'brand'
  features: string[]
  cta: string
  ctaVariant: 'primary' | 'secondary' | 'ghost'
  popular?: boolean
  limitations?: string[]
}

export const pricingTiers: PricingTier[] = [
  {
    name: 'Starter',
    slug: 'starter',
    description: 'For startups and small teams getting started',
    monthlyPrice: 0,
    annualPrice: 0,
    features: [
      'Up to 5 team members',
      '1 Cloud project',
      'Basic CI/CD pipelines',
      'Standard security features',
      'Community support',
      '100 GB storage',
      'Basic monitoring',
    ],
    limitations: [
      'No advanced DevOps features',
      'No dedicated support',
      'No custom integrations',
      'No compliance certifications',
    ],
    cta: 'Get started for free',
    ctaVariant: 'primary',
  },
  {
    name: 'Professional',
    slug: 'professional',
    description: 'For growing teams needing more power',
    monthlyPrice: 49,
    annualPrice: 39,
    badge: 'Most popular',
    badgeColor: 'brand',
    popular: true,
    features: [
      'Up to 25 team members',
      'Unlimited cloud projects',
      'Advanced CI/CD with GitOps',
      'Full security suite',
      'Email & chat support',
      '1 TB storage',
      'Advanced monitoring & alerts',
      'Custom integrations',
      'SSO (SAML/OIDC)',
      'Audit logs',
    ],
    limitations: [
      'No enterprise compliance',
      'No dedicated success manager',
      'Limited data residency options',
    ],
    cta: 'Start free trial',
    ctaVariant: 'primary',
  },
  {
    name: 'Business',
    slug: 'business',
    description: 'For established companies scaling operations',
    monthlyPrice: 199,
    annualPrice: 159,
    badge: 'Best for teams',
    badgeColor: 'success',
    features: [
      'Up to 100 team members',
      'Unlimited everything',
      'Enterprise-grade DevOps platform',
      'Zero-trust security suite',
      'Priority 24/7 support',
      '10 TB storage',
      'Full observability stack',
      'Unlimited custom integrations',
      'Advanced SSO & SCIM',
      'Compliance dashboards (SOC2, ISO)',
      'Data residency controls',
      'Dedicated customer success',
    ],
    cta: 'Contact sales',
    ctaVariant: 'secondary',
  },
  {
    name: 'Enterprise',
    slug: 'enterprise',
    description: 'For large organizations with custom needs',
    monthlyPrice: 0,
    annualPrice: 0,
    badge: 'Custom pricing',
    badgeColor: 'info',
    features: [
      'Unlimited team members',
      'Multi-cloud & hybrid deployments',
      'Custom SLA & terms',
      'Dedicated infrastructure options',
      'Advanced compliance (FedRAMP, HIPAA)',
      'Unlimited storage',
      'Full platform customization',
      'Private cloud deployment',
      '24/7 dedicated support team',
      'Custom training & onboarding',
      'Executive business reviews',
      'Data sovereignty guarantees',
    ],
    cta: 'Contact sales',
    ctaVariant: 'ghost',
  },
]

export const featureComparison = [
  {
    category: 'Team & Projects',
    features: [
      { name: 'Team members', starter: '5', professional: '25', business: '100', enterprise: 'Unlimited' },
      { name: 'Cloud projects', starter: '1', professional: 'Unlimited', business: 'Unlimited', enterprise: 'Unlimited' },
      { name: 'Storage', starter: '100 GB', professional: '1 TB', business: '10 TB', enterprise: 'Unlimited' },
      { name: 'Custom domains', starter: '—', professional: '✓', business: '✓', enterprise: '✓' },
    ],
  },
  {
    category: 'DevOps & CI/CD',
    features: [
      { name: 'Build minutes/month', starter: '500', professional: '10,000', business: '100,000', enterprise: 'Unlimited' },
      { name: 'Concurrent builds', starter: '1', professional: '10', business: '50', enterprise: 'Unlimited' },
      { name: 'GitOps workflows', starter: '—', professional: '✓', business: '✓', enterprise: '✓' },
      { name: 'Policy-as-code', starter: '—', professional: '—', business: '✓', enterprise: '✓' },
      { name: 'Release management', starter: 'Basic', professional: 'Advanced', business: 'Enterprise', enterprise: 'Custom' },
    ],
  },
  {
    category: 'Security & Compliance',
    features: [
      { name: 'Zero-trust network', starter: '—', professional: '✓', business: '✓', enterprise: '✓' },
      { name: 'Threat detection', starter: 'Basic', professional: 'Advanced', business: 'Enterprise', enterprise: 'Custom' },
      { name: 'SSO (SAML/OIDC)', starter: '—', professional: '✓', business: '✓', enterprise: '✓' },
      { name: 'SCIM provisioning', starter: '—', professional: '—', business: '✓', enterprise: '✓' },
      { name: 'Audit logs', starter: '7 days', professional: '90 days', business: '1 year', enterprise: 'Unlimited' },
      { name: 'Compliance certifications', starter: '—', professional: 'SOC2', business: 'SOC2, ISO', enterprise: 'All + Custom' },
      { name: 'Data residency', starter: '—', professional: '—', business: 'Regional', enterprise: 'Global + Custom' },
    ],
  },
  {
    category: 'Infrastructure & Monitoring',
    features: [
      { name: 'Kubernetes clusters', starter: '—', professional: '5', business: '50', enterprise: 'Unlimited' },
      { name: 'Serverless functions', starter: '100/day', professional: '10K/day', business: '1M/day', enterprise: 'Unlimited' },
      { name: 'Global CDN', starter: '—', professional: '✓', business: '✓', enterprise: '✓' },
      { name: 'Observability suite', starter: 'Basic', professional: 'Full', business: 'Advanced', enterprise: 'Custom' },
      { name: 'Auto-scaling', starter: '—', professional: '✓', business: '✓', enterprise: '✓' },
      { name: 'Disaster recovery', starter: '—', professional: '—', business: 'RPO 1hr', enterprise: 'RPO 15min' },
    ],
  },
  {
    category: 'Support & Success',
    features: [
      { name: 'Community support', starter: '✓', professional: '✓', business: '✓', enterprise: '✓' },
      { name: 'Email & chat support', starter: '—', professional: 'Business hours', business: '24/7', enterprise: '24/7 Dedicated' },
      { name: 'Phone support', starter: '—', professional: '—', business: 'Business hours', enterprise: '24/7' },
      { name: 'Customer success manager', starter: '—', professional: '—', business: 'Shared', enterprise: 'Dedicated' },
      { name: 'Training & onboarding', starter: 'Self-serve', professional: 'Guided', business: 'Custom', enterprise: 'Executive' },
      { name: 'Business reviews', starter: '—', professional: 'Quarterly', business: 'Monthly', enterprise: 'Executive' },
    ],
  },
]

export const faqs = [
  {
    question: 'What\'s the difference between monthly and annual billing?',
    answer: 'Annual billing gives you a 20% discount compared to monthly billing. You\'ll be billed once per year for the full amount.',
  },
  {
    question: 'Can I change plans later?',
    answer: 'Yes, you can upgrade or downgrade at any time. Upgrades take effect immediately, while downgrades take effect at the end of your billing cycle.',
  },
  {
    question: 'What happens when my free trial ends?',
    answer: 'You\'ll be prompted to choose a plan. If you don\'t upgrade, your account will revert to the Starter plan with its limitations.',
  },
  {
    question: 'Do you offer discounts for education or non-profits?',
    answer: 'Yes! Eligible educational institutions, non-profits, and open-source projects can get 50% off Professional and Business plans. Contact sales to verify.',
  },
  {
    question: 'What payment methods do you accept?',
    answer: 'We accept all major credit cards, ACH transfers, and wire transfers for annual Business and Enterprise plans.',
  },
  {
    question: 'Can I purchase additional storage or build minutes?',
    answer: 'Yes, add-ons are available for all paid plans. Contact sales for custom requirements.',
  },
]