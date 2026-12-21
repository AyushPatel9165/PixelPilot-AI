export interface Product {
  id: string
  name: string
  slug: string
  category: 'cloud' | 'devops' | 'security' | 'data' | 'ai' | 'apps'
  tagline: string
  description: string
  color: string
  icon: string
  features: string[]
  href: string
}

export const products: Product[] = [
  {
    id: 'cloud',
    name: 'Cloud Infrastructure',
    slug: 'cloud',
    category: 'cloud',
    tagline: 'Scalable cloud hosting & compute',
    description: 'Enterprise-grade cloud infrastructure with global availability, auto-scaling, and 99.99% uptime SLA.',
    color: '#7C5CFF',
    icon: 'cloud',
    features: ['Multi-cloud management', 'Auto-scaling groups', 'Global CDN', 'Kubernetes service', 'Serverless functions'],
    href: '/products',
  },
  {
    id: 'devops',
    name: 'DevOps Platform',
    slug: 'devops',
    category: 'devops',
    tagline: 'CI/CD, automation & deployment',
    description: 'Complete DevOps toolchain for continuous integration, delivery, and infrastructure as code.',
    color: '#8B5CF6',
    icon: 'devops',
    features: ['Pipeline automation', 'GitOps workflows', 'Infrastructure as code', 'Release management', 'Policy enforcement'],
    href: '/products',
  },
  {
    id: 'security',
    name: 'Security Suite',
    slug: 'security',
    category: 'security',
    tagline: 'Enterprise-grade protection',
    description: 'Zero-trust security platform with threat detection, compliance automation, and identity management.',
    color: '#EF4444',
    icon: 'security',
    features: ['Zero trust network', 'Threat intelligence', 'Compliance automation', 'Identity & access', 'Data encryption'],
    href: '/products',
  },
  {
    id: 'data',
    name: 'Data & Analytics',
    slug: 'data',
    category: 'data',
    tagline: 'Real-time insights & BI',
    description: 'Unified data platform for analytics, machine learning, and real-time business intelligence.',
    color: '#06B6D4',
    icon: 'data',
    features: ['Data warehouse', 'Real-time streaming', 'ML pipelines', 'Visual dashboards', 'Data governance'],
    href: '/products',
  },
  {
    id: 'ai',
    name: 'AI Services',
    slug: 'ai',
    category: 'ai',
    tagline: 'ML models & GenAI integration',
    description: 'Production-ready AI platform with pre-trained models, fine-tuning, and enterprise deployment.',
    color: '#EC4899',
    icon: 'ai',
    features: ['LLM hosting', 'Model fine-tuning', 'RAG pipelines', 'Vector databases', 'AI governance'],
    href: '/products',
  },
  {
    id: 'apps',
    name: 'Enterprise Apps',
    slug: 'apps',
    category: 'apps',
    tagline: 'Custom business applications',
    description: 'Low-code platform for building and deploying custom enterprise applications rapidly.',
    color: '#14B8A6',
    icon: 'apps',
    features: ['Visual app builder', 'Workflow automation', 'API integration', 'Role-based access', 'Mobile responsive'],
    href: '/products',
  },
  {
    id: 'digital-workplace',
    name: 'Digital Workplace',
    slug: 'digital-workplace',
    category: 'apps',
    tagline: 'Collaboration & productivity tools',
    description: 'Modern digital workplace suite for hybrid teams with communication, collaboration, and knowledge management.',
    color: '#F97316',
    icon: 'workplace',
    features: ['Team messaging', 'Video conferencing', 'Document collaboration', 'Knowledge base', 'Project tracking'],
    href: '/products',
  },
  {
    id: 'managed-services',
    name: 'Managed Services',
    slug: 'managed-services',
    category: 'cloud',
    tagline: '24/7 expert cloud operations',
    description: 'Fully managed cloud operations with proactive monitoring, optimization, and dedicated support.',
    color: '#A855F7',
    icon: 'managed',
    features: ['24/7 NOC/SOC', 'Cost optimization', 'Performance tuning', 'Disaster recovery', 'Compliance management'],
    href: '/products',
  },
]

export const productsByCategory = {
  cloud: products.filter(p => p.category === 'cloud'),
  devops: products.filter(p => p.category === 'devops'),
  security: products.filter(p => p.category === 'security'),
  data: products.filter(p => p.category === 'data'),
  ai: products.filter(p => p.category === 'ai'),
  apps: products.filter(p => p.category === 'apps'),
}