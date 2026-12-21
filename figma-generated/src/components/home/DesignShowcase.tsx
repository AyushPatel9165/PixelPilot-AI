import { Link } from 'react-router-dom'
import { ArrowRight, Server, Shield, Database, Zap, Cpu, Globe } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui'
import { Card } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'

const features = [
  {
    title: 'Cloud Infrastructure',
    description: 'Multi-cloud provisioning, auto-scaling, and managed Kubernetes across AWS, Azure, and GCP.',
    icon: Server,
    gradient: 'from-blue-500/30 via-indigo-500/20 to-purple-500/30',
  },
  {
    title: 'Zero-Trust Security',
    description: 'Identity-based access, continuous verification, and compliance automation for regulated workloads.',
    icon: Shield,
    gradient: 'from-red-500/30 via-orange-500/20 to-amber-500/30',
  },
  {
    title: 'Data Intelligence',
    description: 'Real-time analytics, data lakes, and ML pipelines with built-in governance and lineage.',
    icon: Database,
    gradient: 'from-emerald-500/30 via-teal-500/20 to-cyan-500/30',
  },
  {
    title: 'DevOps Automation',
    description: 'GitOps, CI/CD pipelines, infrastructure as code, and automated testing at enterprise scale.',
    icon: Cpu,
    gradient: 'from-purple-500/30 via-violet-500/20 to-fuchsia-500/30',
  },
  {
    title: 'AI-Powered Operations',
    description: 'Predictive scaling, anomaly detection, auto-remediation, and cost optimization with ML.',
    icon: Zap,
    gradient: 'from-amber-500/30 via-orange-500/20 to-red-500/30',
  },
  {
    title: 'Multi-Cloud Management',
    description: 'Unified control plane for workloads across clouds with consistent policies and networking.',
    icon: Globe,
    gradient: 'from-cyan-500/30 via-sky-500/20 to-blue-500/30',
  },
]

export function DesignShowcase() {
  return (
    <Section padding="lg" aria-labelledby="platform-features-heading">
      <div className="max-w-3xl mx-auto text-center mb-16">
        <Heading
          id="platform-features-heading"
          variant="display-m"
          level={2}
          color="primary"
          balanced
          className="mb-6"
        >
          Enterprise-grade infrastructure platform
        </Heading>
        <Text variant="body-xl" color="secondary" className="text-balance">
          Every technical capability you need to build, secure, and scale modern IT operations.
        </Text>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 max-w-6xl mx-auto">
        {features.map((feature) => (
          <Card
            key={feature.title}
            variant="feature"
            className="relative overflow-hidden group"
          >
            <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} aria-hidden="true" />
            <div className="relative h-48 bg-neutral-900/50 flex items-center justify-center overflow-hidden p-4">
              <FeatureIcon icon={feature.icon} className="w-16 h-16 text-brand-400 transition-transform duration-500 group-hover:scale-110" />
            </div>
            <div className="relative p-6">
              <Heading variant="heading-m" color="primary" className="mb-2">
                {feature.title}
              </Heading>
              <Text variant="body-m" color="secondary" className="mb-4">
                {feature.description}
              </Text>
              <Button variant="ghost" size="sm" asChild className="gap-1">
                <Link to="/products">View all capabilities</Link>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-12 text-center">
        <Button variant="secondary" size="lg" asChild>
          <Link to="/products">Explore platform capabilities</Link>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </Button>
      </div>
    </Section>
  )
}

function FeatureIcon({ icon: Icon, className }: { icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; className?: string }) {
  return <Icon className={className} aria-hidden="true" />
}