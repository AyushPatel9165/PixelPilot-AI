import { Link } from 'react-router-dom'
import { ArrowRight, Server, Shield, Database, Cpu, Zap, Globe, Users, Lock } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Logo, Wordmark } from '@/components/ui/Logo'
import { Container } from '@/components/layout'

const features = [
  {
    title: 'Cloud Infrastructure',
    description: 'Scalable, secure cloud platforms with multi-region support and automated failover.',
    icon: Server,
  },
  {
    title: 'Zero-Trust Security',
    description: 'Identity-based access, continuous verification, and end-to-end encryption by default.',
    icon: Shield,
  },
  {
    title: 'Data Intelligence',
    description: 'Real-time analytics, data lakes, and ML-powered insights across your infrastructure.',
    icon: Database,
  },
  {
    title: 'DevOps Automation',
    description: 'GitOps, CI/CD pipelines, and infrastructure-as-code for rapid, reliable deployments.',
    icon: Cpu,
  },
  {
    title: 'AI-Powered Operations',
    description: 'Predictive scaling, anomaly detection, and autonomous incident response.',
    icon: Zap,
  },
  {
    title: 'Multi-Cloud Management',
    description: 'Unified control plane for AWS, Azure, GCP with cost optimization and governance.',
    icon: Globe,
  },
  {
    title: 'Platform Engineering',
    description: 'Internal developer platforms, self-service infrastructure, and golden paths.',
    icon: Users,
  },
  {
    title: 'Compliance & Governance',
    description: 'Automated compliance checks, audit trails, and policy-as-code enforcement.',
    icon: Lock,
  },
]

const integrations = [
  { name: 'AWS', description: 'Native integration with EC2, EKS, RDS, and 200+ AWS services' },
  { name: 'Azure', description: 'Deep Azure integration with AKS, Functions, and Azure AD' },
  { name: 'GCP', description: 'GKE, Cloud Run, BigQuery, and Google Cloud security services' },
  { name: 'Kubernetes', description: 'Full K8s lifecycle management across clusters and clouds' },
  { name: 'Terraform', description: 'Infrastructure as code with state management and drift detection' },
  { name: 'Datadog', description: 'Observability integration with metrics, logs, and traces' },
]

export function Design() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="design-hero-heading">
        <Container>
          <div className="max-w-4xl mx-auto text-center">
            <Badge variant="brand" size="lg" className="mb-6">New</Badge>
            <Link to="/" className="inline-flex items-center gap-2 mb-6" aria-label="DevCore home">
              <Logo product="devcore" size="xl" />
              <Wordmark size="lg" />
            </Link>
            <Heading
              id="design-hero-heading"
              variant="display-l"
              level={1}
              color="primary"
              balanced
              className="mb-6"
            >
              Build your IT infrastructure on DevCore
            </Heading>
            <Text variant="body-xl" color="secondary" className="mb-10 max-w-2xl mx-auto text-balance">
              Cloud infrastructure, DevOps automation, security, and AI-powered operations — all in one platform.
            </Text>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild className="gap-2">
                <Link to="/signup">Start free trial</Link>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <Link to="/contact">Contact sales</Link>
              </Button>
            </div>
          </div>
        </Container>
      </Section>

      <Section padding="lg" aria-labelledby="features-heading">
        <Container>
          <div className="max-w-3xl mx-auto text-center mb-16">
            <Heading id="features-heading" variant="heading-l" color="primary" className="mb-4">
              Everything you need for modern IT operations
            </Heading>
            <Text variant="body-l" color="secondary">
              Powerful features built for enterprise-scale infrastructure
            </Text>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} variant="feature" className="group">
                <CardContent className="p-6 h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand/20 mb-4 group-hover:bg-brand/30 transition-colors">
                    <feature.icon className="w-6 h-6 brand" aria-hidden="true" />
                  </div>
                  <Heading variant="heading-m" color="primary" className="mb-3">
                    {feature.title}
                  </Heading>
                  <Text variant="body-m" color="secondary">
                    {feature.description}
                  </Text>
                </CardContent>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section variant="alt" padding="lg" aria-labelledby="integrations-heading">
        <Container>
          <div className="max-w-3xl mx-auto text-center mb-16">
            <Heading id="integrations-heading" variant="heading-l" color="primary" className="mb-4">
              Works with your stack
            </Heading>
            <Text variant="body-l" color="secondary">
              Integrations that fit into your existing workflow
            </Text>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {integrations.map((integration) => (
              <Card key={integration.name} variant="feature">
                <CardContent className="p-6">
                  <Heading variant="heading-s" color="primary" className="mb-2">
                    {integration.name}
                  </Heading>
                  <Text variant="body-s" color="secondary">
                    {integration.description}
                  </Text>
                </CardContent>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section padding="lg" className="text-center" aria-labelledby="cta-heading">
        <Container size="narrow">
          <Heading id="cta-heading" variant="heading-l" color="primary" className="mb-4">
            Ready to transform your infrastructure?
          </Heading>
          <Text variant="body-l" color="secondary" className="mb-8">
            Join thousands of teams using DevCore to build, secure, and scale their IT operations.
          </Text>
          <Button size="lg" asChild className="gap-2">
            <Link to="/signup">Start free trial</Link>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Button>
        </Container>
      </Section>
    </>
  )
}