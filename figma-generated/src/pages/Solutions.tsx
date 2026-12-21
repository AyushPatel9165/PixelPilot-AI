import { Link } from 'react-router-dom'
import { ArrowRight, Server, GitBranch, Shield, Database, Cpu, Monitor, Briefcase, Zap, Cloud, Lock, Brain, Layers, Rocket } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'

const useCases = [
  { name: 'Cloud Migration', description: 'Seamless migration to cloud infrastructure with zero downtime', icon: Cloud, href: '/solutions/cloud-migration' },
  { name: 'DevOps Transformation', description: 'Automate CI/CD pipelines and accelerate software delivery', icon: GitBranch, href: '/solutions/devops-transformation' },
  { name: 'Zero Trust Security', description: 'Implement zero trust architecture for modern threat protection', icon: Lock, href: '/solutions/zero-trust-security' },
  { name: 'Data Modernization', description: 'Modernize data platforms for real-time analytics and AI', icon: Database, href: '/solutions/data-modernization' },
  { name: 'AI Adoption', description: 'Integrate AI/ML models into production workflows at scale', icon: Brain, href: '/solutions/ai-adoption' },
  { name: 'Application Modernization', description: 'Refactor legacy apps to cloud-native microservices', icon: Layers, href: '/solutions/app-modernization' },
  { name: 'Digital Workplace', description: 'Enable secure remote collaboration and productivity', icon: Monitor, href: '/solutions/digital-workplace' },
  { name: 'Cost Optimization', description: 'Reduce cloud spend by up to 40% with intelligent optimization', icon: Zap, href: '/solutions/cost-optimization' },
  { name: 'Compliance & Governance', description: 'Automated compliance monitoring and audit-ready reporting', icon: Shield, href: '/solutions/compliance-governance' },
]

const roles = [
  { name: 'CTO / VP Engineering', description: 'Strategic technology leadership and architecture decisions', icon: Server, href: '/solutions/cto' },
  { name: 'DevOps Engineers', description: 'Infrastructure automation, CI/CD, and platform engineering', icon: GitBranch, href: '/solutions/devops-engineers' },
  { name: 'Security Teams', description: 'Threat detection, compliance, and zero trust implementation', icon: Shield, href: '/solutions/security-teams' },
  { name: 'Data Engineers', description: 'Data pipelines, real-time analytics, and ML infrastructure', icon: Database, href: '/solutions/data-engineers' },
  { name: 'AI/ML Engineers', description: 'Model training, deployment, and MLOps at scale', icon: Cpu, href: '/solutions/ai-ml-engineers' },
  { name: 'IT Operations', description: 'Infrastructure management, monitoring, and incident response', icon: Monitor, href: '/solutions/it-operations' },
]

const organizations = [
  { name: 'Enterprise', description: 'Security, compliance, and scale for large organizations', icon: Shield, href: '/solutions/enterprise' },
  { name: 'Startups', description: 'Scalable infrastructure that grows with your business', icon: Rocket, href: '/solutions/startups' },
  { name: 'Public Sector', description: 'FedRAMP authorized solutions for government agencies', icon: Briefcase, href: '/solutions/public-sector' },
]

export function Solutions() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="solutions-hero-heading">
        <div className="max-w-3xl mx-auto text-center">
          <Heading
            id="solutions-hero-heading"
            variant="display-l"
            level={1}
            color="primary"
            balanced
            className="mb-6"
          >
            IT Solutions for Every Business Need
          </Heading>
          <Text variant="body-xl" color="secondary" className="text-balance">
            From cloud infrastructure to AI adoption, DevCore delivers enterprise-grade solutions that scale with your business.
          </Text>
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="use-cases-heading">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-12">
            <div>
              <Heading id="use-cases-heading" variant="heading-l" color="primary" className="mb-2">
                Solutions by Use Case
              </Heading>
              <Text variant="body-m" color="secondary">
                Common IT challenges and how DevCore solves them
              </Text>
            </div>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {useCases.map((useCase) => (
              <Card key={useCase.name} variant="feature" className="group">
                <CardContent className="p-6 h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-500/20 mb-4 group-hover:bg-brand-500/30 transition-colors">
                    <useCase.icon className="w-6 h-6 brand-400" aria-hidden="true" />
                  </div>
                  <Heading variant="heading-s" color="primary" className="mb-2">
                    {useCase.name}
                  </Heading>
                  <Text variant="body-s" color="secondary" className="mb-4 flex-1">
                    {useCase.description}
                  </Text>
                  <Link
                    to={useCase.href}
                    className="inline-flex items-center gap-1 text-body-s font-medium brand-400 hover:brand-300 transition-colors"
                  >
                    Learn more
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </Section>

      <Section variant="alt" padding="lg" aria-labelledby="roles-heading">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <Heading id="roles-heading" variant="heading-l" color="primary" className="mb-2">
              Built for Your Role
            </Heading>
            <Text variant="body-m" color="secondary">
              Tailored solutions for every member of your technology team
            </Text>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {roles.map((role) => (
              <Card key={role.name} variant="feature" className="text-center p-8">
                <CardContent className="flex flex-col h-full">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-500/20 mb-6 mx-auto">
                    <role.icon className="w-8 h-8 brand-400" aria-hidden="true" />
                  </div>
                  <Heading variant="heading-m" color="primary" className="mb-3">
                    {role.name}
                  </Heading>
                  <Text variant="body-m" color="secondary" className="mb-6 flex-1">
                    {role.description}
                  </Text>
                  <Link
                    to={role.href}
                    className="inline-flex items-center gap-1 text-body-s font-medium brand-400 hover:brand-300 transition-colors"
                  >
                    Explore for {role.name.toLowerCase()}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="organizations-heading">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <Heading id="organizations-heading" variant="heading-l" color="primary" className="mb-2">
              Solutions for Your Organization
            </Heading>
            <Text variant="body-m" color="secondary">
              Specialized offerings for different organization types and sizes
            </Text>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {organizations.map((org) => (
              <Card key={org.name} variant="feature" className="p-8">
                <CardContent className="flex flex-col h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-500/20 mb-4">
                    <org.icon className="w-6 h-6 brand-400" aria-hidden="true" />
                  </div>
                  <Heading variant="heading-m" color="primary" className="mb-3">
                    {org.name}
                  </Heading>
                  <Text variant="body-m" color="secondary" className="mb-6 flex-1">
                    {org.description}
                  </Text>
                  <Link
                    to={org.href}
                    className="inline-flex items-center gap-1 text-body-s font-medium brand-400 hover:brand-300 transition-colors"
                  >
                    Learn more
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </Section>

      <Section variant="alt" padding="lg" className="text-center">
        <Heading variant="heading-l" color="primary" className="mb-4">
          Ready to Transform Your IT Infrastructure?
        </Heading>
        <Text variant="body-l" color="secondary" className="mb-8 max-w-2xl mx-auto">
          Join thousands of companies using DevCore to modernize, secure, and scale their technology stack.
        </Text>
        <Button size="lg" asChild className="gap-2">
          <Link to="/contact">Talk to Sales</Link>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </Button>
      </Section>
    </>
  )
}