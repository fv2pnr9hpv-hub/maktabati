import { eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { userSettings } from '@/lib/db/schema'
import { AI_SCAN_LIMIT } from '@/lib/scan-limit'

// The library owner's account keeps unlimited scans.
const UNLIMITED_USER_IDS = new Set(['9dD799KKFQITOWOPASI4PcWCaY6ugU8B'])

// The daily allowance resets at midnight UAE time.
const today = sql`(now() at time zone 'Asia/Dubai')::date`

export type ScanAllowance = { unlimited: true } | { unlimited: false; remaining: number }

export function hasUnlimitedScans(userId: string) {
  return UNLIMITED_USER_IDS.has(userId)
}

/** AI cover scanning is reserved for the library owner. */
export function canUseAiScan(userId: string) {
  return hasUnlimitedScans(userId)
}

export async function getScanAllowance(userId: string): Promise<ScanAllowance> {
  if (hasUnlimitedScans(userId)) return { unlimited: true }
  const [row] = await db
    .select({
      used: sql<number>`case when ${userSettings.aiScansDay} = ${today} then ${userSettings.aiScansUsed} else 0 end`,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
  return { unlimited: false, remaining: Math.max(0, AI_SCAN_LIMIT - Number(row?.used ?? 0)) }
}

/** Atomically claims one of today's scans. Returns the allowance left afterwards, or null when today's limit is reached. */
export async function reserveScan(userId: string): Promise<ScanAllowance | null> {
  if (hasUnlimitedScans(userId)) return { unlimited: true }
  const now = new Date()
  const [row] = await db
    .insert(userSettings)
    .values({ userId, aiScansUsed: 1, aiScansDay: sql`${today}`, updatedAt: now })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: {
        aiScansUsed: sql`case when ${userSettings.aiScansDay} = ${today} then ${userSettings.aiScansUsed} + 1 else 1 end`,
        aiScansDay: sql`${today}`,
        updatedAt: now,
      },
      setWhere: sql`${userSettings.aiScansDay} is distinct from ${today} or ${userSettings.aiScansUsed} < ${AI_SCAN_LIMIT}`,
    })
    .returning({ used: userSettings.aiScansUsed })
  if (!row) return null
  return { unlimited: false, remaining: Math.max(0, AI_SCAN_LIMIT - row.used) }
}

/** Gives a scan back when the AI service itself failed, so technical errors don't use up the quota. */
export async function refundScan(userId: string) {
  if (hasUnlimitedScans(userId)) return
  await db
    .update(userSettings)
    .set({ aiScansUsed: sql`greatest(${userSettings.aiScansUsed} - 1, 0)` })
    .where(sql`${userSettings.userId} = ${userId} and ${userSettings.aiScansDay} = ${today}`)
}
