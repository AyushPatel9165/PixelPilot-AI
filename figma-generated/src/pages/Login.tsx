import { Link } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, Github, Gitlab, Chrome, Monitor, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Logo, Wordmark } from '@/components/ui/Logo'
import { Container } from '@/components/layout'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const newErrors: Record<string, string> = {}
    if (!email) newErrors.email = 'Email is required'
    if (!password) newErrors.password = 'Password is required'
    setErrors(newErrors)
    if (Object.keys(newErrors).length === 0) {
      // Handle login
      console.log('Login:', { email, password })
    }
  }

  return (
    <Section padding="xl" className="min-h-[calc(100vh-80px)] flex items-center justify-center">
      <Container size="narrow">
        <div className="text-center mb-10">
          <Link to="/" className="inline-flex items-center gap-2 mb-6" aria-label="DevCore home">
            <Logo product="devcore" size="xl" />
            <Wordmark size="lg" />
          </Link>
          <Heading variant="heading-l" color="primary" className="mb-4">
            Welcome back
          </Heading>
          <Text variant="body-l" color="secondary">
            Sign in to your DevCore account to continue
          </Text>
        </div>

        <Card variant="default" className="w-full">
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              <div className="space-y-4">
                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={errors.email}
                  placeholder="you@example.com"
                  iconLeft={<Mail className="w-5 h-5" aria-hidden="true" />}
                  autoComplete="email"
                  required
                />
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={errors.password}
                  placeholder="••••••••"
                  iconLeft={<Lock className="w-5 h-5" aria-hidden="true" />}
                  iconRight={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-neutral-500 hover:text-neutral-300"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  }
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-neutral-700 bg-neutral-900 text-brand-500 focus:ring-brand-500"
                  />
                  <span className="text-body-s text-neutral-300">Remember me</span>
                </label>
                <Link
                  to="/contact"
                  className="text-body-s font-medium brand-400 hover:brand-300 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>

              <Button type="submit" fullWidth size="lg" className="gap-2">
                Sign in
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </Button>
            </form>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-neutral-800" />
              </div>
              <div className="relative flex justify-center text-body-s text-neutral-500 bg-neutral-950 px-4">
                Or continue with
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                type="button"
                className="gap-2 justify-center"
              >
                <Gitlab className="w-5 h-5" aria-hidden="true" />
                GitLab
              </Button>
              <Button
                variant="outline"
                type="button"
                className="gap-2 justify-center"
              >
                <Monitor className="w-5 h-5" aria-hidden="true" />
                Microsoft
              </Button>
              <Button
                variant="outline"
                type="button"
                className="gap-2 justify-center"
              >
                <Chrome className="w-5 h-5" aria-hidden="true" />
                Google
              </Button>
              <Button
                variant="outline"
                type="button"
                className="gap-2 justify-center"
              >
                <Github className="w-5 h-5" aria-hidden="true" />
                GitHub
              </Button>
            </div>

            <div className="mt-8 text-center">
              <Text variant="body-m" color="secondary">
                Don&apos;t have an account?{' '}
                <Link to="/signup" className="font-medium brand-400 hover:brand-300 transition-colors">
                  Sign up for free
                </Link>
              </Text>
            </div>
          </CardContent>
        </Card>
      </Container>
    </Section>
  )
}