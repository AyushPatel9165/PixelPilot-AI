import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, Star, GitBranch } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { communityCategories, featuredResources } from '@/data/community'
import { cn } from '@/utils/cn'

export function CommunityGrid() {
  return (
    <Section padding="lg" aria-labelledby="community-heading">
      <div className="max-w-3xl mx-auto text-center mb-16">
        <Heading
          id="community-heading"
          variant="display-m"
          level={2}
          color="primary"
          balanced
          className="mb-6"
        >
          DevCore Community & Resources
        </Heading>
        <Text variant="body-xl" color="secondary" className="text-balance mb-8">
          Explore templates, integrations, and best practices shared by platform engineers, DevOps teams, and security professionals.
        </Text>
        <Button variant="ghost" asChild>
          <Link to="/community">Browse all resources</Link>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 max-w-6xl mx-auto mb-16">
        {communityCategories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </div>

      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <Heading variant="heading-l" color="primary">
            Featured resources
          </Heading>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/community">View all</Link>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredResources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      </div>
    </Section>
  )
}

function CategoryCard({ category }: { category: typeof communityCategories[0] }) {
  const illustrations: Record<string, React.ReactNode> = {
    'cloud-infrastructure': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="50" y="80" width="300" height="120" rx="12" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="70" y="100" width="80" height="80" rx="8" fill="#7C5CFF" fillOpacity="0.3"/>
        <rect x="170" y="100" width="80" height="80" rx="8" fill="#00D4AA" fillOpacity="0.3"/>
        <rect x="270" y="100" width="60" height="80" rx="8" fill="#F24E1E" fillOpacity="0.3"/>
        <path d="M110 180 L210 120 L310 180" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.3" fill="none"/>
        <circle cx="110" cy="180" r="8" fill="white" fillOpacity="0.3"/>
        <circle cx="210" cy="120" r="8" fill="white" fillOpacity="0.3"/>
        <circle cx="310" cy="180" r="8" fill="white" fillOpacity="0.3"/>
      </svg>
    ),
    'devops-automation': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="50" y="50" width="150" height="200" rx="8" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="200" y="50" width="150" height="95" rx="8" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="200" y="165" width="150" height="85" rx="8" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <path d="M125 250 L125 280" stroke="white" strokeWidth="2" strokeOpacity="0.3"/>
        <path d="M275 145 L275 175" stroke="white" strokeWidth="2" strokeOpacity="0.3"/>
        <path d="M275 250 L275 280" stroke="white" strokeWidth="2" strokeOpacity="0.3"/>
        <circle cx="125" cy="280" r="6" fill="#7C5CFF" fillOpacity="0.5"/>
        <circle cx="275" cy="175" r="6" fill="#00D4AA" fillOpacity="0.5"/>
        <circle cx="275" cy="280" r="6" fill="#F24E1E" fillOpacity="0.5"/>
      </svg>
    ),
    'security-compliance': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M200 50 L280 90 L280 170 L200 210 L120 170 L120 90 Z" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <circle cx="200" cy="130" r="35" fill="#F24E1E" fillOpacity="0.3"/>
        <path d="M200 110 L200 150 M185 130 L215 130" stroke="#F24E1E" strokeWidth="3" strokeLinecap="round"/>
        <rect x="140" y="70" width="120" height="4" rx="2" fill="white" fillOpacity="0.2"/>
        <rect x="140" y="190" width="120" height="4" rx="2" fill="white" fillOpacity="0.2"/>
        <circle cx="200" cy="70" r="4" fill="#00D4AA" fillOpacity="0.5"/>
        <circle cx="200" cy="190" r="4" fill="#00D4AA" fillOpacity="0.5"/>
      </svg>
    ),
    'data-analytics': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="40" y="40" width="320" height="220" rx="8" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <path d="M60 220 L60 60 L360 60 L360 220" stroke="white" strokeWidth="1" strokeOpacity="0.2" fill="none"/>
        <path d="M80 180 L140 140 L200 160 L260 100 L320 130" stroke="#7C5CFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        <circle cx="80" cy="180" r="4" fill="#7C5CFF"/>
        <circle cx="140" cy="140" r="4" fill="#7C5CFF"/>
        <circle cx="200" cy="160" r="4" fill="#7C5CFF"/>
        <circle cx="260" cy="100" r="4" fill="#7C5CFF"/>
        <circle cx="320" cy="130" r="4" fill="#7C5CFF"/>
      </svg>
    ),
    'ai-ml': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="200" cy="150" rx="90" ry="70" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <circle cx="200" cy="150" r="30" fill="#7C5CFF" fillOpacity="0.2"/>
        <circle cx="200" cy="150" r="50" stroke="#7C5CFF" strokeWidth="1" strokeOpacity="0.3" fill="none" strokeDasharray="8 4"/>
        <path d="M110 150 L150 150" stroke="#7C5CFF" strokeWidth="2" strokeLinecap="round"/>
        <path d="M250 150 L290 150" stroke="#7C5CFF" strokeWidth="2" strokeLinecap="round"/>
        <path d="M200 80 L200 120" stroke="#7C5CFF" strokeWidth="2" strokeLinecap="round"/>
        <path d="M200 180 L200 220" stroke="#7C5CFF" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
    'enterprise-apps': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="50" y="50" width="300" height="200" rx="12" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="70" y="70" width="120" height="80" rx="8" fill="#7C5CFF" fillOpacity="0.2" stroke="#7C5CFF" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="210" y="70" width="120" height="80" rx="8" fill="#00D4AA" fillOpacity="0.2" stroke="#00D4AA" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="70" y="170" width="120" height="80" rx="8" fill="#F24E1E" fillOpacity="0.2" stroke="#F24E1E" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="210" y="170" width="120" height="80" rx="8" fill="#06B6D4" fillOpacity="0.2" stroke="#06B6D4" strokeWidth="1" strokeOpacity="0.3"/>
      </svg>
    ),
    'digital-workplace': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="60" y="80" width="280" height="140" rx="12" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="80" y="100" width="80" height="100" rx="8" fill="#7C5CFF" fillOpacity="0.2" stroke="#7C5CFF" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="180" y="100" width="80" height="100" rx="8" fill="#00D4AA" fillOpacity="0.2" stroke="#00D4AA" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="280" y="100" width="40" height="100" rx="8" fill="#F24E1E" fillOpacity="0.2" stroke="#F24E1E" strokeWidth="1" strokeOpacity="0.3"/>
        <circle cx="120" cy="140" r="8" fill="#7C5CFF" fillOpacity="0.5"/>
        <circle cx="220" cy="140" r="8" fill="#00D4AA" fillOpacity="0.5"/>
      </svg>
    ),
    'managed-services': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="50" y="60" width="300" height="180" rx="12" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <circle cx="200" cy="150" r="50" stroke="#7C5CFF" strokeWidth="2" strokeDasharray="8 4" fill="none"/>
        <circle cx="200" cy="150" r="30" fill="#7C5CFF" fillOpacity="0.2"/>
        <path d="M200 130 L200 170 M180 150 L220 150" stroke="#7C5CFF" strokeWidth="3" strokeLinecap="round"/>
        <rect x="100" y="100" width="80" height="30" rx="4" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="220" y="100" width="80" height="30" rx="4" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="100" y="200" width="80" height="30" rx="4" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <rect x="220" y="200" width="80" height="30" rx="4" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
      </svg>
    ),
  }

  return (
    <Card
      variant="resource"
      className="relative group overflow-hidden"
      style={{ '--category-color': category.color } as React.CSSProperties}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-transparent via-[var(--category-color)]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" aria-hidden="true" />
      <Link to={category.href} className="block h-full" aria-label={category.name}>
        <div className="relative h-48 bg-neutral-900/50 flex items-center justify-center p-4">
          {illustrations[category.id] || (
            <div className="w-full h-full flex items-center justify-center bg-neutral-800/50">
              <svg className="w-16 h-16 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
        </div>
        <CardContent className="relative p-6 flex flex-col">
          <Heading variant="heading-m" color="primary" className="mb-2">
            {category.name}
          </Heading>
          <Text variant="body-s" color="muted" className="mb-4 flex-1">
            {category.description}
          </Text>
          <div className="flex items-center justify-between text-body-s">
            <span className="text-neutral-400">{category.count.toLocaleString()} resources</span>
            <span className="inline-flex items-center gap-1 text-brand-400 font-medium group-hover:gap-2 transition-gap">
              Explore
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
        </CardContent>
      </Link>
    </Card>
  )
}

function ResourceCard({ resource }: { resource: typeof featuredResources[0] }) {
  return (
    <Card variant="resource" className="relative overflow-hidden group">
      <Link to={resource.href} className="block h-full" aria-label={resource.title}>
        <div className="relative aspect-video bg-neutral-900/50 overflow-hidden">
          <ResourceThumbnail name={resource.thumbnail} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" aria-hidden="true" />
          <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 translate-y-2 group-hover:translate-y-0">
            {resource.tags.map((tag) => (
              <span key={tag} className="px-2 py-1 rounded-full bg-neutral-900/80 backdrop-blur text-body-s text-neutral-300 border border-neutral-700">
                {tag}
              </span>
            ))}
          </div>
        </div>
        <CardContent className="relative p-6">
          <div className="flex items-center gap-2 text-body-s text-neutral-400 mb-3">
            <span>{resource.category}</span>
            <span aria-hidden="true">·</span>
            <span>{resource.author}</span>
          </div>
          <Heading variant="heading-s" color="primary" className="mb-3 line-clamp-2">
            {resource.title}
          </Heading>
          <div className="flex items-center gap-4 text-body-s text-neutral-500">
            <span className="flex items-center gap-1">
              <Star className="w-4 h-4" aria-hidden="true" />
              {resource.likes.toLocaleString()}
            </span>
            <span className="flex items-center gap-1">
              <GitBranch className="w-4 h-4" aria-hidden="true" />
              {resource.duplicates.toLocaleString()}
            </span>
          </div>
        </CardContent>
      </Link>
    </Card>
  )
}

function ResourceThumbnail({ name, className }: { name: string; className?: string }) {
  const thumbnails: Record<string, React.ReactNode> = {
    'terraform-aws-modules': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <rect x="20" y="20" width="120" height="120" rx="12" fill="#7C5CFF" fillOpacity="0.3"/>
        <rect x="160" y="20" width="120" height="120" rx="12" fill="#FF9900" fillOpacity="0.3"/>
        <rect x="300" y="20" width="80" height="120" rx="12" fill="#00D4AA" fillOpacity="0.3"/>
        <rect x="20" y="160" width="360" height="100" rx="12" fill="#1E293B" fillOpacity="0.5"/>
      </svg>
    ),
    'k8s-operator-patterns': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <rect x="30" y="30" width="340" height="240" rx="8" fill="#0F172A" fillOpacity="0.5" stroke="#326CE5" strokeWidth="1" strokeOpacity="0.3"/>
        <path d="M60 150 L140 100 L220 150 L300 120 L360 160" stroke="#326CE5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        <circle cx="60" cy="150" r="5" fill="#326CE5"/>
        <circle cx="140" cy="100" r="5" fill="#326CE5"/>
        <circle cx="220" cy="150" r="5" fill="#326CE5"/>
        <circle cx="300" cy="120" r="5" fill="#326CE5"/>
        <circle cx="360" cy="160" r="5" fill="#326CE5"/>
      </svg>
    ),
    'security-hardening-guide': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <path d="M200 50 L280 90 L280 170 L200 210 L120 170 L120 90 Z" fill="#1E293B" fillOpacity="0.5" stroke="#F24E1E" strokeWidth="1" strokeOpacity="0.3"/>
        <circle cx="200" cy="130" r="35" fill="#F24E1E" fillOpacity="0.2"/>
        <path d="M200 110 L200 150 M185 130 L215 130" stroke="#F24E1E" strokeWidth="3" strokeLinecap="round"/>
        <rect x="140" y="70" width="120" height="4" rx="2" fill="#00D4AA" fillOpacity="0.5"/>
        <rect x="140" y="190" width="120" height="4" rx="2" fill="#00D4AA" fillOpacity="0.5"/>
      </svg>
    ),
    'devcore-cli': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <rect x="20" y="20" width="360" height="260" rx="8" fill="#0D1117" fillOpacity="0.8" stroke="#7C5CFF" strokeWidth="1" strokeOpacity="0.3"/>
        <text x="40" y="60" fontFamily="monospace" fontSize="14" fill="#7C5CFF" fillOpacity="0.8">$ devcore deploy --env production</text>
        <text x="40" y="90" fontFamily="monospace" fontSize="14" fill="#00D4AA">✓ Infrastructure provisioned</text>
        <text x="40" y="110" fontFamily="monospace" fontSize="14" fill="#00D4AA">✓ Security policies applied</text>
        <text x="40" y="130" fontFamily="monospace" fontSize="14" fill="#00D4AA">✓ Monitoring configured</text>
        <text x="40" y="150" fontFamily="monospace" fontSize="14" fill="#00D4AA">✓ Cost optimization enabled</text>
        <text x="40" y="180" fontFamily="monospace" fontSize="14" fill="#7C5CFF" fillOpacity="0.8">$ devcore status --all</text>
        <text x="40" y="210" fontFamily="monospace" fontSize="14" fill="#E2E8F0">12 clusters  |  3 regions  |  99.99% uptime</text>
      </svg>
    ),
  }

  return thumbnails[name] || (
    <div className={cn("w-full h-full flex items-center justify-center bg-neutral-800/50", className)}>
      <svg className="w-16 h-16 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    </div>
  )
}