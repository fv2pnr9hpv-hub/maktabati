'use client'

import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { saveReadingGoal } from '@/app/actions/goals'
import { ReadingGoalSheet } from '@/components/reading-goal-sheet'
import { CalligraphyTitle } from '@/components/calligraphy-title'
import { bookCount, bookNoun } from '@/lib/book-count'
import { collectGenres, MIN_READ_YEAR, READING_GOAL as DEFAULT_GOAL, type Book, type ReadingGoal } from '@/lib/books'

const PAST_YEAR_RANGE = 30

function readInYear(book: Book, year: number, currentYear: number) {
  if (book.readYear === year) return true
  return year === currentYear && !book.readYear && !!book.readThisYear
}

function sortGoals(goals: ReadingGoal[]) {
  return [...goals].sort((a, b) => b.year - a.year)
}

export function StatsTab({
  library,
  wishlistCount,
  initialGoals,
}: {
  library: Book[]
  wishlistCount: number
  initialGoals: ReadingGoal[]
}) {
  const currentYear = new Date().getFullYear()
  const [goals, setGoals] = useState(() => sortGoals(initialGoals))
  const [editingYear, setEditingYear] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)

  const goal = goals.find((g) => g.year === currentYear) ?? { year: currentYear, target: DEFAULT_GOAL, readBefore: 0 }
  const pastGoals = goals.filter((g) => g.year < currentYear)
  const editingGoal = editingYear === null ? null : goals.find((g) => g.year === editingYear) ?? null
  const takenYears = new Set(goals.map((g) => g.year))
  const yearOptions: number[] = []
  for (let y = currentYear - 1; y >= Math.max(MIN_READ_YEAR, currentYear - PAST_YEAR_RANGE); y--) {
    if (!takenYears.has(y)) yearOptions.push(y)
  }

  function countFor(g: ReadingGoal) {
    return g.readBefore + library.filter((b) => readInYear(b, g.year, currentYear)).length
  }

  async function handleSave(next: ReadingGoal) {
    const previous = goals
    setGoals(sortGoals([...goals.filter((g) => g.year !== next.year), next]))
    try {
      const saved = await saveReadingGoal(next)
      setGoals((current) => sortGoals([...current.filter((g) => g.year !== saved.year), saved]))
    } catch (err) {
      setGoals(previous)
      throw err
    }
  }

  const READING_GOAL = goal.target
  const total = library.length
  const arabic = library.filter((b) => b.language === 'ar').length
  const english = total - arabic
  const arabicPct = total ? Math.round((arabic / total) * 100) : 0
  const readThisYear = countFor(goal)
  const goalPct = Math.min(100, Math.round((readThisYear / READING_GOAL) * 100))
  const read = library.filter((b) => b.status === 'read').length

  const genreCounts = collectGenres(library).map((g) => ({ genre: g, count: library.filter((b) => b.genre === g).length }))
    .filter((g) => g.count > 0)
    .sort((a, b) => b.count - a.count)
  const maxGenre = Math.max(1, ...genreCounts.map((g) => g.count))

  return (
    <section aria-labelledby="stats-heading" className="flex flex-col gap-4">
      <CalligraphyTitle name="stats" as="h2" id="stats-heading" className="h-8 self-start" />

      <div className="flex flex-col gap-4 rounded-3xl bg-primary p-5 text-primary-foreground">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm opacity-80">هدف القراءة لعام {goal.year}</p>
            <p className="mt-1 text-3xl font-bold">
              {readThisYear}
              <span className="text-base font-medium opacity-70"> / {READING_GOAL} {bookNoun(READING_GOAL)}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-primary-foreground/15 px-3 py-1 text-sm font-semibold">{goalPct}%</span>
            <button
              type="button"
              onClick={() => setEditingYear(goal.year)}
              aria-label="تعديل هدف القراءة"
              className="flex size-9 items-center justify-center rounded-full bg-primary-foreground/15 transition-colors hover:bg-primary-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="التقدم نحو هدف القراءة السنوي"
          aria-valuemin={0}
          aria-valuemax={READING_GOAL}
          aria-valuenow={readThisYear}
          className="h-3 overflow-hidden rounded-full bg-primary-foreground/15"
        >
          <div className="h-full rounded-full bg-primary-foreground transition-all" style={{ width: `${goalPct}%` }} />
        </div>
        <p className="text-sm opacity-80">
          {readThisYear >= READING_GOAL
            ? 'أحسنت! حققت هدفك لهذا العام.'
            : `تبقّى ${bookCount(READING_GOAL - readThisYear)} لتحقيق هدفك.`}
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">أهداف السنوات السابقة</h3>
          {yearOptions.length > 0 && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Plus className="size-4" aria-hidden="true" />
              إضافة عام
            </button>
          )}
        </div>
        {pastGoals.length === 0 ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            لم تُضف أهدافاً لسنوات سابقة بعد. أضف عاماً لتتابع ما قرأته فيه.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {pastGoals.map((g) => {
              const count = countFor(g)
              const pct = Math.min(100, Math.round((count / g.target) * 100))
              const achieved = count >= g.target
              return (
                <li key={g.year} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{g.year}</span>
                      <span className="text-sm text-muted-foreground">
                        <span className="font-semibold text-foreground">{count}</span> / {g.target} {bookNoun(g.target)}
                        {achieved && <span className="ms-2 text-primary">{'· تحقق'}</span>}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`التقدم نحو هدف عام ${g.year}`}
                      aria-valuemin={0}
                      aria-valuemax={g.target}
                      aria-valuenow={count}
                      className="h-2 overflow-hidden rounded-full bg-secondary"
                    >
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingYear(g.year)}
                    aria-label={`تعديل هدف عام ${g.year}`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: 'لدي', value: total },
          { label: 'قرأت', value: read },
          { label: 'أبحث عن', value: wishlistCount },
        ].map((item) => (
          <div key={item.label} className="flex flex-col gap-1 rounded-2xl bg-card p-3 ring-1 ring-border">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="flex items-baseline gap-1">
              <span className="text-2xl font-bold">{item.value}</span>
              <span className="text-sm font-medium text-muted-foreground">{bookNoun(item.value)}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
        <h3 className="font-semibold">العربية مقابل الإنجليزية</h3>
        <div className="flex h-4 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
          <div className="h-full bg-primary" style={{ width: `${arabicPct}%` }} />
          <div className="h-full bg-foreground" style={{ width: `${100 - arabicPct}%` }} />
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            {'عربي'} <span className="font-semibold">{arabic}</span>
            <span className="text-muted-foreground">({arabicPct}%)</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-foreground" aria-hidden="true" />
            {'إنجليزي'} <span className="font-semibold">{english}</span>
            <span className="text-muted-foreground">({100 - arabicPct}%)</span>
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
        <div className="flex items-baseline justify-between">
          <h3 className="font-semibold">حسب التصنيف</h3>
          <p className="text-xs text-muted-foreground">
            {read} {'تمت قراءتها من'} {total}
          </p>
        </div>
        <ul className="flex flex-col gap-2.5">
          {genreCounts.map((g) => (
            <li key={g.genre} className="flex items-center gap-3 text-sm">
              <span className="w-20 shrink-0 text-muted-foreground">{g.genre}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                <div className="h-full rounded-full bg-foreground/80" style={{ width: `${(g.count / maxGenre) * 100}%` }} />
              </div>
              <span className="w-5 text-end font-semibold">{g.count}</span>
            </li>
          ))}
        </ul>
      </div>

      <ReadingGoalSheet
        open={editingGoal !== null}
        goal={editingGoal ?? goal}
        onClose={() => setEditingYear(null)}
        onSave={handleSave}
      />
      <ReadingGoalSheet
        open={adding && yearOptions.length > 0}
        goal={{ year: yearOptions[0] ?? currentYear - 1, target: DEFAULT_GOAL, readBefore: 0 }}
        yearOptions={yearOptions}
        onClose={() => setAdding(false)}
        onSave={handleSave}
      />
    </section>
  )
}
