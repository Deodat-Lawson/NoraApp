import "server-only";
import { db, schema } from "@/lib/db/client";
import { eq } from "drizzle-orm";

// Single-shot snapshot of all shared state. The client fetches this once
// at boot and again whenever an SSE change event arrives. Shape matches
// what lib/store.ts hooks expect (so client code doesn't have to reshape).

const STREAK_ID = "global";
const SYNC_ID = "global";

export type AppSnapshot = {
  notes: any[];
  reasons: any[];
  answers: Record<string, { you?: any; her?: any }>;
  journal: any[];
  memories: any[];
  wishes: any[];
  quizQuestions: any[];
  quizAttempts: any[];
  dateIdeas: any[];
  coupons: any[];
  scratches: any[];
  capsules: any[];
  checkins: Record<
    string,
    {
      you?: { at: number };
      her?: { at: number };
      sparkSeen?: { kind: string; body: string; at: number };
    }
  >;
  moods: Record<string, { you?: { id: string; at: number }; her?: { id: string; at: number } }>;
  settings: {
    you: { ambient: boolean; chime: boolean; milestoneShown: number; language: "en" | "zh" };
    her: { ambient: boolean; chime: boolean; milestoneShown: number; language: "en" | "zh" };
  };
  streak: { lastActiveDate: string | null; streak: number; totalDays: number };
  syncState: { lastSyncDate: string | null; syncStreak: number; totalSyncs: number };
};

export async function getSnapshot(): Promise<AppSnapshot> {
  const [
    notes,
    reasons,
    answerRows,
    journal,
    memories,
    wishes,
    quizQuestions,
    quizAttempts,
    dateIdeas,
    coupons,
    scratches,
    capsules,
    checkinRows,
    moodRows,
    settingsRows,
    streakRows,
    syncRows,
  ] = await Promise.all([
    db.select().from(schema.notes),
    db.select().from(schema.reasons),
    db.select().from(schema.answers),
    db.select().from(schema.journal),
    db.select().from(schema.memories),
    db.select().from(schema.wishes),
    db.select().from(schema.quizQuestions),
    db.select().from(schema.quizAttempts),
    db.select().from(schema.dateIdeas),
    db.select().from(schema.coupons),
    db.select().from(schema.scratches),
    db.select().from(schema.capsules),
    db.select().from(schema.checkins),
    db.select().from(schema.moods),
    db.select().from(schema.settings),
    db.select().from(schema.streak).where(eq(schema.streak.id, STREAK_ID)),
    db.select().from(schema.syncState).where(eq(schema.syncState.id, SYNC_ID)),
  ]);

  // Reshape per-row answer/checkin/mood tables into the {date: {you, her}} map
  // shape that the existing client code expects.
  const answers: AppSnapshot["answers"] = {};
  for (const a of answerRows) {
    const day = (answers[a.date] ??= {});
    (day as any)[a.author] = { author: a.author, body: a.body, at: a.at };
  }

  const checkins: AppSnapshot["checkins"] = {};
  for (const c of checkinRows) {
    const day = (checkins[c.date] ??= {});
    if (c.author === "spark") {
      day.sparkSeen = {
        kind: c.sparkKind ?? "",
        body: c.sparkBody ?? "",
        at: c.at,
      };
    } else if (c.author === "you" || c.author === "her") {
      (day as any)[c.author] = { at: c.at };
    }
  }

  const moods: AppSnapshot["moods"] = {};
  for (const m of moodRows) {
    const day = (moods[m.date] ??= {});
    if (m.author === "you" || m.author === "her") {
      (day as any)[m.author] = { id: m.moodId, at: m.at };
    }
  }

  // Settings: per-author singleton rows. Fill defaults if missing.
  const settings: AppSnapshot["settings"] = {
    you: { ambient: true, chime: false, milestoneShown: 0, language: "en" },
    her: { ambient: true, chime: false, milestoneShown: 0, language: "zh" },
  };
  for (const s of settingsRows) {
    if (s.author === "you" || s.author === "her") {
      settings[s.author] = {
        ambient: s.ambient,
        chime: s.chime,
        milestoneShown: s.milestoneShown,
        language: (s.language as "en" | "zh") ?? "en",
      };
    }
  }

  const streak = streakRows[0]
    ? {
        lastActiveDate: streakRows[0].lastActiveDate,
        streak: streakRows[0].streak,
        totalDays: streakRows[0].totalDays,
      }
    : { lastActiveDate: null, streak: 0, totalDays: 0 };

  const syncState = syncRows[0]
    ? {
        lastSyncDate: syncRows[0].lastSyncDate,
        syncStreak: syncRows[0].syncStreak,
        totalSyncs: syncRows[0].totalSyncs,
      }
    : { lastSyncDate: null, syncStreak: 0, totalSyncs: 0 };

  return {
    notes: notes.map((n) => ({
      id: n.id,
      author: n.author,
      body: n.body,
      kind: n.kind,
      createdAt: n.createdAt,
      unsealAt: n.unsealAt,
      title: n.title ?? undefined,
      place: n.place ?? undefined,
      photos: n.photos ?? undefined,
    })),
    reasons,
    answers,
    journal,
    memories: memories.map((m) => ({
      id: m.id,
      author: m.author,
      title: m.title,
      date: m.date,
      caption: m.caption,
      photoDataUrl: m.photoDataUrl ?? undefined,
      createdAt: m.createdAt,
      fromDream: m.fromDream,
    })),
    wishes: wishes.map((w) => ({
      id: w.id,
      author: w.author,
      kind: w.kind,
      title: w.title,
      when: w.whenStr ?? undefined,
      note: w.note ?? undefined,
      completed: w.completed,
      completedAt: w.completedAt ?? undefined,
      createdAt: w.createdAt,
    })),
    quizQuestions,
    quizAttempts,
    dateIdeas: dateIdeas.map((d) => ({
      id: d.id,
      author: d.author,
      body: d.body,
      lastLandedAt: d.lastLandedAt ?? undefined,
    })),
    coupons: coupons.map((c) => ({
      id: c.id,
      from: c.fromAuthor,
      title: c.title,
      description: c.description ?? undefined,
      expiresOn: c.expiresOn ?? undefined,
      redeemed: c.redeemed,
      redeemedAt: c.redeemedAt ?? undefined,
      createdAt: c.createdAt,
    })),
    scratches,
    capsules: capsules.map((c) => ({
      id: c.id,
      title: c.title,
      authors: c.authors,
      contributions: c.contributions,
      unlockAt: c.unlockAt,
      sealedAt: c.sealedAt,
      openedAt: c.openedAt,
      createdAt: c.createdAt,
    })),
    checkins,
    moods,
    settings,
    streak,
    syncState,
  };
}
