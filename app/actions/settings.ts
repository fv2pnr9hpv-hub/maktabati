'use server'

import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { userSettings } from '@/lib/db/schema'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

export async function getLastBackupAt(): Promise<string | null> {
  const userId = await getUserId()
  const [row] = await db
    .select({ lastBackupAt: userSettings.lastBackupAt })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
  return row?.lastBackupAt ? row.lastBackupAt.toISOString() : null
}

export async function markBackupDone(): Promise<string> {
  const userId = await getUserId()
  const now = new Date()
  await db
    .insert(userSettings)
    .values({ userId, lastBackupAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: userSettings.userId, set: { lastBackupAt: now, updatedAt: now } })
  return now.toISOString()
}
