import { Link } from 'react-router-dom'
import { ArrowRight, Code, GraduationCap, LifeBuoy, Shield, Twitter, Linkedin, Youtube, Instagram } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { cn } from '@/utils/cn'

const resourceCategories = [
  {
    name: 'Learn',
    description: 'Tutorials, courses, and guides to master IT operations',
    icon: GraduationCap,
    color: 'brand',
    items: [
      { name: 'Documentation', href: '/docs', description: 'Complete API and platform documentation' },
      { name: 'Training & Certification', href: '/training', description: 'Structured courses and certifications' },
      { name: 'Webinars', href: '/webinars', description: 'Live and on-demand technical sessions' },
      { name: 'Best Practices', href: '/best-practices', description: 'Expert tips for cloud, DevOps, and security' },
    ],
  },
  {
    name: 'Build',
    description: 'Tools and integrations for modern infrastructure',
    icon: Code,
    color: 'devmode',
    items: [
      { name: 'Terraform Modules', href: '/terraform', description: 'Pre-built infrastructure as code modules' },
      { name: 'Kubernetes Operators', href: '/k8s-operators', description: 'Custom operators for automated operations' },
      { name: 'API & SDKs', href: '/api', description: 'Programmatic access to all DevCore services' },
      { name: 'CLI Tools', href: '/cli', description: 'Command-line tools for developers and operators' },
    ],
  },
  {
    name: 'Security & Compliance',
    description: 'Resources for zero-trust and regulatory compliance',
    icon: Shield,
    color: 'security',
    items: [
      { name: 'Security Guides', href: '/security-guides', description: 'Zero-trust implementation and hardening' },
      { name: 'Compliance Frameworks', href: '/compliance', description: 'SOC2, HIPAA, GDPR, FedRAMP resources' },
      { name: 'Audit Reports', href: '/audit-reports', description: 'Third-party security assessments' },
      { name: 'Vulnerability Management', href: '/vulnerability-management', description: 'Scanning, patching, and remediation' },
    ],
  },
  {
    name: 'Support',
    description: 'Get help when you need it',
    icon: LifeBuoy,
    color: 'success',
    items: [
      { name: 'Help Center', href: '/help', description: 'Search documentation and FAQs' },
      { name: 'Technical Support', href: '/contact', description: 'Contact our support team directly' },
      { name: 'Community Forum', href: '/community', description: 'Ask questions and share knowledge' },
      { name: 'Status Page', href: '/status', description: 'Real-time system status updates' },
    ],
  },
]

const blogPosts = [
  {
    title: 'How AI is transforming IT operations',
    excerpt: 'An inside look at how our new AI features are helping teams automate infrastructure and reduce incidents.',
    author: 'DevCore Team',
    date: 'Dec 10, 2024',
    readTime: '8 min read',
    category: 'AI & Operations',
    href: '/blog/ai-transforming-it-operations',
  },
  {
    title: 'Building scalable cloud infrastructure',
    excerpt: 'Best practices for creating maintainable cloud architectures that grow with your organization.',
    author: 'Sarah Chen',
    date: 'Dec 5, 2024',
    readTime: '12 min read',
    category: 'Cloud Architecture',
    href: '/blog/scalable-cloud-infrastructure',
  },
  {
    title: 'Zero-trust security: A year in review',
    excerpt: 'How zero-trust architecture has transformed security posture for enterprise customers.',
    author: 'Marcus Johnson',
    date: 'Nov 28, 2024',
    readTime: '6 min read',
    category: 'Security',
    href: '/blog/zero-trust-year-review',
  },
  {
    title: 'Data lakehouse patterns for modern analytics',
    excerpt: 'How unified data platforms are making analytics more accessible and cost-effective.',
    author: 'Emily Rodriguez',
    date: 'Nov 20, 2024',
    readTime: '5 min read',
    category: 'Data & Analytics',
    href: '/blog/data-lakehouse-patterns',
  },
]

