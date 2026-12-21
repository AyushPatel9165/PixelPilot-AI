import { Link } from 'react-router-dom'
import { ArrowRight, Zap, GitBranch, Layers, Sparkles, CheckCircle, Shield, Cloud, Cpu, Database, Monitor, Rocket, BarChart, Network } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Logo } from '@/components/ui/Logo'
import { Container } from '@/components/layout'

const features = [
  {
    title: 'AI-Powered Infrastructure',
    description: 'Automate cloud provisioning, scaling, and optimization with intelligent agents that learn your patterns.',
    icon: Cpu,
    details: ['Auto-scaling policies', 'Cost optimization', 'Performance tuning', 'Predictive maintenance'],
  },
  {
    title: 'Zero-Trust Security',
    description: 'Implement comprehensive security posture with continuous verification, least privilege, and automated compliance.',
    icon: Shield,
    details: ['Identity management', 'Network segmentation', 'Threat detection', 'Audit automation'],
  },
  {
    title: 'DevOps Automation',
    description: 'End-to-end CI/CD pipelines, infrastructure as code, and GitOps workflows built for velocity.',
    icon: GitBranch,
    details: ['Pipeline templates', 'Environment promotion', 'Rollback automation', 'Policy as code'],
  },
  {
    title: 'Data Intelligence',
    description: 'Unified data platform with real-time analytics, ML pipelines, and automated governance.',
    icon: Database,
    details: ['Stream processing', 'ML feature store', 'Data lineage', 'Quality monitoring'],
  },
  {
    title: 'Observability Suite',
    description: 'Full-stack monitoring, distributed tracing, and AI-driven anomaly detection across your stack.',
    icon: Monitor,
    details: ['Metrics & logs', 'Distributed tracing', 'SLO management', 'Incident response'],
  },
  {
    title: 'Platform Engineering',
    description: 'Self-service developer platforms with golden paths, templates, and automated governance.',
    icon: Rocket,
    details: ['Service catalog', 'Template marketplace', 'Compliance gates', 'Developer portals'],
  },
]

const capabilities = [
  { name: 'Infrastructure as Code', icon: Cloud },
  { name: 'GitOps & ArgoCD', icon: GitBranch },
  { name: 'Service Mesh', icon: Network },
  { name: 'Serverless', icon: Zap },
  { name: 'Kubernetes', icon: Layers },
  { name: 'MLOps', icon: Cpu },
  { name: 'Data Lakes', icon: Database },
  { name: 'Real-time Analytics', icon: BarChart },
  { name: 'Security Scanning', icon: Shield },
  { name: 'Cost Management', icon: Rocket },
  { name: 'Disaster Recovery', icon: Monitor },
  { name: 'Multi-cloud', icon: Cloud },
]

export function Make() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="make-hero-heading">
        <Container>
          <div className="max-w-4xl mx-auto text-center">
            <Badge variant="brand" size="lg" className="mb-6">AI-Powered</Badge>
            <Logo product="devcore" size="xl" className="mx-auto mb-6" />
            <Heading
              id="make-hero-heading"
              variant="display-l"
              level={1}
              color="primary"
              balanced
              className="mb-6"
            >
              AI-Powered IT Operations Platform
            </Heading>
            <Text variant="body-xl" color="secondary" className="mb-10 max-w-2xl mx-auto text-balance">
              Automate infrastructure, secure your stack, and accelerate delivery with intelligent agents that understand your environment.
            </Text>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild className="gap-2">
                <Link to="/contact">Request Demo</Link>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <Link to="/signup">Start Free Trial</Link>
              </Button>
            </div>
          </div>
        </Container>
      </Section>

      <Section padding="lg" aria-labelledby="how-it-works-heading">
        <Container>
          <div className="max-w-3xl mx-auto text-center mb-16">
            <Heading id="how-it-works-heading" variant="heading-l" color="primary" className="mb-4">
              How DevCore AI Works
            </Heading>
            <Text variant="body-l" color="secondary">
              From assessment to automation in weeks, not months
            </Text>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <Step number={1} title="Assess" description="AI agents analyze your current infrastructure, security posture, and operational patterns." icon={Sparkles} />
            <Step number={2} title="Automate" description="Deploy intelligent automation for provisioning, scaling, security, and compliance." icon={Zap} />
            <Step number={3} title="Optimize" description="Continuous learning agents optimize cost, performance, and reliability 24/7." icon={GitBranch} />
          </div>
        </Container>
      </Section>

      <Section variant="alt" padding="lg" aria-labelledby="features-heading">
        <Container>
          <div className="max-w-3xl mx-auto text-center mb-16">
            <Heading id="features-heading" variant="heading-l" color="primary" className="mb-4">
              Enterprise-Grade Capabilities
            </Heading>
            <Text variant="body-l" color="secondary">
              Features that make AI-powered operations production-ready
            </Text>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} variant="feature" className="group">
                <CardContent className="p-6 h-full">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-500/20 mb-4 group-hover:bg-brand-500/30 transition-colors">
                    <feature.icon className="w-6 h-6 brand-400" aria-hidden="true" />
                  </div>
                  <Heading variant="heading-m" color="primary" className="mb-3">
                    {feature.title}
                  </Heading>
                  <Text variant="body-m" color="secondary" className="mb-4">
                    {feature.description}
                  </Text>
                  <ul className="space-y-2">
                    {feature.details.map((detail) => (
                      <li key={detail} className="flex items-center gap-2 text-body-s text-neutral-400">
                        <CheckCircle className="w-4 h-4 brand-400" aria-hidden="true" />
                        {detail}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section padding="lg" aria-labelledby="tech-stack-heading">
        <Container>
          <div className="max-w-3xl mx-auto text-center mb-16">
            <Heading id="tech-stack-heading" variant="heading-l" color="primary" className="mb-4">
              Integrates With Your Stack
            </Heading>
            <Text variant="body-l" color="secondary">
              Works with the tools and platforms you already use
            </Text>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {capabilities.map((cap) => (
              <Badge key={cap.name} variant="default" size="md" className="gap-2">
                <cap.icon className="w-4 h-4" aria-hidden="true" />
                {cap.name}
              </Badge>
            ))}
          </div>
        </Container>
      </Section>

      <Section variant="alt" padding="lg" className="text-center" aria-labelledby="cta-heading">
        <Container size="narrow">
          <Heading id="cta-heading" variant="heading-l" color="primary" className="mb-4">
            Transform Your IT Operations with AI
          </Heading>
          <Text variant="body-l" color="secondary" className="mb-8">
            Join leading enterprises automating their infrastructure with DevCore.
          </Text>
          <Button size="lg" asChild className="gap-2">
            <Link to="/contact">Talk to an Expert</Link>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Button>
        </Container>
      </Section>
    </>
  )
}

function Step({ number, title, description, icon: Icon }: { number: number; title: string; description: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="text-center">
      <div className="relative mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-brand-500/20 mb-4 mx-auto">
          <span className="text-2xl font-bold brand-400">{number}</span>
        </div>
      </div>
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-500/20 mb-4">
        <Icon className="w-6 h-6 brand-400" aria-hidden="true" />
      </div>
      <Heading variant="heading-m" color="primary" className="mb-3">
        {title}
      </Heading>
      <Text variant="body-m" color="secondary">
        {description}
      </Text>
    </div>
  )
}