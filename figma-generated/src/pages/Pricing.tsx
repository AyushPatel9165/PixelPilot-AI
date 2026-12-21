import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X, ChevronDown, ArrowRight } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { pricingTiers, featureComparison, faqs } from '@/data/pricing'
import { cn } from '@/utils/cn'

export function Pricing() {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual')
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null)

  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="pricing-hero-heading">
        <div className="max-w-3xl mx-auto text-center">
          <Heading
            id="pricing-hero-heading"
            variant="display-l"
            level={1}
            color="primary"
            balanced
            className="mb-6"
          >
            Simple, transparent pricing
          </Heading>
          <Text variant="body-xl" color="secondary" className="text-balance mb-10">
            Choose the plan that&apos;s right for your team. All plans include a 14-day free trial.
          </Text>
          <BillingToggle billing={billing} onChange={setBilling} />
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="pricing-table-heading">
        <div className="max-w-6xl mx-auto">
          <div className="overflow-x-auto">
            <table className="w-full" role="table" aria-label="Pricing comparison">
              <thead>
                <tr className="border-b border-neutral-800">
                  <th className="text-left py-4 px-6 text-body-s font-medium text-neutral-400">
                    Features
                  </th>
                  {pricingTiers.map((tier) => (
                    <th key={tier.slug} className="text-center py-4 px-6">
                      <div className="inline-block text-left">
                        <div className="flex items-center gap-2 mb-2">
                          <Heading variant="heading-m" color="primary">
                            {tier.name}
                          </Heading>
                          {tier.badge && (
                            <Badge variant={tier.badgeColor} size="sm">
                              {tier.badge}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-baseline gap-1 justify-center">
                          <span className="text-4xl font-bold text-neutral-0">
                            ${billing === 'monthly' ? tier.monthlyPrice : tier.annualPrice}
                          </span>
                          <span className="text-body-m text-neutral-400">/month</span>
                        </div>
                        {billing === 'annual' && tier.monthlyPrice > 0 && (
                          <Text variant="caption" color="success" className="mt-1">
                            Billed ${tier.annualPrice * 12}/year
                          </Text>
                        )}
                        {tier.monthlyPrice === 0 && tier.annualPrice === 0 && (
                          <Text variant="caption" color="muted" className="mt-1">
                            {tier.badge ? 'Custom pricing' : 'Free forever'}
                          </Text>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
                {featureComparison.map((category, _catIndex) => (
                  <tbody key={category.category}>
                    <tr className="border-b border-neutral-800/50">
                      <td className="py-3 px-6 text-caption font-semibold text-neutral-500 uppercase tracking-wider">
                        {category.category}
                      </td>
                      {pricingTiers.map((_, tierIndex) => (
                        <td key={tierIndex} className="py-3 px-6 text-center text-neutral-400" />
                      ))}
                    </tr>
                    {category.features.map((feature, featIndex) => (
                      <tr key={featIndex} className="border-b border-neutral-800/50 hover:bg-neutral-900/50">
                        <td className="py-4 px-6 text-body-s text-neutral-300">
                          {feature.name}
                        </td>
                        {pricingTiers.map((tier, tierIndex) => {
                          const value = feature[tier.slug as keyof typeof feature] as string
                          return (
                            <td key={tierIndex} className="py-4 px-6 text-center">
                              {value === '✓' ? (
                                <Check className="w-5 h-5 success-500 mx-auto" aria-label="Included" />
                              ) : value === '—' ? (
                                <X className="w-5 h-5 neutral-600 mx-auto" aria-label="Not included" />
                              ) : (
                                <Text variant="body-s" color="secondary" className="mx-auto max-w-xs">
                                  {value}
                                </Text>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                ))}
            </table>
          </div>

          <div className="grid md:grid-cols-4 gap-6 mt-12">
            {pricingTiers.map((tier) => (
              <PricingCard key={tier.slug} tier={tier} billing={billing} />
            ))}
          </div>
        </div>
      </Section>

      <Section variant="alt" padding="lg" aria-labelledby="faq-heading">
        <div className="max-w-3xl mx-auto">
          <Heading id="faq-heading" variant="heading-l" color="primary" className="mb-8 text-center">
            Frequently asked questions
          </Heading>
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <FaqItem key={index} faq={faq} index={index} expanded={expandedFaq === index} onToggle={() => setExpandedFaq(expandedFaq === index ? null : index)} />
            ))}
          </div>
        </div>
      </Section>

      <Section padding="lg" className="text-center" aria-labelledby="cta-heading">
        <div className="max-w-3xl mx-auto">
          <Heading id="cta-heading" variant="heading-l" color="primary" className="mb-4">
            Ready to get started?
          </Heading>
          <Text variant="body-l" color="secondary" className="mb-8">
            Join thousands of teams using DevCore to build, deploy, and scale faster.
          </Text>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" asChild className="gap-2">
              <Link to="/signup">Start free trial</Link>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/contact">Contact sales</Link>
            </Button>
          </div>
        </div>
      </Section>
    </>
  )
}

function BillingToggle({ billing, onChange }: { billing: 'monthly' | 'annual'; onChange: (value: 'monthly' | 'annual') => void }) {
  return (
    <div className="inline-flex items-center gap-4 bg-neutral-900 rounded-lg p-1 border border-neutral-800">
      <button
        onClick={() => onChange('monthly')}
        className={cn(
          'px-4 py-2 rounded-md text-body-s font-medium transition-colors',
          billing === 'monthly'
            ? 'bg-brand-500 text-neutral-0 shadow-md'
            : 'text-neutral-400 hover:text-neutral-0'
        )}
        aria-pressed={billing === 'monthly'}
      >
        Monthly
      </button>
      <button
        onClick={() => onChange('annual')}
        className={cn(
          'px-4 py-2 rounded-md text-body-s font-medium transition-colors',
          billing === 'annual'
            ? 'bg-brand-500 text-neutral-0 shadow-md'
            : 'text-neutral-400 hover:text-neutral-0'
        )}
        aria-pressed={billing === 'annual'}
      >
        Annual
        <span className="ml-2 px-2 py-0.5 rounded-full bg-success-500/20 text-success-500 text-caption font-medium">
          Save 20%
        </span>
      </button>
    </div>
  )
}

function PricingCard({ tier, billing }: { tier: typeof pricingTiers[0]; billing: 'monthly' | 'annual' }) {
  const price = billing === 'monthly' ? tier.monthlyPrice : tier.annualPrice
  const isPopular = tier.popular

  return (
    <Card
      variant="pricing"
      className={cn(
        'relative flex flex-col',
        isPopular && 'ring-2 ring-brand-500/50 shadow-lg'
      )}
    >
      {isPopular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="brand" size="sm">Most popular</Badge>
        </div>
      )}
      <CardContent className="flex flex-col h-full p-6">
        <Heading variant="heading-m" color="primary" className="mb-2">
          {tier.name}
        </Heading>
        <Text variant="body-m" color="secondary" className="mb-6">
          {tier.description}
        </Text>
        <div className="mb-6">
          <div className="flex items-baseline gap-1 justify-center">
            <span className="text-4xl font-bold text-neutral-0">${price}</span>
            <span className="text-body-m text-neutral-400">/month</span>
          </div>
          {billing === 'annual' && tier.monthlyPrice > 0 && (
            <Text variant="caption" color="muted" className="text-center mt-1">
              Billed ${price * 12}/year
            </Text>
          )}
        </div>
        <ul className="space-y-3 mb-6 flex-1">
          {tier.features.slice(0, 5).map((feature) => (
            <li key={feature} className="flex items-start gap-3 text-body-s text-neutral-300">
              <Check className="w-5 h-5 success-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{feature}</span>
            </li>
          ))}
          {tier.features.length > 5 && (
            <li className="flex items-center gap-2 text-body-s text-neutral-500">
              <span>+ {tier.features.length - 5} more features</span>
            </li>
          )}
        </ul>
        <Button
          variant={tier.ctaVariant}
          fullWidth
          asChild
          className={cn(isPopular && 'bg-brand-500 hover:bg-brand-600')}
        >
          <Link to="/signup">{tier.cta}</Link>
        </Button>
      </CardContent>
    </Card>
  )
}

function FaqItem({ faq, index, expanded, onToggle }: { faq: typeof faqs[0]; index: number; expanded: boolean; onToggle: () => void }) {
  return (
    <Card variant="feature" className="overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-inset"
        aria-expanded={expanded}
        aria-controls={`faq-${index}`}
      >
        <Heading variant="heading-s" color="primary" className="pr-4">
          {faq.question}
        </Heading>
        <span className={cn('flex-shrink-0 transition-transform', expanded && 'rotate-180')}>
          <ChevronDown className="w-5 h-5 text-neutral-400" aria-hidden="true" />
        </span>
      </button>
      <div
        id={`faq-${index}`}
        role="region"
        aria-labelledby={`faq-question-${index}`}
        className={cn('overflow-hidden transition-all duration-300', expanded ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0')}
      >
        <div className="px-6 pb-6">
          <Text variant="body-m" color="secondary" id={`faq-question-${index}`}>
            {faq.answer}
          </Text>
        </div>
      </div>
    </Card>
  )
}