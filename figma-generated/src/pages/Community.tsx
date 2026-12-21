import { Link } from 'react-router-dom'
import { ArrowRight, Users, FileCode, Heart, Zap, ExternalLink, Star, GitBranch } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { cn } from '@/utils/cn'
import { communityCategories, featuredResources, communityStats } from '@/data/community'

export function Community() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="community-hero-heading">
        <div className="max-w-3xl mx-auto text-center">
          <Heading
            id="community-hero-heading"
            variant="display-l"
            level={1}
            color="primary"
            balanced
            className="mb-6"
          >
            DevCore Community & Resources
          </Heading>
          <Text variant="body-xl" color="secondary" className="text-balance mb-10">
            Connect with IT professionals, explore best practices, and access enterprise-grade resources for cloud, DevOps, security, and AI.
          </Text>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-xl mx-auto">
            <Stat stat={communityStats.contributors} label="IT Professionals" icon={Users} />
            <Stat stat={communityStats.templates} label="Resources" icon={FileCode} />
            <Stat stat={communityStats.downloads} label="Downloads" icon={Heart} />
            <Stat stat={communityStats.organizations} label="Integrations" icon={Zap} />
          </div>
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="categories-heading">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-12">
            <div>
              <Heading id="categories-heading" variant="heading-l" color="primary" className="mb-2">
                Browse by category
              </Heading>
              <Text variant="body-m" color="secondary">
                Find exactly what you need for your infrastructure projects
              </Text>
            </div>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {communityCategories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </div>
      </Section>

      <Section variant="alt" padding="lg" aria-labelledby="featured-heading">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-12">
            <div>
              <Heading id="featured-heading" variant="heading-l" color="primary" className="mb-2">
                Featured resources
              </Heading>
              <Text variant="body-m" color="secondary">
                Top templates, guides, and tools from DevCore experts
              </Text>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/resources">View all resources</Link>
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

      <Section padding="lg" className="text-center" aria-labelledby="create-heading">
        <div className="max-w-3xl mx-auto">
          <Heading id="create-heading" variant="heading-l" color="primary" className="mb-4">
            Contribute to the DevCore ecosystem
          </Heading>
          <Text variant="body-l" color="secondary" className="mb-8">
            Share your infrastructure templates, automation scripts, and best practices with the community.
          </Text>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" asChild className="gap-2">
              <Link to="/contact">Submit a resource</Link>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <Link to="/signup">Join the community</Link>
            </Button>
          </div>
        </div>
      </Section>
    </>
  )
}

function Stat({ stat, label, icon: Icon }: { stat: string; label: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="text-center p-4">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-500/20 mb-3 mx-auto">
        <Icon className="w-6 h-6 brand-400" aria-hidden="true" />
      </div>
      <div className="text-3xl font-bold text-neutral-0">{stat}</div>
      <div className="text-body-s text-neutral-400">{label}</div>
    </div>
  )
}

