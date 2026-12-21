import { Link } from 'react-router-dom'
import { ArrowRight, Server, Shield, Cpu, Database, Zap, Globe, Layers } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { cn } from '@/utils/cn'

const productCategories = [
  {
    title: 'Cloud Infrastructure',
    description: 'Multi-cloud provisioning, networking, and governance with IaC and GitOps.',
    icon: Server,
    iconColor: 'brand',
    features: ['Terraform & Pulumi', 'Multi-cloud networking', 'Auto-scaling policies', 'Cost optimization'],
    cta: 'Explore Cloud',
    href: '/products?category=cloud',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'Security Suite',
    description: 'Zero-trust architecture, continuous compliance, and automated threat remediation.',
    icon: Shield,
    iconColor: 'brand',
    features: ['SOC2, ISO27001, FedRAMP', 'Policy-as-code', 'Real-time threat detection', 'Automated audit trails'],
    cta: 'Explore Security',
    href: '/products?category=security',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'DevOps Platform',
    description: 'CI/CD, GitOps, service mesh, and platform engineering for modern software delivery.',
    icon: Cpu,
    iconColor: 'brand',
    features: ['GitOps & ArgoCD', 'Service mesh (Istio)', 'Kubernetes operators', 'Developer portals'],
    cta: 'Explore DevOps',
    href: '/products?category=devops',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'Data & Analytics',
    description: 'Real-time data lakes, streaming analytics, and ML-powered business intelligence.',
    icon: Database,
    iconColor: 'brand',
    features: ['Data lakes & warehouses', 'Stream processing', 'MLOps pipelines', 'Real-time dashboards'],
    cta: 'Explore Data',
    href: '/products?category=data',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'AI Services',
    description: 'Generative AI, MLOps, and AI-powered operations for intelligent automation.',
    icon: Zap,
    iconColor: 'brand',
    features: ['LLM fine-tuning', 'RAG pipelines', 'AI agents', 'Predictive analytics'],
    cta: 'Explore AI',
    href: '/products?category=ai',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'Enterprise Apps',
    description: 'Custom applications, integrations, and digital workplace solutions.',
    icon: Globe,
    iconColor: 'brand',
    features: ['Low-code platform', 'API management', 'Identity & access', 'Workflow automation'],
    cta: 'Explore Apps',
    href: '/products?category=apps',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'Digital Workplace',
    description: 'Collaboration, productivity, and employee experience tools for distributed teams.',
    icon: Layers,
    iconColor: 'brand',
    features: ['Unified communications', 'Virtual desktop', 'Endpoint management', 'Analytics & insights'],
    cta: 'Explore Workplace',
    href: '/products?category=digital',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
  {
    title: 'Managed Services',
    description: '24/7 operations, support, and strategic advisory for your cloud journey.',
    icon: Server,
    iconColor: 'brand',
    features: ['Cloud operations', 'Security monitoring', 'Cost management', 'Architecture review'],
    cta: 'Explore Services',
    href: '/products?category=managed',
    gradient: 'from-brand/20 to-brand/5',
    borderColor: 'brand',
  },
]

export function ProductOverview() {
  return (
    <Section padding="lg" aria-labelledby="product-overview-heading">
      <div className="max-w-3xl mx-auto text-center mb-16">
        <Heading
          id="product-overview-heading"
          variant="display-m"
          level={2}
          color="primary"
          balanced
          className="mb-6"
        >
          Complete IT Infrastructure Platform
        </Heading>
        <Text variant="body-xl" color="secondary" className="text-balance">
          Eight integrated product categories — one platform to run your entire IT estate.
        </Text>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
        {productCategories.map((product) => (
          <Card
            key={product.title}
            variant="feature"
            className="relative overflow-hidden border-l-4"
            style={{ borderColor: `var(--color-${product.borderColor})` }}
          >
            <div className={`absolute inset-0 bg-gradient-to-br ${product.gradient}`} aria-hidden="true" />
            <CardContent className="relative h-full flex flex-col p-6 md:p-8">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-neutral-800/50 border border-neutral-700 mb-4">
                <product.icon className={cn("w-6 h-6", product.iconColor)} aria-hidden="true" />
              </div>
              <Heading variant="heading-m" color="primary" className="mb-3">
                {product.title}
              </Heading>
              <Text variant="body-m" color="secondary" className="mb-4">
                {product.description}
              </Text>
              <ul className="space-y-2 mb-6 flex-1">
                {product.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-body-s text-neutral-300">
                    <svg className="w-4 h-4 text-success-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>
              <Button variant="ghost" asChild className="w-full md:w-auto gap-2 justify-start">
                <Link to={product.href}>{product.cta}</Link>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  )
}