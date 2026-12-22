'use server'

import { desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { readingGoals } from '@/lib/db/schema'
import { MAX_GOAL, MIN_READ_YEAR, READ_BEFORE_TRACKING, READING_GOAL, type ReadingGoal } from '@/lib/books'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

function count(value: unknown, min: number) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > MAX_GOAL) throw new Error('Invalid number')
  return n
}

function goalYear(value: unknown) {
  const year = Number(value)
  if (!Number.isInteger(year) || year < MIN_READ_YEAR || year > new Date().getFullYear()) {
    throw new Error('Invalid year')
  }
  return year
}

export async function getReadingGoals(): Promise<ReadingGoal[]> {
  const userId = await getUserId()
  const currentYear = new Date().getFullYear()
  const rows = await db
    .select({ year: readingGoals.year, target: readingGoals.target, readBefore: readingGoals.readBefore })
    .from(readingGoals)
    .where(eq(readingGoals.userId, userId))
    .orderBy(desc(readingGoals.year))
  const goals = rows.filter((r) => r.year <= currentYear)
  if (!goals.some((g) => g.year === currentYear)) {
    goals.unshift({ year: currentYear, target: READING_GOAL, readBefore: READ_BEFORE_TRACKING })
  }
  return goals
}

export async function saveReadingGoal(input: { year: unknown; target: unknown; readBefore: unknown }): Promise<ReadingGoal> {
  const userId = await getUserId()
  const year = goalYear(input?.year)
  const target = count(input?.target, 1)
  const readBefore = count(input?.readBefore, 0)
  await db
    .insert(readingGoals)
    .values({ userId, year, target, readBefore })
    .onConflictDoUpdate({
      target: [readingGoals.userId, readingGoals.year],
      set: { target, readBefore, updatedAt: new Date() },
    })
  return { year, target, readBefore }
}
