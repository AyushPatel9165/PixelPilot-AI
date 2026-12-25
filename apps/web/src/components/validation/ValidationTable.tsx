import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Circle,
  XCircle,
} from 'lucide-react'
import type { DesignValidation, ValidationCheck } from '../../api/agents'

function checkVisual(status: ValidationCheck['status']) {
  switch (status) {
    case 'passed':
      return (
        <CheckCircle2
          aria-hidden="true"
          size={17}
          className="shrink-0 text-green-600 dark:text-green-400"
        />
      )
    case 'warning':
      return (
        <AlertTriangle
          aria-hidden="true"
          size={17}
          className="shrink-0 text-amber-600 dark:text-amber-400"
        />
      )
    case 'skipped':
    case 'unverified':
      return (
        <Circle
          aria-hidden="true"
          size={17}
          className="shrink-0 text-muted"
        />
      )
    default:
      return (
        <XCircle
          aria-hidden="true"
          size={17}
          className="shrink-0 text-red-600 dark:text-red-400"
        />
      )
  }
}

function checkBadge(status: ValidationCheck['status']) {
  switch (status) {
    case 'passed':
      return (
        <span className="inline-flex items-center rounded-full border border-green-300 bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
          Passed
        </span>
      )
    case 'warning':
      return (
        <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Warning
        </span>
      )
    case 'skipped':
      return (
        <span className="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-muted">
          Skipped
        </span>
      )
    case 'unverified':
      return (
        <span className="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-muted">
          Unverified
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          Failed
        </span>
      )
  }
}

export function ValidationTable({ report }: { report: DesignValidation }) {
  const isPassed = report.status === 'passed'
  const isWarning = report.status === 'completed_with_warnings'
  const skipped = report.summary.skipped ?? 0
  const unverified = report.summary.unverified ?? 0
  const failingChecks = report.checks.filter((check) => check.status === 'failed')

  const headerTone = isPassed
    ? 'border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30'
    : isWarning
      ? 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30'
      : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30'

  const titleTone = isPassed
    ? 'text-green-900 dark:text-green-200'
    : isWarning
      ? 'text-amber-900 dark:text-amber-200'
      : 'text-red-900 dark:text-red-200'

  const titleText = isPassed
    ? 'Delivery passed every check'
    : isWarning
      ? 'Delivery completed with warnings'
      : 'Delivery has failing checks'

  return (
    <section
      aria-label="Design validation"
      className="overflow-hidden rounded-card border border-border bg-surface shadow-card"
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 ${headerTone}`}
      >
        <div className="flex items-center gap-2.5">
          {isPassed ? (
            <CheckCircle2
              aria-hidden="true"
              size={20}
              className="text-green-700 dark:text-green-400"
            />
          ) : isWarning ? (
            <AlertTriangle
              aria-hidden="true"
              size={20}
              className="text-amber-700 dark:text-amber-400"
            />
          ) : (
            <AlertCircle
              aria-hidden="true"
              size={20}
              className="text-red-700 dark:text-red-400"
            />
          )}
          <div>
            <p className={`text-sm font-semibold ${titleTone}`}>{titleText}</p>
            <p className="text-xs text-muted">
              Delivery scope: {report.summary.passed} passed ·{' '}
              {report.summary.warning} warning(s) · {report.summary.failed}{' '}
              failed · {skipped} skipped · {unverified} unverified of{' '}
              {report.summary.total} checks
            </p>
            {report.qa_summary && (
              <p className="mt-0.5 text-xs text-muted">
                QA scope (generated app): {report.qa_summary.passed}/
                {report.qa_summary.total} passed · {report.qa_summary.failed}{' '}
                failed · {report.qa_summary.skipped} skipped
                {report.qa_summary.fix_attempts
                  ? ` · ${report.qa_summary.fix_attempts} auto-fix attempt(s)`
                  : ''}
              </p>
            )}
          </div>
        </div>
        <span className="text-xs text-muted">
          {new Date(report.generated_at).toLocaleString()}
        </span>
      </div>

      {failingChecks.length > 0 && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50/60 px-6 py-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/20 dark:text-red-200"
        >
          <p className="font-semibold">Action required:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {failingChecks.map((check) => (
              <li key={check.id}>
                <span className="font-medium">{check.label}:</span>{' '}
                {check.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="divide-y divide-border">
        {report.checks.map((check) => (
          <li
            key={check.id}
            className="flex flex-col gap-1.5 px-6 py-3.5 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {checkVisual(check.status)}
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {check.label}
                </p>
                <p className="text-xs leading-relaxed text-muted">
                  {check.detail}
                </p>
              </div>
            </div>
            <div className="pl-[30px] sm:pl-0">{checkBadge(check.status)}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}
