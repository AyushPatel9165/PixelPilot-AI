import { Quote } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { companies } from '@/data/companies'
import { CompanyLogo } from '@/components/ui/CompanyLogos'
import { testimonials } from '@/data/testimonials'

export function Testimonial() {
  const mainTestimonial = testimonials[0]

  return (
    <Section padding="lg" aria-labelledby="testimonial-heading">
      <div className="max-w-4xl mx-auto">
        <Card variant="testimonial" className="relative overflow-hidden">
          <div className="absolute top-8 left-8 w-16 h-16 text-brand-500/20" aria-hidden="true">
            <Quote className="w-full h-full" />
          </div>
          <CardContent className="relative p-8 md:p-12 lg:p-16">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">
              <div className="flex-1 min-w-0">
                <blockquote className="relative z-10">
                  <p className="text-display-s font-medium text-neutral-0 leading-tight mb-8 text-balance">
                    &ldquo;{mainTestimonial.quote}&rdquo;
                  </p>
                  <footer className="flex items-center gap-4">
                    <div className="flex items-center gap-3">
                      <Avatar
                        name={mainTestimonial.author}
                        size="lg"
                        alt={`${mainTestimonial.author} avatar`}
                      />
                      <div>
                        <div className="font-semibold text-neutral-0">{mainTestimonial.author}</div>
                        <div className="text-body-s text-neutral-400">
                          {mainTestimonial.role}, {mainTestimonial.company}
                        </div>
                      </div>
                    </div>
                    {mainTestimonial.stat && (
                      <div className="hidden lg:flex items-center gap-4 ml-auto border-l border-neutral-800 pl-6">
                        <div className="text-3xl font-bold text-brand-400">{mainTestimonial.stat.value}</div>
                        <div className="text-body-m text-neutral-400">{mainTestimonial.stat.label}</div>
                      </div>
                    )}
                  </footer>
                </blockquote>
                {mainTestimonial.stat && (
                  <div className="lg:hidden mt-6 pt-6 border-t border-neutral-800 flex items-center justify-center gap-4">
                    <div className="text-3xl font-bold text-brand-400">{mainTestimonial.stat.value}</div>
                    <div className="text-body-m text-neutral-400">{mainTestimonial.stat.label}</div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-center gap-8 lg:gap-12 opacity-60 hover:opacity-100 transition-opacity duration-500">
            {companies.map((company) => (
              <CompanyLogo key={company.name} company={company} />
            ))}
          </div>
        </div>

        <div className="mt-16 grid md:grid-cols-3 gap-6">
          {testimonials.slice(1).map((testimonial) => (
            <Card key={testimonial.author} variant="testimonial" className="text-center p-8">
              <CardContent className="flex flex-col h-full">
                <div className="flex justify-center mb-4">
                  <Quote className="w-10 h-10 text-brand-500/30" aria-hidden="true" />
                </div>
                <blockquote className="flex-1 mb-6">
                  <p className="text-body-l text-neutral-300 leading-relaxed">&ldquo;{testimonial.quote}&rdquo;</p>
                </blockquote>
                <footer>
                  <Avatar
                    name={testimonial.author}
                    size="md"
                    className="mx-auto mb-3"
                    alt={`${testimonial.author} avatar`}
                  />
                  <div className="font-medium text-neutral-0">{testimonial.author}</div>
                  <div className="text-body-s text-neutral-400">
                    {testimonial.role}, {testimonial.company}
                  </div>
                  {testimonial.stat && (
                    <div className="mt-3 pt-3 border-t border-neutral-800 flex items-center justify-center gap-3">
                      <div className="text-2xl font-bold text-brand-400">{testimonial.stat.value}</div>
                      <div className="text-body-s text-neutral-400">{testimonial.stat.label}</div>
                    </div>
                  )}
                </footer>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Section>
  )
}