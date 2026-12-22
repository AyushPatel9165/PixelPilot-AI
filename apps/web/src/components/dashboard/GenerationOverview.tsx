import { useState } from 'react'
import type { ApiDailyBucket } from '../../api/stats'

interface GenerationOverviewProps {
  created: ApiDailyBucket[]
  completed: ApiDailyBucket[]
}

const WIDTH = 640
const HEIGHT = 220
const PAD_X = 36
const PAD_TOP = 16
const PAD_BOTTOM = 30

function buildPath(values: number[], max: number): string {
  if (values.length === 0) return ''
  const plotW = WIDTH - PAD_X * 2
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM
  const step = values.length > 1 ? plotW / (values.length - 1) : 0
  return values
    .map((value, index) => {
      const x = PAD_X + index * step
      const y = PAD_TOP + plotH - (max > 0 ? (value / max) * plotH : 0)
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

/**
 * "Generation overview" line chart from real daily buckets — projects
 * created vs generation runs completed over the last 30 days.
 */
export function GenerationOverview({ created, completed }: GenerationOverviewProps) {
  const [rangeDays, setRangeDays] = useState<7 | 30>(30)
  // Buckets arrive oldest → newest covering the last 30 days; the selector
  // narrows the visible window to the most recent N days.
  const createdWindow = created.slice(-rangeDays)
  const completedWindow = completed.slice(-rangeDays)
  const labels = createdWindow.map((bucket) => bucket.date)
  const createdValues = createdWindow.map((bucket) => bucket.count)
  const completedValues = completedWindow.map((bucket) => bucket.count)
  const max = Math.max(1, ...createdValues, ...completedValues)
  const hasData = createdValues.some((value) => value > 0) || completedValues.some((value) => value > 0)

  const firstLabel = labels[0] ?? ''
  const lastLabel = labels[labels.length - 1] ?? ''

  return (
    <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Generation overview</h2>
          <p className="mt-1 text-xs text-muted">Project activity across your workspace</p>
        </div>
        <label className="inline-flex items-center gap-1.5">
          <span className="sr-only">Chart time range</span>
          <select
            value={rangeDays}
            onChange={(event) => setRangeDays(Number(event.target.value) === 7 ? 7 : 30)}
            className="rounded-control border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </label>
      </div>

      {hasData ? (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="mt-3 w-full"
          role="img"
          aria-label="Daily projects created and generation runs completed over the last 30 days"
        >
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM
            const y = PAD_TOP + plotH - ratio * plotH
            return (
              <line
                key={ratio}
                x1={PAD_X}
                x2={WIDTH - PAD_X}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-border"
                strokeDasharray="4 5"
                strokeWidth="1"
              />
            )
          })}
          <path
            d={buildPath(createdValues, max)}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d={buildPath(completedValues, max)}
            fill="none"
            stroke="#a78bfa"
            strokeWidth="2"
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <text x={PAD_X} y={HEIGHT - 8} className="fill-muted" fontSize="10">
            {firstLabel}
          </text>
          <text
            x={WIDTH - PAD_X}
            y={HEIGHT - 8}
            fontSize="10"
            textAnchor="end"
            className="fill-muted"
          >
            {lastLabel}
          </text>
          <text x={4} y={PAD_TOP + 8} fontSize="10" className="fill-muted">
            {max}
          </text>
        </svg>
      ) : (
        <p className="mt-6 rounded-control bg-canvas px-4 py-8 text-center text-sm text-muted">
          No activity in the last 30 days yet — run the pipeline to populate this chart.
        </p>
      )}

      <div className="mt-2 flex items-center gap-5 text-xs text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-5 rounded bg-[#22d3ee]" aria-hidden="true" />
          Projects created
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0.5 w-5 rounded bg-[#a78bfa]"
            aria-hidden="true"
            style={{ backgroundImage: 'repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 8px)' }}
          />
          Completed
        </span>
      </div>
    </div>
  )
}
