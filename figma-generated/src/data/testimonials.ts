export interface Testimonial {
  quote: string
  author: string
  role: string
  company: string
  avatar?: string
  stat?: {
    value: string
    label: string
  }
}

export const testimonials: Testimonial[] = [
  {
    quote: "DevCore transformed our cloud infrastructure from a cost center into a strategic advantage. We reduced operational costs by 37% while improving uptime to 99.99%.",
    author: "Rajesh Kumar",
    role: "CTO",
    company: "TechMahindra",
    stat: {
      value: "37%",
      label: "cost reduction in 6 months",
    },
  },
  {
    quote: "The zero-trust security suite and automated compliance saved our team hundreds of hours on audit preparation. SOC2 Type II achieved in record time.",
    author: "Priya Sharma",
    role: "Head of Security",
    company: "Paytm",
    stat: {
      value: "80%",
      label: "less audit prep time",
    },
  },
  {
    quote: "GitOps workflows and the developer portal accelerated our deployment frequency from monthly to daily. Our developers finally have the autonomy they need.",
    author: "Amit Patel",
    role: "VP Engineering",
    company: "Zomato",
  },
  {
    quote: "DevCore's AI-powered operations detected anomalies before they became incidents. Predictive scaling alone saved us millions during peak traffic events.",
    author: "Neha Singh",
    role: "Director of Platform",
    company: "Swiggy",
    stat: {
      value: "99.99%",
      label: "incident prediction accuracy",
    },
  },
]