import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui'
import { companies } from '@/data'
import { CompanyLogo } from '@/components/ui/CompanyLogos'
import { Container } from '@/components/layout'

export function Hero() {
  return (
    <section
      className="relative min-h-[90vh] flex items-center overflow-hidden bg-hero-pattern"
      aria-labelledby="hero-heading"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--color-brand-900)_0%,_transparent_70%)] opacity-50" aria-hidden="true" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--color-brand-800)_0%,_transparent_60%)] opacity-30" aria-hidden="true" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--color-brand-600)_0%,_transparent_50%)] opacity-20" aria-hidden="true" />

      <Container className="relative py-20 lg:py-32">
        <div className="max-w-4xl mx-auto text-center">
          <div className="animate-slide-up stagger-1">
            <Heading
              id="hero-heading"
              variant="display-l"
              level={1}
              color="primary"
              balanced
              className="mb-6"
            >
              The AI-Powered IT Operations Platform
            </Heading>
          </div>

          <div className="animate-slide-up stagger-2">
            <Text variant="body-xl" color="secondary" className="mb-10 max-w-2xl mx-auto text-balance">
              Automate infrastructure, secure every layer, and optimize costs with intelligent agents that learn your environment.
            </Text>
          </div>

          <div className="animate-slide-up stagger-3 flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Button size="lg" asChild className="gap-2">
              <Link to="/signup">Start free trial</Link>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
            <Button size="lg" variant="ghost" asChild className="gap-2">
              <Link to="/contact">Contact sales</Link>
            </Button>
          </div>

          <div className="animate-slide-up stagger-4">
            <div className="flex flex-wrap items-center justify-center gap-8 lg:gap-12 opacity-60 hover:opacity-100 transition-opacity duration-500">
              {companies.map((company) => (
                <CompanyLogo key={company.name} company={company} />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-20 animate-slide-up stagger-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl mx-auto">
            <StatItem value="2,847+" label="Resources Managed" />
            <StatItem value="37%" label="Avg Cost Savings" />
            <StatItem value="99.99%" label="Uptime SLA" />
            <StatItem value="500+" label="Enterprise Customers" />
          </div>
        </div>
      </Container>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce" aria-hidden="true">
        <svg className="w-6 h-6 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      </div>
    </section>
  )
}

function StatItem({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center p-4">
      <div className="text-3xl lg:text-4xl font-bold text-neutral-0 mb-1">{value}</div>
      <div className="text-body-s text-neutral-400">{label}</div>
    </div>
  )
}