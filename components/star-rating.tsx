'use client'

import { useId, useState } from 'react'
import { cn } from '@/lib/utils'

const STAR_PATH =
  'M12.3 2.2 Q13.4 5.6 14.9 8.6 Q18.6 8.9 21.8 9.6 Q19.3 12 16.6 14.2 Q17.5 17.7 18.4 21.1 Q15.1 19.1 12.1 17.4 Q9 19.3 5.7 21.3 Q6.6 17.6 7.5 14 Q4.7 11.8 2.3 9.2 Q5.8 9 9.2 8.7 Q10.6 5.4 12.3 2.2 Z'

function SketchStar({ filled, className }: { filled: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-7 overflow-visible', className)}>
      <defs>
        <pattern id={`hatch-${id}`} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-60)">
          <line x1="0" y1="0" x2="0" y2="2.6" stroke="currentColor" strokeWidth="1.3" />
        </pattern>
        <filter id={`rough-${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="0.9" />
        </filter>
      </defs>
      <g filter={`url(#rough-${id})`}>
        {filled && <path d={STAR_PATH} fill={`url(#hatch-${id})`} />}
        <path
          d={STAR_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}

export function StarRatingDisplay({ value, className }: { value: number; className?: string }) {
  return (
    <span role="img" aria-label={`${value} من 5 نجوم`} className={cn('flex items-center gap-0.5 text-foreground', className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <SketchStar key={n} filled={n <= value} className="size-5" />
      ))}
    </span>
  )
}

export function StarRatingInput({
  value,
  onChange,
  legend,
  compact = false,
}: {
  value: number
  onChange: (v: number) => void
  legend: string
  compact?: boolean
}) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  if (compact) {
    return (
      <div role="radiogroup" aria-label={legend} className="flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} من 5`}
            onClick={() => onChange(value === n ? 0 : n)}
            onMouseEnter={() => setHover(n)}
            className="rounded-md p-0.5 text-foreground transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SketchStar filled={n <= shown} className="size-5" />
          </button>
        ))}
      </div>
    )
  }
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">
        {legend} <span className="font-normal text-muted-foreground">(اختياري)</span>
      </legend>
      <div className="flex items-center justify-between gap-3 rounded-xl bg-card px-3 py-2 ring-1 ring-border">
        <div role="radiogroup" aria-label={legend} className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} من 5`}
              onClick={() => onChange(value === n ? 0 : n)}
              onMouseEnter={() => setHover(n)}
              className="rounded-md p-0.5 text-foreground transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SketchStar filled={n <= shown} />
            </button>
          ))}
        </div>
        {value > 0 && (
          <button
            type="button"
            onClick={() => onChange(0)}
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
          >
            مسح
          </button>
        )}
      </div>
    </fieldset>
  )
}
