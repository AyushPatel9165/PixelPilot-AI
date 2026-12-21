import { Link } from 'react-router-dom'
import { Home } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'

export function NotFound() {
  return (
    <Section padding="xl" variant="hero" className="text-center min-h-[70vh] flex items-center">
      <div className="max-w-xl mx-auto">
        <Heading variant="display-l" level={1} color="primary" className="mb-4">
          404
        </Heading>
        <Heading variant="heading-l" color="primary" className="mb-6">
          Page not found
        </Heading>
        <Text variant="body-xl" color="secondary" className="mb-10">
          Sorry, we couldn&apos;t find the page you&apos;re looking for. It might have been moved or doesn&apos;t exist.
        </Text>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" asChild className="gap-2">
            <Link to="/">
              <Home className="w-5 h-5" aria-hidden="true" />
              Back to home
            </Link>
          </Button>
        </div>
      </div>
    </Section>
  )
}
