import { Link } from 'react-router-dom'
import { ArrowRight, Server, Shield, Database, Cpu, Zap, Globe, Users, Lock } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { products, productsByCategory } from '@/data/products'

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  cloud: Server,
  devops: Cpu,
  security: Shield,
  data: Database,
  ai: Zap,
  apps: Globe,
}

const categoryLabels: Record<string, string> = {
  cloud: 'Cloud Infrastructure',
  devops: 'DevOps Platform',
  security: 'Security',
  data: 'Data & Analytics',
  ai: 'AI Services',
  apps: 'Enterprise Apps',
}

export function Products() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="products-hero-heading">
        <div className="max-w-3xl mx-auto text-center">
          <Heading
            id="products-hero-heading"
            variant="display-l"
            level={1}
            color="primary"
            balanced
            className="mb-6"
          >
            Every product you need for modern IT operations
          </Heading>
          <Text variant="body-xl" color="secondary" className="text-balance">
            Eight integrated products. One platform. From infrastructure to intelligence.
          </Text>
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="products-grid-heading">
        <div className="max-w-6xl mx-auto">
          {Object.entries(productsByCategory).map(([category, categoryProducts]) => {
            const CategoryIcon = categoryIcons[category]
            return (
              <div key={category} className="mb-20 last:mb-0">
                <div className="flex items-center gap-3 mb-8">
                  <CategoryIcon className="w-6 h-6 brand" aria-hidden="true" />
                  <Heading variant="heading-l" color="primary">
                    {categoryLabels[category]}
                  </Heading>
                </div>
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {categoryProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      <Section variant="alt" padding="lg" className="text-center">
        <Heading variant="heading-l" color="primary" className="mb-4">
          Ready to see it in action?
        </Heading>
        <Text variant="body-l" color="secondary" className="mb-8 max-w-2xl mx-auto">
          Explore our platform, watch demos, and see how teams use DevCore to transform their IT operations.
        </Text>
        <Button size="lg" asChild className="gap-2">
          <Link to="/contact">Contact sales</Link>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </Button>
      </Section>
    </>
  )
}

function ProductCard({ product }: { product: typeof products[0] }) {
  const categoryIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    cloud: Server,
    devops: Cpu,
    security: Shield,
    data: Database,
    ai: Zap,
    apps: Globe,
    managed: Users,
    digital: Lock,
  }
  const CategoryIcon = categoryIconMap[product.category] || Server

  return (
    <Card variant="product" className="relative overflow-hidden group flex flex-col h-full">
      <div className="absolute inset-0 bg-gradient-to-br from-brand/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" aria-hidden="true" />
      <CardContent className="relative p-6 flex flex-col h-full">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-neutral-800/50 border border-neutral-700 mb-4 group-hover:border-brand/50 transition-colors">
          <CategoryIcon className="w-6 h-6 brand" aria-hidden="true" />
        </div>
        <Heading variant="heading-m" color="primary" className="mb-2">
          {product.name}
        </Heading>
        <Text variant="body-m" color="secondary" className="mb-4 flex-1">
          {product.tagline}
        </Text>
        <div className="flex flex-wrap gap-2 mb-6">
          {product.features.slice(0, 3).map((feature) => (
            <span key={feature} className="px-2 py-1 rounded-full bg-neutral-800/50 border border-neutral-700 text-body-s text-neutral-400">
              {feature}
            </span>
          ))}
        </div>
        <Button variant="ghost" size="sm" asChild className="w-full justify-start gap-1">
          <Link to="/contact">Learn more</Link>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Button>
      </CardContent>
    </Card>
  )
}