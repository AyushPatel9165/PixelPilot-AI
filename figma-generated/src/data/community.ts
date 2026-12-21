export interface CommunityCategory {
  id: string
  name: string
  description: string
  thumbnail: string
  href: string
  count: number
  color: string
}

export const communityCategories: CommunityCategory[] = [
  {
    id: 'cloud-infrastructure',
    name: 'Cloud Infrastructure',
    description: 'Terraform modules, Kubernetes configs, and multi-cloud patterns',
    thumbnail: 'cloud-infrastructure',
    href: '/community/cloud-infrastructure',
    count: 2847,
    color: '#7C5CFF',
  },
  {
    id: 'devops-automation',
    name: 'DevOps & Automation',
    description: 'CI/CD pipelines, GitOps workflows, and platform engineering templates',
    thumbnail: 'devops-automation',
    href: '/community/devops-automation',
    count: 1923,
    color: '#00D4AA',
  },
  {
    id: 'security-compliance',
    name: 'Security & Compliance',
    description: 'Zero-trust policies, compliance frameworks, and threat detection rules',
    thumbnail: 'security-compliance',
    href: '/community/security-compliance',
    count: 3456,
    color: '#EC4899',
  },
  {
    id: 'data-analytics',
    name: 'Data & Analytics',
    description: 'Data lake architectures, streaming pipelines, and ML model templates',
    thumbnail: 'data-analytics',
    href: '/community/data-analytics',
    count: 1567,
    color: '#F97316',
  },
  {
    id: 'ai-mlops',
    name: 'AI & MLOps',
    description: 'LLM fine-tuning, RAG pipelines, and AI agent frameworks',
    thumbnail: 'ai-mlops',
    href: '/community/ai-mlops',
    count: 892,
    color: '#8B5CF6',
  },
  {
    id: 'enterprise-apps',
    name: 'Enterprise Applications',
    description: 'Low-code apps, API integrations, and workflow automation templates',
    thumbnail: 'enterprise-apps',
    href: '/community/enterprise-apps',
    count: 1234,
    color: '#06B6D4',
  },
  {
    id: 'digital-workplace',
    name: 'Digital Workplace',
    description: 'Collaboration tools, virtual desktop configs, and productivity dashboards',
    thumbnail: 'digital-workplace',
    href: '/community/digital-workplace',
    count: 2105,
    color: '#6366F1',
  },
  {
    id: 'managed-services',
    name: 'Managed Services',
    description: 'Runbooks, monitoring dashboards, and operational best practices',
    thumbnail: 'managed-services',
    href: '/community/managed-services',
    count: 987,
    color: '#F24E1E',
  },
]

export interface CommunityResource {
  id: string
  title: string
  author: string
  authorAvatar?: string
  category: string
  thumbnail: string
  likes: number
  duplicates: number
  href: string
  tags: string[]
}

export const featuredResources: CommunityResource[] = [
  {
    id: 'aws-landing-zone',
    title: 'AWS Multi-Account Landing Zone',
    author: 'DevCore Team',
    category: 'Cloud Infrastructure',
    thumbnail: 'aws-landing-zone',
    likes: 12400,
    duplicates: 8900,
    href: '/community/file/aws-landing-zone',
    tags: ['AWS', 'Terraform', 'Multi-Account', 'Security Hub'],
  },
  {
    id: 'k8s-gitops-platform',
    title: 'Kubernetes GitOps Platform with ArgoCD',
    author: 'Platform Engineers',
    category: 'DevOps & Automation',
    thumbnail: 'k8s-gitops-platform',
    likes: 8700,
    duplicates: 6200,
    href: '/community/file/k8s-gitops-platform',
    tags: ['Kubernetes', 'ArgoCD', 'GitOps', 'Helm'],
  },
  {
    id: 'zero-trust-network',
    title: 'Zero-Trust Network Architecture',
    author: 'Security Team',
    category: 'Security & Compliance',
    thumbnail: 'zero-trust-network',
    likes: 15600,
    duplicates: 11200,
    href: '/community/file/zero-trust-network',
    tags: ['Zero-Trust', 'Istio', 'OPA', 'SPIFFE'],
  },
  {
    id: 'realtime-data-lake',
    title: 'Real-Time Data Lake with Kafka & Flink',
    author: 'Data Engineers',
    category: 'Data & Analytics',
    thumbnail: 'realtime-data-lake',
    likes: 9800,
    duplicates: 7100,
    href: '/community/file/realtime-data-lake',
    tags: ['Kafka', 'Flink', 'Iceberg', 'Streaming'],
  },
  {
    id: 'rag-pipeline-template',
    title: 'RAG Pipeline for Enterprise Knowledge',
    author: 'AI Team',
    category: 'AI & MLOps',
    thumbnail: 'rag-pipeline-template',
    likes: 6500,
    duplicates: 4800,
    href: '/community/file/rag-pipeline-template',
    tags: ['RAG', 'Vector DB', 'LLM', 'LangChain'],
  },
  {
    id: 'sso-integration-kit',
    title: 'Enterprise SSO Integration Kit',
    author: 'Identity Team',
    category: 'Enterprise Applications',
    thumbnail: 'sso-integration-kit',
    likes: 11200,
    duplicates: 8900,
    href: '/community/file/sso-integration-kit',
    tags: ['SAML', 'OIDC', 'SCIM', 'Okta'],
  },
]

export const communityStats = {
  contributors: '50K+',
  templates: '5K+',
  downloads: '2M+',
  organizations: '500+',
}