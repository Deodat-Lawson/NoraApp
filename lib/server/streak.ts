import "server-only";
import { db, schema } from "@/lib/db/client";
import { eq } from "drizzle-orm";

// Server-side streak math. Replaces the client-side bumpStreak() that was
// scattered across 16 callsites and racy across tabs. Every mutation route
// calls bumpStreak() (and markCheckin where appropriate) inside the same
// request that wrote the entity, so the streak can never diverge from the
// activity log.

const STREAK_ID = "global";
const SYNC_ID = "global";

function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function bumpStreak(now: Date = new Date()) {
  const today = todayISO(now);
  const rows = await db
    .select()
    .from(schema.streak)
    .where(eq(schema.streak.id, STREAK_ID));
  const current = rows[0] ?? {
    id: STREAK_ID,
    lastActiveDate: null as string | null,
    streak: 0,
    totalDays: 0,
  };
  if (current.lastActiveDate === today) return;
  const yesterday = todayISO(new Date(now.getTime() - 86_400_000));
  const next = {
    id: STREAK_ID,
    lastActiveDate: today,
    streak: current.lastActiveDate === yesterday ? current.streak + 1 : 1,
    totalDays: current.totalDays + 1,
  };
  if (rows.length === 0) {
    await db.insert(schema.streak).values(next);
  } else {
    await db
      .update(schema.streak)
      .set({
        lastActiveDate: next.lastActiveDate,
        streak: next.streak,
        totalDays: next.totalDays,
      })
      .where(eq(schema.streak.id, STREAK_ID));
  }
}

// Advance the sync streak if (and only if) BOTH partners have checked in
// for `date`. Runs after a new check-in row is inserted.
export async function maybeAdvanceSyncStreak(date: string) {
  const checkinsForDay = await db
    .select()
    .from(schema.checkins)
    .where(eq(schema.checkins.date, date));
  const youIn = checkinsForDay.some((c) => c.author === "you");
  const herIn = checkinsForDay.some((c) => c.author === "her");
  if (!youIn || !herIn) return;

  const rows = await db
    .select()
    .from(schema.syncState)
    .where(eq(schema.syncState.id, SYNC_ID));
  const current = rows[0] ?? {
    id: SYNC_ID,
    lastSyncDate: null as string | null,
    syncStreak: 0,
    totalSyncs: 0,
  };
  if (current.lastSyncDate === date) return;
  // Was the day before this one also a sync day?
  const prev = new Date(date + "T12:00:00");
  prev.setDate(prev.getDate() - 1);
  const prevISO = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}-${String(prev.getDate()).padStart(2, "0")}`;
  const next = {
    id: SYNC_ID,
    lastSyncDate: date,
    syncStreak: current.lastSyncDate === prevISO ? current.syncStreak + 1 : 1,
    totalSyncs: current.totalSyncs + 1,
  };
  if (rows.length === 0) {
    await db.insert(schema.syncState).values(next);
  } else {
    await db
      .update(schema.syncState)
      .set({
        lastSyncDate: next.lastSyncDate,
        syncStreak: next.syncStreak,
        totalSyncs: next.totalSyncs,
      })
      .where(eq(schema.syncState.id, SYNC_ID));
  }
}

export { todayISO };
