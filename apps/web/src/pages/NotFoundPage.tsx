import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-xl rounded-card border border-border bg-surface p-6">
      <p className="text-xs font-semibold tracking-[0.14em] text-muted">404</p>
      <h1 className="mt-2 text-xl font-semibold text-foreground">Page not found</h1>
      <Link
        to="/"
        className="mt-4 inline-flex rounded-control text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Return to foundation
      </Link>
    </section>
  )
}
