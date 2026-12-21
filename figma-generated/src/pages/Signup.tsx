import { Link } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, User, Github, Gitlab, Chrome, Monitor, ArrowRight, CheckCircle } from 'lucide-react'
import { useState } from 'react'
import { Heading, Text } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Section } from '@/components/layout/Section'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Logo, Wordmark } from '@/components/ui/Logo'
import { Container } from '@/components/layout'
import { cn } from '@/utils/cn'

export function Signup() {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    terms: false,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [passwordStrength, setPasswordStrength] = useState(0)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
    if (name === 'password') {
      setPasswordStrength(calculatePasswordStrength(value))
    }
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const calculatePasswordStrength = (password: string): number => {
    let strength = 0
    if (password.length >= 8) strength++
    if (/[A-Z]/.test(password)) strength++
    if (/[a-z]/.test(password)) strength++
    if (/[0-9]/.test(password)) strength++
    if (/[^A-Za-z0-9]/.test(password)) strength++
    return strength
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const newErrors: Record<string, string> = {}
    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required'
    if (!formData.email) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format'
    if (!formData.password) newErrors.password = 'Password is required'
    else if (formData.password.length < 8) newErrors.password = 'Password must be at least 8 characters'
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match'
    if (!formData.terms) newErrors.terms = 'You must accept the terms of service'

    setErrors(newErrors)
    if (Object.keys(newErrors).length === 0) {
      console.log('Signup:', formData)
    }
  }

  const passwordRequirements = [
    { label: 'At least 8 characters', test: formData.password.length >= 8 },
    { label: 'Uppercase letter', test: /[A-Z]/.test(formData.password) },
    { label: 'Lowercase letter', test: /[a-z]/.test(formData.password) },
    { label: 'Number', test: /[0-9]/.test(formData.password) },
    { label: 'Special character', test: /[^A-Za-z0-9]/.test(formData.password) },
  ]

  return (
    <Section padding="xl" className="min-h-[calc(100vh-80px)] flex items-center justify-center">
      <Container size="narrow">
        <div className="text-center mb-10">
          <Link to="/" className="inline-flex items-center gap-2 mb-6" aria-label="DevCore home">
            <Logo product="devcore" size="xl" />
            <Wordmark size="lg" />
          </Link>
          <Heading variant="heading-l" color="primary" className="mb-4">
            Create your free account
          </Heading>
          <Text variant="body-l" color="secondary">
            Start building your IT infrastructure with DevCore in minutes
          </Text>
        </div>

        <Card variant="default" className="w-full">
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              <Input
                label="Full name"
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                error={errors.fullName}
                placeholder="Jane Doe"
                iconLeft={<User className="w-5 h-5" aria-hidden="true" />}
                autoComplete="name"
                required
              />

              <Input
                label="Email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
                placeholder="you@example.com"
                iconLeft={<Mail className="w-5 h-5" aria-hidden="true" />}
                autoComplete="email"
                required
              />

              <div className="space-y-2">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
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
                  autoComplete="new-password"
                  required
                />
                {formData.password && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-body-s">
                      <div className="flex-1 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-error-500 via-warning-500 to-success-500 transition-all duration-300"
                          style={{ width: `${(passwordStrength / 5) * 100}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="text-neutral-400">
                        {['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][passwordStrength - 1] || 'Very weak'}
                      </span>
                    </div>
                    <ul className="space-y-1 ml-6">
                      {passwordRequirements.map((req, index) => (
                        <li key={index} className="flex items-center gap-2 text-body-s">
                          <CheckCircle
                            className={cn('w-4 h-4 flex-shrink-0', req.test ? 'success-500' : 'neutral-600')}
                            aria-hidden="true"
                          />
                          <span className={cn(req.test ? 'text-success-500' : 'text-neutral-500')}>
                            {req.label}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <Input
                label="Confirm password"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                placeholder="••••••••"
                iconLeft={<Lock className="w-5 h-5" aria-hidden="true" />}
                autoComplete="new-password"
                required
              />

              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="terms"
                  name="terms"
                  checked={formData.terms}
                  onChange={handleChange}
                  className="mt-1 w-4 h-4 rounded border-neutral-700 bg-neutral-900 text-brand-500 focus:ring-brand-500"
                  aria-describedby="terms-error"
                />
                <label htmlFor="terms" className="text-body-s text-neutral-300 leading-relaxed">
                  I agree to the{' '}
                  <Link to="/terms" className="brand-400 hover:brand-300 underline underline-offset-2">
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link to="/privacy" className="brand-400 hover:brand-300 underline underline-offset-2">
                    Privacy Policy
                  </Link>
                </label>
              </div>
              {errors.terms && (
                <p id="terms-error" className="text-body-s text-error-500 ml-7" role="alert">
                  {errors.terms}
                </p>
              )}

              <Button type="submit" fullWidth size="lg" className="gap-2">
                Create account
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
                Already have an account?{' '}
                <Link to="/login" className="font-medium brand-400 hover:brand-300 transition-colors">
                  Sign in
                </Link>
              </Text>
            </div>

            <div className="mt-6 p-4 rounded-lg bg-brand-500/10 border border-brand-500/20">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-brand-500/20 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 brand-400" aria-hidden="true" />
                </div>
                <div>
                  <Text variant="body-s" color="primary" className="font-medium mb-1">
                    Free forever for individuals
                  </Text>
                  <Text variant="caption" color="secondary">
                    Free tier includes cloud monitoring, basic DevOps tools, and community support.
                  </Text>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </Container>
    </Section>
  )
}