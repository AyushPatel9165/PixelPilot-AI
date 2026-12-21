import { Link } from 'react-router-dom'
import { Twitter, Linkedin, Instagram, Youtube, Music, Github } from 'lucide-react'
import { Container } from '@/components/layout/Container'
import { Logo } from '@/components/ui/Logo'

const footerLinks = {
  products: [
    { name: 'IT Services', href: '/products' },
    { name: 'Cloud Solutions', href: '/products' },
    { name: 'DevOps & Automation', href: '/products' },
    { name: 'Cybersecurity', href: '/products' },
    { name: 'Data & Analytics', href: '/products' },
    { name: 'AI & ML Solutions', href: '/products' },
    { name: 'Enterprise Software', href: '/products' },
    { name: 'Digital Transformation', href: '/products' },
    { name: 'Pricing', href: '/pricing' },
    { name: 'Case Studies', href: '/products' },
  ],
  solutions: [
    { name: 'Enterprise IT', href: '/solutions' },
    { name: 'Startup Solutions', href: '/solutions' },
    { name: 'E-commerce Platform', href: '/solutions' },
    { name: 'Healthcare IT', href: '/solutions' },
    { name: 'FinTech Solutions', href: '/solutions' },
    { name: 'EdTech Platforms', href: '/solutions' },
    { name: 'Remote Work Tools', href: '/solutions' },
    { name: 'Legacy Modernization', href: '/solutions' },
    { name: 'Cloud Migration', href: '/solutions' },
    { name: 'API Development', href: '/solutions' },
  ],
  resources: [
    { name: 'DevCore Blog', href: '/resources' },
    { name: 'Documentation', href: '/resources' },
    { name: 'API Reference', href: '/resources' },
    { name: 'Tutorials', href: '/resources' },
    { name: 'Whitepapers', href: '/resources' },
    { name: 'Webinars', href: '/resources' },
    { name: 'Case Studies', href: '/resources' },
    { name: 'Community Forum', href: '/resources' },
    { name: 'Help Center', href: '/resources' },
    { name: 'DevCore Support', href: '/resources' },
  ],
  company: [
    { name: 'About Us', href: '/products' },
    { name: 'Careers', href: '/products' },
    { name: 'News & Press', href: '/products' },
    { name: 'Contact', href: '/contact' },
    { name: 'Trust & Security', href: '/products' },
    { name: 'Investors', href: '/products' },
    { name: 'Sustainability', href: '/products' },
  ],
  legal: [
    { name: 'Privacy Policy', href: '/products' },
    { name: 'Terms of Service', href: '/products' },
    { name: 'Cookie Policy', href: '/products' },
    { name: 'Security', href: '/products' },
    { name: 'Accessibility', href: '/products' },
    { name: 'Licenses', href: '/products' },
  ],
}

const socialLinks = [
  { name: 'Twitter', href: 'https://twitter.com/devcore', icon: Twitter },
  { name: 'LinkedIn', href: 'https://linkedin.com/company/devcore', icon: Linkedin },
  { name: 'Instagram', href: 'https://instagram.com/devcore', icon: Instagram },
  { name: 'YouTube', href: 'https://youtube.com/devcore', icon: Youtube },
  { name: 'TikTok', href: 'https://tiktok.com/@devcore', icon: Music },
  { name: 'GitHub', href: 'https://github.com/devcore', icon: Github },
]

export function Footer() {
  return (
    <footer className="bg-neutral-950 border-t border-neutral-800" role="contentinfo">
      <Container className="py-16 lg:py-20">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-8 lg:gap-12">
          <div className="col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-2 mb-6" aria-label="DevCore home">
              <Logo product="devcore" size="xl" />
            </Link>
            <p className="text-body-m text-neutral-400 mb-6 max-w-xs">
              Your trusted partner for IT solutions, cloud services, and digital transformation.
            </p>
            <div className="flex gap-4">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.name}
                  className="text-neutral-500 hover:text-neutral-0 transition-colors"
                >
                  <social.icon className="w-5 h-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="Products">
            <h3 className="text-caption font-semibold text-neutral-300 uppercase tracking-wider mb-4">Products</h3>
            <ul className="space-y-3">
              {footerLinks.products.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Solutions">
            <h3 className="text-caption font-semibold text-neutral-300 uppercase tracking-wider mb-4">Solutions</h3>
            <ul className="space-y-3">
              {footerLinks.solutions.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Resources">
            <h3 className="text-caption font-semibold text-neutral-300 uppercase tracking-wider mb-4">Resources</h3>
            <ul className="space-y-3">
              {footerLinks.resources.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Company">
            <h3 className="text-caption font-semibold text-neutral-300 uppercase tracking-wider mb-4">Company</h3>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h3 className="text-caption font-semibold text-neutral-300 uppercase tracking-wider mb-4">Legal</h3>
            <ul className="space-y-3">
              {footerLinks.legal.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-body-m text-neutral-400 hover:text-neutral-0 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 lg:mt-16 pt-8 border-t border-neutral-800">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <p className="text-body-s text-neutral-500">
              © {new Date().getFullYear()} DevCore, Inc. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-body-s text-neutral-500">
              <span>Privacy</span>
              <span>Terms</span>
              <span>Cookies</span>
              <span>Security</span>
              <span>Do not sell my info</span>
            </div>
          </div>
        </div>
      </Container>
    </footer>
  )
}