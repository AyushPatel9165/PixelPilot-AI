import { Link } from 'react-router-dom'
import { Sparkles, ArrowRight, Bot, Zap, Shield, Cpu } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { cn } from '@/utils/cn'

export function AIAgentSection() {
  return (
    <Section variant="alt" padding="lg" aria-labelledby="ai-agent-heading">
      <div className="max-w-4xl mx-auto text-center mb-16">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-500/10 text-brand-400 text-caption font-medium mb-6 animate-fade-in">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>New</span>
        </div>
        <Heading
          id="ai-agent-heading"
          variant="display-m"
          level={2}
          color="primary"
          balanced
          className="mb-6"
        >
          AI-Powered IT Operations Platform
        </Heading>
        <Text variant="body-xl" color="secondary" className="max-w-2xl mx-auto text-balance">
          Unify infrastructure, security, and operations with intelligent automation. Deploy, monitor, and optimize your entire IT estate from a single platform.
        </Text>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
        <Card variant="feature" className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-brand-500/10 to-transparent" aria-hidden="true" />
          <CardContent className="relative h-full flex flex-col p-8 md:p-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 text-brand-400 text-caption font-medium mb-6">
              <Bot className="w-4 h-4" aria-hidden="true" />
              <span>Your AI Infrastructure Co&#8209;pilot</span>
            </div>
            <Heading variant="heading-l" color="primary" className="mb-4">
              Automate infrastructure provisioning, security hardening, and cost optimization with AI agents that understand your environment.
            </Heading>
            <Text variant="body-l" color="secondary" className="mb-8">
              DevCore&#8217;s AI agents continuously analyze your cloud infrastructure, Kubernetes clusters, and application performance to recommend and execute optimizations — from right-sizing instances to detecting security drift before it becomes a breach.
            </Text>
            <div className="flex flex-wrap gap-4 mb-8">
              <FeatureTag icon={Zap} label="Auto-remediation" />
              <FeatureTag icon={Shield} label="Security drift detection" />
              <FeatureTag icon={Cpu} label="Cost optimization" />
              <FeatureTag icon={Sparkles} label="Predictive scaling" />
            </div>
            <Button size="lg" asChild className="w-full md:w-auto gap-2">
              <Link to="/contact">Request a demo</Link>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>

        <Card variant="feature" className="relative">
          <CardContent className="relative h-full p-8 md:p-12 flex items-center justify-center">
            <div className="relative w-full max-w-lg aspect-square">
              <div className="absolute inset-0 bg-gradient-to-br from-brand-500/20 via-transparent to-purple-500/20 rounded-2xl blur-2xl" aria-hidden="true" />
              <div className="relative w-full h-full bg-neutral-900/50 rounded-2xl border border-neutral-800 flex items-center justify-center overflow-hidden">
                <AIOpsVisualization />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Section>
  )
}

function FeatureTag({ icon: Icon, label }: { icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800/50 border border-neutral-700 text-body-s text-neutral-300">
      <Icon className="w-4 h-4 text-brand-400" aria-hidden="true" />
      {label}
    </span>
  )
}

function AIOpsVisualization() {
  return (
    <div className="relative w-full h-full p-8 flex items-center justify-center">
      <div className="relative z-10 w-full max-w-md">
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-neutral-800/50 border border-neutral-700 animate-slide-up stagger-1">
            <div className="w-10 h-10 rounded-lg bg-brand-500/20 flex items-center justify-center">
              <Bot className="w-5 h-5 text-brand-400" aria-hidden="true" />
            </div>
            <div>
              <div className="font-medium text-neutral-0">DevCore AI Ops</div>
              <div className="text-body-s text-neutral-400">Monitoring 2,847 resources</div>
            </div>
          </div>

          <div className="space-y-3 ml-14">
            <ChatBubble
              sender="user"
              text="Optimize costs for production Kubernetes clusters"
              delay="stagger-2"
            />
            <ChatBubble
              sender="agent"
              text="Analyzing 12 clusters across 3 regions. Found 34% waste in dev environments. Recommend scaling down 47 underutilized nodes and enabling spot instances for batch workloads."
              delay="stagger-3"
            />
            <ChatBubble
              sender="agent"
              text="Projected savings: $23,400/month. Auto-apply during maintenance window?"
              delay="stagger-4"
            />
          </div>

          <div className="rounded-xl bg-neutral-800/50 border border-neutral-700 p-4 font-mono text-body-s text-neutral-300 overflow-x-auto animate-scale-in stagger-5">
            <pre>{`const optimization = await devcore.ai.optimize({
  target: 'kubernetes',
  clusters: ['prod-us-east', 'prod-eu-west'],
  goals: ['cost', 'performance', 'security']
})

// Auto-remediation applied
optimization.actions.forEach(action => action.execute())`}</pre>
          </div>
        </div>
      </div>

      <div className="absolute top-4 right-4 w-24 h-24 rounded-full bg-gradient-to-br from-brand-500/30 to-purple-500/30 blur-3xl animate-pulse-glow" aria-hidden="true" />
      <div className="absolute bottom-4 left-4 w-16 h-16 rounded-full bg-gradient-to-br from-purple-500/30 to-pink-500/30 blur-2xl animate-pulse-glow" style={{ animationDelay: '1.5s' }} aria-hidden="true" />
    </div>
  )
}

function ChatBubble({ sender, text, delay }: { sender: 'user' | 'agent'; text: string; delay: string }) {
  return (
    <div
      className={cn(
        'flex gap-3 animate-slide-up',
        delay && delay,
        sender === 'user' && 'justify-end'
      )}
    >
      {sender === 'agent' && (
        <div className="w-8 h-8 rounded-full bg-brand-500/20 flex items-center justify-center flex-shrink-0">
          <Bot className="w-4 h-4 text-brand-400" aria-hidden="true" />
        </div>
      )}
      <div
        className={cn(
          'max-w-[80%] rounded-2xl px-4 py-3 text-body-s',
          sender === 'user'
            ? 'bg-brand-500 text-neutral-0 rounded-br-md'
            : 'bg-neutral-800 text-neutral-300 border border-neutral-700 rounded-bl-md'
        )}
      >
        {text}
      </div>
      {sender === 'user' && (
        <div className="w-8 h-8 rounded-full bg-neutral-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-4 h-4 text-neutral-400" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
          </svg>
        </div>
      )}
    </div>
  )
}