export function Resources() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="resources-hero-heading">
        <div className="max-w-3xl mx-auto text-center">
          <Heading
            id="resources-hero-heading"
            variant="display-l"
            level={1}
            color="primary"
            balanced
            className="mb-6"
          >
            Resources to accelerate your IT transformation
          </Heading>
          <Text variant="body-xl" color="secondary" className="text-balance">
            Everything you need to learn, build, secure, and operate modern infrastructure.
          </Text>
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="categories-heading">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <Heading id="categories-heading" variant="heading-l" color="primary" className="mb-2">
              Explore by category
            </Heading>
            <Text variant="body-m" color="secondary">
              Find the resources you need for every stage of your IT journey
            </Text>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {resourceCategories.map((category) => (
              <CategoryCard key={category.name} category={category} />
            ))}
          </div>
        </div>
      </Section>

      <Section variant="alt" padding="lg" aria-labelledby="blog-heading">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-12">
            <div>
              <Heading id="blog-heading" variant="heading-l" color="primary" className="mb-2">
                Latest from the DevCore blog
              </Heading>
              <Text variant="body-m" color="secondary">
                Insights, tutorials, and stories from the DevCore team and community
              </Text>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/blog">View all posts</Link>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {blogPosts.map((post) => (
              <BlogCard key={post.title} post={post} />
            ))}
          </div>
        </div>
      </Section>

      <Section padding="lg" className="text-center" aria-labelledby="connect-heading">
        <div className="max-w-3xl mx-auto">
          <Heading id="connect-heading" variant="heading-l" color="primary" className="mb-4">
            Stay connected
          </Heading>
          <Text variant="body-l" color="secondary" className="mb-8">
            Follow us for updates, tips, and community highlights.
          </Text>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="https://twitter.com/devcore" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-body-m text-neutral-300 hover:border-brand-500/50 transition-colors" aria-label="Follow us on Twitter">
              <Twitter className="w-5 h-5" aria-hidden="true" />
              Twitter
            </a>
            <a href="https://linkedin.com/company/devcore" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-body-m text-neutral-300 hover:border-brand-500/50 transition-colors" aria-label="Follow us on LinkedIn">
              <Linkedin className="w-5 h-5" aria-hidden="true" />
              LinkedIn
            </a>
            <a href="https://youtube.com/devcore" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-body-m text-neutral-300 hover:border-brand-500/50 transition-colors" aria-label="Subscribe on YouTube">
              <Youtube className="w-5 h-5" aria-hidden="true" />
              YouTube
            </a>
            <a href="https://instagram.com/devcore" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-body-m text-neutral-300 hover:border-brand-500/50 transition-colors" aria-label="Follow us on Instagram">
              <Instagram className="w-5 h-5" aria-hidden="true" />
              Instagram
            </a>
          </div>
        </div>
      </Section>
    </>
  )
}

function CategoryCard({ category }: { category: typeof resourceCategories[0] }) {
  return (
    <Card variant="feature" className="group h-full">
      <CardContent className="p-6 h-full flex flex-col">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[var(--category-color)]/20 mb-4 group-hover:bg-[var(--category-color)]/30 transition-colors" style={{ '--category-color': category.color } as React.CSSProperties}>
          <category.icon className={cn("w-6 h-6", category.color === 'brand' && 'brand-400', category.color === 'devmode' && 'devmode', category.color === 'security' && 'security-500', category.color === 'success' && 'success-500')} aria-hidden="true" />
        </div>
        <Heading variant="heading-m" color="primary" className="mb-2">
          {category.name}
        </Heading>
        <Text variant="body-s" color="secondary" className="mb-6 flex-1">
          {category.description}
        </Text>
        <ul className="space-y-3">
          {category.items.map((item) => (
            <li key={item.name}>
              <Link
                to={item.href}
                className="flex items-center gap-2 text-body-s text-neutral-400 hover:text-brand-400 transition-colors group"
              >
                <span className="font-medium group-hover:underline">{item.name}</span>
                <span aria-hidden="true">–</span>
                <span className="text-neutral-500">{item.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function BlogCard({ post }: { post: typeof blogPosts[0] }) {
  return (
    <Card variant="feature" className="group overflow-hidden">
      <div className="aspect-video bg-gradient-to-br from-brand-500/20 to-purple-500/20 relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 400 300%22%3E%3Crect width=%22400%22 height=%22300%22 fill=%22%231a1a1a%22/%3E%3Crect x=%2250%22 y=%2250%22 width=%22300%22 height=%22200%22 rx=%228%22 fill=%22%23ffffff%22 fill-opacity=%220.03%22 stroke=%22%23ffffff%22 stroke-opacity=%220.1%22 stroke-width=%221%22/%3E%3C/svg%3E')] opacity-50" aria-hidden="true" />
      </div>
      <CardContent className="p-6 flex flex-col h-full">
        <div className="flex items-center gap-2 text-body-s text-neutral-400 mb-3">
          <span className="px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-400 font-medium">{post.category}</span>
          <span aria-hidden="true">·</span>
          <span>{post.readTime}</span>
        </div>
        <Link to={post.href} className="group">
          <Heading variant="heading-s" color="primary" className="mb-2 group-hover:text-brand-400 transition-colors line-clamp-2">
            {post.title}
          </Heading>
        </Link>
        <Text variant="body-s" color="secondary" className="mb-4 flex-1 line-clamp-3">
          {post.excerpt}
        </Text>
        <div className="flex items-center gap-3 text-body-s text-neutral-500 pt-4 border-t border-neutral-800">
          <span className="font-medium text-neutral-300">{post.author}</span>
          <span aria-hidden="true">·</span>
          <span>{post.date}</span>
        </div>
      </CardContent>
    </Card>
  )
}