function CategoryCard({ category }: { category: typeof communityCategories[0] }) {
  const illustrations: Record<string, React.ReactNode> = {
    'cloud-infrastructure': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M100 200 Q100 150 150 150 Q200 150 200 200 Q200 250 150 250 Q100 250 100 200" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <path d="M150 100 Q150 50 200 50 Q250 50 250 100 Q250 150 200 150 Q150 150 150 100" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <path d="M200 200 Q200 150 250 150 Q300 150 300 200" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
      </svg>
    ),
    'devops-automation': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="50" y="50" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="190" y="50" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="50" y="170" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="190" y="170" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <path d="M110 130 Q170 130 170 170" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" strokeOpacity="0.3"/>
        <path d="M250 130 Q190 130 190 170" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" strokeOpacity="0.3"/>
      </svg>
    ),
    'security-compliance': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M200 50 L270 120 L270 230 L200 300 L130 230 L130 120 Z" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <circle cx="200" cy="160" r="40" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <path d="M200 130 L200 150 M185 165 L215 165" stroke="white" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.4"/>
      </svg>
    ),
    'data-analytics': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="60" y="180" width="60" height="80" rx="4" fill="white" fillOpacity="0.2"/>
        <rect x="140" y="120" width="60" height="140" rx="4" fill="white" fillOpacity="0.3"/>
        <rect x="220" y="160" width="60" height="100" rx="4" fill="white" fillOpacity="0.2"/>
        <rect x="300" y="80" width="60" height="180" rx="4" fill="white" fillOpacity="0.3"/>
        <path d="M90 260 Q170 100 250 180 Q330 120 330 260" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" strokeOpacity="0.3"/>
      </svg>
    ),
    'ai-ml': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="200" cy="150" r="80" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <circle cx="200" cy="150" r="50" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <circle cx="200" cy="150" r="20" fill="white" fillOpacity="0.2"/>
        <path d="M120 150 Q200 70 280 150 Q200 230 120 150" stroke="white" strokeWidth="1" strokeDasharray="8 4" strokeOpacity="0.2"/>
      </svg>
    ),
    'enterprise-apps': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="60" y="60" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="220" y="60" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="60" y="180" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="220" y="180" width="120" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <path d="M120 140 Q200 140 200 180" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" strokeOpacity="0.3"/>
        <path d="M280 140 Q200 140 200 180" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" strokeOpacity="0.3"/>
      </svg>
    ),
    'digital-workplace': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="80" y="50" width="80" height="100" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="180" y="50" width="80" height="100" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="280" y="50" width="80" height="100" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="80" y="180" width="80" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
        <rect x="180" y="180" width="180" height="80" rx="8" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="1" strokeOpacity="0.3"/>
      </svg>
    ),
    'managed-services': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="200" cy="150" r="90" fill="white" fillOpacity="0.05" stroke="white" strokeWidth="1" strokeOpacity="0.2"/>
        <path d="M200 60 L200 240" stroke="white" strokeWidth="1" strokeDasharray="8 4" strokeOpacity="0.2"/>
        <path d="M110 150 L290 150" stroke="white" strokeWidth="1" strokeDasharray="8 4" strokeOpacity="0.2"/>
        <circle cx="200" cy="150" r="40" fill="white" fillOpacity="0.1" stroke="white" strokeWidth="2" strokeOpacity="0.4"/>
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
    'cloud-migration-guide': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <path d="M100 200 Q100 150 150 150 Q200 150 200 200 Q200 250 150 250 Q100 250 100 200" fill="#7C5CFF" opacity="0.3"/>
        <path d="M150 100 Q150 50 200 50 Q250 50 250 100 Q250 150 200 150 Q150 150 150 100" fill="#06B6D4" opacity="0.3"/>
        <path d="M200 200 Q200 150 250 150 Q300 150 300 200" fill="#00D4AA" opacity="0.2"/>
        <path d="M175 175 L225 175 M200 150 L200 200" stroke="white" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.5"/>
      </svg>
    ),
    'ci-cd-pipeline-template': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <rect x="30" y="80" width="80" height="120" rx="8" fill="#7C5CFF" opacity="0.3"/>
        <rect x="140" y="80" width="80" height="120" rx="8" fill="#06B6D4" opacity="0.3"/>
        <rect x="250" y="80" width="80" height="120" rx="8" fill="#00D4AA" opacity="0.3"/>
        <path d="M70 200 L180 200 M180 200 L290 200" stroke="white" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.5"/>
        <path d="M110 60 L110 80 M220 60 L220 80 M330 60 L330 80" stroke="white" strokeWidth="2" strokeOpacity="0.4"/>
      </svg>
    ),
    'security-hardening-checklist': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <rect x="50" y="50" width="300" height="200" rx="12" fill="white" fillOpacity="0.05" stroke="#EC4899" strokeWidth="2" strokeOpacity="0.4"/>
        <path d="M120 120 L150 150 L200 100" stroke="#EC4899" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.6"/>
        <rect x="120" y="170" width="160" height="16" rx="4" fill="#EC4899" opacity="0.3"/>
        <rect x="120" y="200" width="120" height="16" rx="4" fill="#EC4899" opacity="0.2"/>
        <rect x="120" y="230" width="80" height="16" rx="4" fill="#EC4899" opacity="0.1"/>
      </svg>
    ),
    'data-lake-architecture': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <ellipse cx="200" cy="200" rx="120" ry="80" fill="#F24E1E" opacity="0.2"/>
        <rect x="80" y="80" width="80" height="60" rx="8" fill="#7C5CFF" opacity="0.3"/>
        <rect x="240" y="80" width="80" height="60" rx="8" fill="#06B6D4" opacity="0.3"/>
        <rect x="80" y="300" width="80" height="60" rx="8" fill="#00D4AA" opacity="0.3"/>
        <rect x="240" y="300" width="80" height="60" rx="8" fill="#8B5CF6" opacity="0.3"/>
        <path d="M120 140 Q200 100 280 140" stroke="white" strokeWidth="2" strokeOpacity="0.3"/>
        <path d="M120 280 Q200 320 280 280" stroke="white" strokeWidth="2" strokeOpacity="0.3"/>
      </svg>
    ),
    'mlops-framework': (
      <svg viewBox="0 0 400 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={className}>
        <circle cx="200" cy="150" r="90" fill="white" fillOpacity="0.05" stroke="#8B5CF6" strokeWidth="2" strokeOpacity="0.3"/>
        <rect x="80" y="120" width="80" height="60" rx="8" fill="#7C5CFF" opacity="0.3"/>
        <rect x="240" y="120" width="80" height="60" rx="8" fill="#06B6D4" opacity="0.3"/>
        <rect x="80" y="240" width="80" height="60" rx="8" fill="#00D4AA" opacity="0.3"/>
        <rect x="240" y="240" width="80" height="60" rx="8" fill="#F24E1E" opacity="0.3"/>
        <path d="M160 150 L240 150 M200 90 L200 210" stroke="#8B5CF6" strokeWidth="2" strokeOpacity="0.4"/>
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