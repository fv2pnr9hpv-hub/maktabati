'use client'

import { useState } from 'react'
import { Sheet } from '@/components/sheet'
import { MAX_GOAL, type ReadingGoal } from '@/lib/books'

export function ReadingGoalSheet({
  open,
  goal,
  yearOptions,
  onClose,
  onSave,
}: {
  open: boolean
  goal: ReadingGoal
  yearOptions?: number[]
  onClose: () => void
  onSave: (next: ReadingGoal) => Promise<void>
}) {
  const title = yearOptions ? 'إضافة هدف لعام سابق' : `تعديل هدف القراءة لعام ${goal.year}`
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open && <GoalForm goal={goal} yearOptions={yearOptions} onClose={onClose} onSave={onSave} />}
    </Sheet>
  )
}

function GoalForm({
  goal,
  yearOptions,
  onClose,
  onSave,
}: {
  goal: ReadingGoal
  yearOptions?: number[]
  onClose: () => void
  onSave: (next: ReadingGoal) => Promise<void>
}) {
  const [year, setYear] = useState(goal.year)
  const [target, setTarget] = useState(String(goal.target))
  const [readBefore, setReadBefore] = useState(String(goal.readBefore))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const isCurrentYear = year === new Date().getFullYear()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const t = Number(target)
    const r = Number(readBefore)
    if (!Number.isInteger(t) || t < 1 || t > MAX_GOAL) {
      setError(`أدخل هدفاً بين 1 و${MAX_GOAL}.`)
      return
    }
    if (!Number.isInteger(r) || r < 0 || r > MAX_GOAL) {
      setError('أدخل عدداً صحيحاً للكتب المقروءة سابقاً.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await onSave({ year, target: t, readBefore: r })
      onClose()
    } catch {
      setError('تعذّر حفظ الهدف. حاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  const step = (setter: (v: string) => void, value: string, delta: number, min: number) =>
    setter(String(Math.min(MAX_GOAL, Math.max(min, (Number(value) || 0) + delta))))

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {yearOptions && (
        <div className="flex flex-col gap-2">
          <label htmlFor="goal-year" className="text-sm font-medium">
            العام
          </label>
          <select
            id="goal-year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="h-12 rounded-2xl bg-card px-4 text-lg font-bold ring-1 ring-border outline-none focus:ring-2 focus:ring-primary"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      )}
      <NumberField
        id="goal-target"
        label="عدد الكتب التي أريد قراءتها"
        value={target}
        min={1}
        onChange={setTarget}
        onStep={(d) => step(setTarget, target, d, 1)}
      />
      <NumberField
        id="goal-read-before"
        label={isCurrentYear ? 'كتب قرأتها هذا العام قبل استخدام التطبيق' : 'كتب قرأتها ذلك العام وليست في مكتبتك'}
        hint={
          isCurrentYear
            ? 'تُضاف إلى الكتب التي علّمتها كمقروءة هذا العام.'
            : 'تُضاف إلى كتب مكتبتك التي سنة قراءتها هي هذا العام.'
        }
        value={readBefore}
        min={0}
        onChange={setReadBefore}
        onStep={(d) => step(setReadBefore, readBefore, d, 0)}
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="h-12 flex-1 rounded-2xl bg-primary font-semibold text-primary-foreground transition-opacity hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? 'جارٍ الحفظ…' : 'حفظ الهدف'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-12 flex-1 rounded-2xl bg-secondary font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
        >
          إلغاء
        </button>
      </div>
    </form>
  )
}

function NumberField({
  id,
  label,
  hint,
  value,
  min,
  onChange,
  onStep,
}: {
  id: string
  label: string
  hint?: string
  value: string
  min: number
  onChange: (v: string) => void
  onStep: (delta: number) => void
}) {
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label={`زيادة: ${label}`}
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-xl font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
        >
          +
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={MAX_GOAL}
          step={1}
          value={value}
          aria-describedby={hintId}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 min-w-0 flex-1 rounded-2xl bg-card px-4 text-center text-lg font-bold ring-1 ring-border outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label={`إنقاص: ${label}`}
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-xl font-semibold text-secondary-foreground transition-colors hover:bg-secondary/80"
        >
          {'−'}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}
