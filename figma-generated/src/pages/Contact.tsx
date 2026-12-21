import { Link } from 'react-router-dom'
import { ArrowRight, Mail, Phone, MapPin } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
export function Contact() {
  return (
    <>
      <Section padding="xl" variant="hero" aria-labelledby="contact-heading">
        <div className="max-w-3xl mx-auto text-center">
          <Heading id="contact-heading" variant="display-l" level={1} color="primary" balanced className="mb-6">
            Get in touch
          </Heading>
          <Text variant="body-xl" color="secondary" className="text-balance mb-10">
            Have a question about our plans? Reach out to sales and we&apos;ll get back to you shortly.
          </Text>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" asChild className="gap-2">
              <Link to="/signup">Get started for free</Link>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Section>

      <Section padding="lg" aria-labelledby="contact-info-heading">
        <div className="max-w-4xl mx-auto">
          <Heading id="contact-info-heading" variant="heading-l" color="primary" className="mb-8 text-center">
            Contact sales
          </Heading>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Mail, label: 'Email', text: 'sales@example.com' },
              { icon: Phone, label: 'Phone', text: '+1 (555) 010-2030' },
              { icon: MapPin, label: 'Office', text: 'DevCore HQ, Bengaluru, India' },
            ].map((item) => (
              <Card key={item.label} variant="feature" className="p-6">
                <CardContent className="flex items-start gap-3">
                  <item.icon className="w-6 h-6 text-brand-500 flex-shrink-0" />
                  <div>
                    <div className="text-body-s text-neutral-500 uppercase tracking-wider mb-1">{item.label}</div>
                    <div className="text-body-m text-neutral-300">{item.text}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </Section>
    </>
  )
}
