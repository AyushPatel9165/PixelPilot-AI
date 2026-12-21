import {
  Hero,
  AIAgentSection,
  ProductOverview,
  DesignShowcase,
  MakeSection,
  Testimonial,
  CommunityGrid,
} from '@/components/home'

export function Home() {
  return (
    <>
      <Hero />
      <AIAgentSection />
      <ProductOverview />
      <DesignShowcase />
      <MakeSection />
      <Testimonial />
      <CommunityGrid />
    </>
  )
}