import { cn } from '@/lib/utils'

export const fieldClass =
  'w-full rounded-xl bg-card px-3 py-2.5 ring-1 ring-border outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring'

export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  outlined = false,
}: {
  legend: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  outlined?: boolean
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className={cn('flex gap-1 rounded-xl bg-secondary p-1', outlined && 'ring-1 ring-border')}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'flex-1 cursor-pointer rounded-lg py-2 text-center text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
              value === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
