import { Link } from 'react-router-dom'
import { ArrowRight, Server, Shield, Cpu, Zap, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'

export function MakeSection() {
  return (
    <Section variant="alt" padding="lg" aria-labelledby="make-heading">
      <div className="max-w-4xl mx-auto text-center mb-16">
        <Heading
          id="make-heading"
          variant="display-m"
          level={2}
          color="primary"
          balanced
          className="mb-6"
        >
          AI-Powered IT Operations Platform
        </Heading>
        <Text variant="body-xl" color="secondary" className="max-w-2xl mx-auto text-balance mb-10">
          Automate infrastructure, secure every layer, and optimize costs with DevCore&#8217;s intelligent operations platform.
        </Text>
        <Button size="lg" asChild className="gap-2">
          <Link to="/contact">Contact sales</Link>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        <Card variant="feature" className="relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-brand/20 to-brand/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" aria-hidden="true" />
          <CardContent className="relative p-8 h-full flex flex-col">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-brand/20 mb-6 group-hover:bg-brand/30 transition-colors">
              <Server className="w-7 h-7 brand-500" aria-hidden="true" />
            </div>
            <Heading variant="heading-m" color="primary" className="mb-3">
              Cloud Infrastructure
            </Heading>
            <Text variant="body-m" color="secondary" className="mb-6 flex-1">
              Provision and manage multi-cloud resources with IaC, GitOps, and automated compliance. Works with AWS, Azure, and GCP.
            </Text>
            <ul className="space-y-2 text-body-s text-neutral-400">
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Terraform & Pulumi support</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Multi-cloud networking</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Auto-scaling policies</li>
            </ul>
          </CardContent>
        </Card>

        <Card variant="feature" className="relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-brand/20 to-brand/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" aria-hidden="true" />
          <CardContent className="relative p-8 h-full flex flex-col">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-brand/20 mb-6 group-hover:bg-brand/30 transition-colors">
              <Shield className="w-7 h-7 brand-500" aria-hidden="true" />
            </div>
            <Heading variant="heading-m" color="primary" className="mb-3">
              Zero-Trust Security
            </Heading>
            <Text variant="body-m" color="secondary" className="mb-6 flex-1">
              Continuous security posture management, automated remediation, and compliance frameworks for SOC2, ISO27001, and FedRAMP.
            </Text>
            <ul className="space-y-2 text-body-s text-neutral-400">
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Real-time threat detection</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Policy-as-code enforcement</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Automated audit trails</li>
            </ul>
          </CardContent>
        </Card>

        <Card variant="feature" className="relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-brand/20 to-brand/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" aria-hidden="true" />
          <CardContent className="relative p-8 h-full flex flex-col">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-brand/20 mb-6 group-hover:bg-brand/30 transition-colors">
              <Cpu className="w-7 h-7 brand-500" aria-hidden="true" />
            </div>
            <Heading variant="heading-m" color="primary" className="mb-3">
              DevOps Automation
            </Heading>
            <Text variant="body-m" color="secondary" className="mb-6 flex-1">
              CI/CD pipelines, GitOps with ArgoCD, service mesh, and platform engineering tools to accelerate software delivery.
            </Text>
            <ul className="space-y-2 text-body-s text-neutral-400">
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> GitOps & ArgoCD</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Service mesh (Istio/Linkerd)</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 brand-500" aria-hidden="true" /> Kubernetes operators</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-16">
        <Card variant="feature" className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-brand/10 via-transparent to-transparent" aria-hidden="true" />
          <CardContent className="relative p-8 md:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            <div className="flex-1">
              <Heading variant="heading-l" color="primary" className="mb-4">
                Data Intelligence & AI Operations
              </Heading>
              <Text variant="body-l" color="secondary" className="max-w-xl">
                Real-time observability, predictive scaling, cost optimization, and MLOps pipelines — all powered by AI agents that learn your infrastructure.
              </Text>
            </div>
            <div className="relative w-full md:w-96 aspect-video">
              <PlatformDemo />
            </div>
          </CardContent>
        </Card>
      </div>
    </Section>
  )
}

function PlatformDemo() {
  return (
    <div className="relative w-full h-full bg-neutral-900 rounded-xl border border-neutral-800 overflow-hidden flex flex-col">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-neutral-800 bg-neutral-950">
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-error-500" aria-hidden="true" />
          <div className="w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
          <div className="w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
        </div>
        <div className="flex-1 text-center text-body-s text-neutral-500 font-mono">
          devcore.platform / Infrastructure Overview
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="space-y-4">
            <div className="rounded-lg bg-neutral-800/50 border border-neutral-700 p-4 animate-slide-up stagger-1">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-brand-500/20 flex items-center justify-center">
                  <Zap className="w-4 h-4 brand-400" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-medium text-neutral-0">AI Ops Agent</div>
                  <div className="text-body-s text-neutral-400">Analyzing 2,847 resources...</div>
                </div>
              </div>
              <div className="font-mono text-body-s text-neutral-300 bg-neutral-900 rounded p-3">
                &gt; Detecting drift in EKS cluster prod-us-east-1
              </div>
            </div>

            <div className="rounded-lg bg-neutral-800/50 border border-neutral-700 p-4 animate-slide-up stagger-2">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-success-500/20 flex items-center justify-center">
                  <CheckCircle className="w-4 h-4 success-500" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-medium text-neutral-0">Optimization found</div>
                  <div className="text-body-s text-neutral-400">37% cost savings identified</div>
                </div>
              </div>
              <div className="font-mono text-body-s text-neutral-300 bg-neutral-900 rounded p-3 overflow-x-auto">
                <pre>{`Recommendation: Right-size 142 instances
Estimated monthly savings: $47,200
Risk level: Low (dev/test workloads)`}</pre>
              </div>
            </div>

            <div className="rounded-lg bg-neutral-800/50 border border-neutral-700 p-4 animate-slide-up stagger-3">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-brand-500/20 flex items-center justify-center">
                  <Server className="w-4 h-4 brand-400" aria-hidden="true" />
                </div>
                <div>
                  <div className="font-medium text-neutral-0">Auto-remediation applied</div>
                  <div className="text-body-s text-neutral-400">Security groups updated, compliance restored</div>
                </div>
              </div>
              <div className="flex gap-3 flex-wrap">
                <span className="px-3 py-1.5 rounded-lg bg-brand-500/20 text-brand-400 text-body-s font-medium border border-brand-500/30">SOC2</span>
                <span className="px-3 py-1.5 rounded-lg bg-brand-500/20 text-brand-400 text-body-s font-medium border border-brand-500/30">ISO27001</span>
                <span className="px-3 py-1.5 rounded-lg bg-brand-500/20 text-brand-400 text-body-s font-medium border border-brand-500/30">HIPAA</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}