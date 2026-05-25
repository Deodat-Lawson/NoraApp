"use client";

// A tiny client-side store backed by localStorage. Single source of truth for
// everything tied to the two of you: notes, daily answers, journal, streak.
//
// This is the obvious place to swap in Supabase later — every read/write
// already flows through these helpers. For now both people on a shared device
// see the same data; when Timothy adds a backend the API shape stays.

import { useEffect, useState } from "react";
import { config } from "./config";

export type Author = "you" | "her";

export type Note = {
  id: string;
  author: Author;
  body: string;
  kind: "note" | "letter";
  createdAt: number; // ms epoch
  unsealAt: number | null; // ms epoch, null = unsealed immediately
};

export type Reason = {
  id: string;
  author: Author;
  body: string;
  createdAt: number;
};

export type Answer = {
  author: Author;
  body: string;
  at: number;
};

export type DailyAnswers = {
  // ISO date (YYYY-MM-DD) keyed
  [date: string]: {
    you?: Answer;
    her?: Answer;
  };
};

export type JournalEntry = {
  id: string;
  author: Author;
  body: string;
  createdAt: number;
};

export type Memory = {
  id: string;
  author: Author;
  title: string;
  // YYYY-MM-DD — the date the memory happened (not the date it was added).
  date: string;
  caption: string;
  // base64 data URL after client-side resize. Optional — captionless memories
  // and photoless memories are both fine.
  photoDataUrl?: string;
  createdAt: number;
  // Set to true if this memory was minted by completing a dream from Someday.
  // Used only for the star colour in the constellation view.
  fromDream?: boolean;
};

export type WishKind = "reunion" | "dream" | "wish";

export type Wish = {
  id: string;
  author: Author;
  kind: WishKind;
  title: string;
  // Reunions sometimes have a specific date; dreams and tiny wishes usually don't.
  when?: string;
  note?: string;
  completed: boolean;
  completedAt?: number;
  createdAt: number;
};

// ── Playground — Quiz ──────────────────────────────────────────────────────

export type QuizQuestion = {
  id: string;
  // The person the question is about. Their partner is the one who takes it.
  about: Author;
  prompt: string;
  options: string[];
  correctIndex: number;
  createdAt: number;
};

export type QuizAttempt = {
  id: string;
  // Snapshot of question ids in the order they were taken, with what the taker picked.
  // We embed the prompt + options so old attempts still read cleanly if the
  // questions are later edited.
  about: Author;
  taker: Author;
  items: {
    questionId: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    pickedIndex: number;
  }[];
  score: number; // 0..items.length
  takenAt: number;
};

// ── Playground — Date Jar ──────────────────────────────────────────────────

export type DateIdea = {
  id: string;
  // "seed" for built-in ideas (so we can tell user-added apart).
  author: Author | "seed";
  body: string;
  // The last time we landed on this in the wheel, if ever — useful for
  // avoiding repeats.
  lastLandedAt?: number;
};

// ── Playground — Coupons ───────────────────────────────────────────────────

export type Coupon = {
  id: string;
  from: Author;
  title: string;
  description?: string;
  expiresOn?: string; // YYYY-MM-DD
  redeemed: boolean;
  redeemedAt?: number;
  createdAt: number;
};

// ── Time Capsules ──────────────────────────────────────────────────────────

export type CapsuleContribution = {
  author: Author;
  body: string;
  at: number;
};

export type Capsule = {
  id: string;
  title: string;
  // Solo capsules have one author. Duets have both — both must contribute
  // before the capsule can be sealed.
  authors: Author[];
  contributions: CapsuleContribution[];
  // ms epoch — the capsule cannot be opened before this moment.
  unlockAt: number;
  // null until the capsule is sealed. Once sealed, contributions are locked.
  sealedAt: number | null;
  // null until opened for the first time. Used to gate the open animation.
  openedAt: number | null;
  createdAt: number;
};

// ── Settings (sound, etc.) ─────────────────────────────────────────────────

export type Settings = {
  ambient: boolean;
  chime: boolean;
  // Highest milestone we've already celebrated, so toasts don't replay.
  milestoneShown: number;
  // UI language. Defaults to English; Nora can switch the site to 中文.
  language: "en" | "zh";
};

// Settings are per-author so Timothy can't change Nora's preferences (and
// vice versa). On a shared device, switching identity switches the language,
// sound prefs, etc. — the way Nora would expect her own account to behave.
export type SettingsByAuthor = {
  you: Settings;
  her: Settings;
};

// ── Mood ──────────────────────────────────────────────────────────────────
// Each person picks their own mood each day. Stored per-author so neither can
// edit the other's. Reads on the dashboard show *both* moods (so you can see
// how she's doing), but only the owner can change theirs.

export type MoodEntry = { id: string; at: number };

export type Moods = {
  // ISO date (YYYY-MM-DD) keyed
  [date: string]: {
    you?: MoodEntry;
    her?: MoodEntry;
  };
};

// ── Playground — Scratch Cards ─────────────────────────────────────────────
// We store *which* compliments have been scratched and by whom so the same
// surprise doesn't come up twice in a row.

export type ScratchRecord = {
  id: string;
  taker: Author;
  body: string;
  at: number;
};

export type StreakState = {
  // The last date (YYYY-MM-DD) on which either of you did something.
  lastActiveDate: string | null;
  // Running streak length in days.
  streak: number;
  // Total days the star has been tended.
  totalDays: number;
};

// ── Daily check-ins ────────────────────────────────────────────────────────
// Each day, both partners can tap "I'm under the sky today". When both tap,
// the day "syncs" and a sync streak advances. The surprise of the day is also
// gated on the check-in — opening it counts as your check-in.

export type Checkin = { at: number };

export type DailyCheckins = {
  // ISO date YYYY-MM-DD
  [date: string]: {
    you?: Checkin;
    her?: Checkin;
    // The kind of spark revealed that day, frozen at first open so we keep an
    // accurate archive even if the bank later changes.
    sparkSeen?: { kind: string; body: string; at: number };
  };
};

export type SyncState = {
  // Last day (YYYY-MM-DD) where BOTH checked in.
  lastSyncDate: string | null;
  // Consecutive days both showed up.
  syncStreak: number;
  // Total sync days, ever.
  totalSyncs: number;
};

// ── Helpers ────────────────────────────────────────────────────────────────

const KEYS = {
  author: "uos:author",
  notes: "uos:notes",
  reasons: "uos:reasons",
  answers: "uos:answers",
  journal: "uos:journal",
  streak: "uos:streak",
  memories: "uos:memories",
  wishes: "uos:wishes",
  quizQuestions: "uos:quiz-questions",
  quizAttempts: "uos:quiz-attempts",
  dateIdeas: "uos:date-ideas",
  coupons: "uos:coupons",
  scratches: "uos:scratches",
  capsules: "uos:capsules",
  settings: "uos:settings",
  checkins: "uos:checkins",
  sync: "uos:sync",
  moods: "uos:moods",
} as const;

export function todayISO(now: Date = new Date()): string {
  // Use local date for "today" — relationships live in their own time, not UTC.
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function authorName(a: Author): string {
  return a === "you" ? config.you.name : config.her.name;
}

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
  // Notify same-tab listeners (storage event only fires for cross-tab).
  window.dispatchEvent(new CustomEvent("uos:change", { detail: key }));
}

// Subscribe to store changes (same-tab + cross-tab).
//
// Initial render returns `fallback` so the client's first paint matches SSR
// (where localStorage is unavailable) — otherwise Next.js fails hydration.
// The real value is loaded in useEffect post-mount.
function useStoreKey<T>(
  key: string,
  fallback: T,
  customParse?: () => T
): T {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    const read = () => (customParse ? customParse() : readJSON(key, fallback));
    setValue(read());
    const onChange = (e: Event) => {
      // Either uos:change (custom) or storage (cross-tab) might fire.
      const detail = (e as CustomEvent<string>).detail;
      if (!detail || detail === key) setValue(read());
    };
    window.addEventListener("uos:change", onChange);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) setValue(read());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("uos:change", onChange);
      window.removeEventListener("storage", onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return value;
}

// ── Author (who's using this device right now) ─────────────────────────────

export function useAuthor(): [Author, (a: Author) => void] {
  const [author, setAuthor] = useState<Author>("you");
  useEffect(() => {
    const stored = window.localStorage.getItem(KEYS.author) as Author | null;
    if (stored === "you" || stored === "her") setAuthor(stored);
  }, []);
  const set = (a: Author) => {
    setAuthor(a);
    window.localStorage.setItem(KEYS.author, a);
    window.dispatchEvent(new CustomEvent("uos:change", { detail: KEYS.author }));
  };
  return [author, set];
}

// ── Notes / Whispers ───────────────────────────────────────────────────────

export function useNotes() {
  const notes = useStoreKey<Note[]>(KEYS.notes, []);
  return notes.sort((a, b) => b.createdAt - a.createdAt);
}

export function addNote(n: Omit<Note, "id" | "createdAt">): Note {
  const note: Note = {
    ...n,
    id: cryptoRandomId(),
    createdAt: Date.now(),
  };
  const all = readJSON<Note[]>(KEYS.notes, []);
  writeJSON(KEYS.notes, [note, ...all]);
  bumpStreak();
  return note;
}

export function deleteNote(id: string) {
  const all = readJSON<Note[]>(KEYS.notes, []);
  writeJSON(KEYS.notes, all.filter((n) => n.id !== id));
}

export function isSealed(n: Note, now: Date = new Date()): boolean {
  return n.unsealAt != null && n.unsealAt > now.getTime();
}

// ── Reasons I Love You ─────────────────────────────────────────────────────

export function useReasons() {
  const reasons = useStoreKey<Reason[]>(KEYS.reasons, []);
  return reasons.sort((a, b) => b.createdAt - a.createdAt);
}

export function addReason(r: Omit<Reason, "id" | "createdAt">): Reason {
  const reason: Reason = {
    ...r,
    id: cryptoRandomId(),
    createdAt: Date.now(),
  };
  const all = readJSON<Reason[]>(KEYS.reasons, []);
  writeJSON(KEYS.reasons, [reason, ...all]);
  bumpStreak();
  return reason;
}

// Pick a deterministic "today's reason" so it's the same every render today.
export function reasonOfTheDay(reasons: Reason[], now: Date = new Date()): Reason | null {
  if (reasons.length === 0) return null;
  // Seed from local date.
  const key = todayISO(now);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  const idx = Math.abs(h) % reasons.length;
  return reasons[idx];
}

// ── Daily answers ──────────────────────────────────────────────────────────

export function useDailyAnswers() {
  return useStoreKey<DailyAnswers>(KEYS.answers, {});
}

export function setDailyAnswer(
  date: string,
  author: Author,
  body: string
) {
  const all = readJSON<DailyAnswers>(KEYS.answers, {});
  const day = all[date] ?? {};
  day[author] = { author, body, at: Date.now() };
  all[date] = day;
  writeJSON(KEYS.answers, all);
  bumpStreak();
}

// ── Journal ────────────────────────────────────────────────────────────────

export function useJournal() {
  const entries = useStoreKey<JournalEntry[]>(KEYS.journal, []);
  return entries.sort((a, b) => b.createdAt - a.createdAt);
}

export function addJournalEntry(e: Omit<JournalEntry, "id" | "createdAt">) {
  const entry: JournalEntry = {
    ...e,
    id: cryptoRandomId(),
    createdAt: Date.now(),
  };
  const all = readJSON<JournalEntry[]>(KEYS.journal, []);
  writeJSON(KEYS.journal, [entry, ...all]);
  bumpStreak();
}

// ── The Growing Star — streak state ────────────────────────────────────────

export function useStreak() {
  return useStoreKey<StreakState>(KEYS.streak, {
    lastActiveDate: null,
    streak: 0,
    totalDays: 0,
  });
}

// Called on every meaningful action. Bumps the streak if it's a new day,
// resets if a day was missed.
export function bumpStreak(now: Date = new Date()) {
  const today = todayISO(now);
  const s = readJSON<StreakState>(KEYS.streak, {
    lastActiveDate: null,
    streak: 0,
    totalDays: 0,
  });
  if (s.lastActiveDate === today) return; // already counted today
  // Was yesterday active?
  const yesterday = todayISO(new Date(now.getTime() - 86_400_000));
  const next: StreakState = {
    lastActiveDate: today,
    streak: s.lastActiveDate === yesterday ? s.streak + 1 : 1,
    totalDays: s.totalDays + 1,
  };
  writeJSON(KEYS.streak, next);
}

// ── Daily check-ins / sync streak ──────────────────────────────────────────

const EMPTY_SYNC: SyncState = {
  lastSyncDate: null,
  syncStreak: 0,
  totalSyncs: 0,
};

export function useCheckins(): DailyCheckins {
  return useStoreKey<DailyCheckins>(KEYS.checkins, {});
}

export function useSyncState(): SyncState {
  return useStoreKey<SyncState>(KEYS.sync, EMPTY_SYNC);
}

// Stamp today's check-in for one author, advance the sync streak if both are
// now in. Also bumps the individual streak so the existing Growing Star reacts.
export function markCheckin(author: Author, now: Date = new Date()) {
  const today = todayISO(now);
  const all = readJSON<DailyCheckins>(KEYS.checkins, {});
  const day = all[today] ?? {};
  // No-op if already checked in today — keeps the celebration from re-firing.
  if (day[author]) return;
  day[author] = { at: now.getTime() };
  all[today] = day;
  writeJSON(KEYS.checkins, all);
  bumpStreak(now);

  // If both partners are now in for today, advance the sync streak. The sync
  // streak only counts CONSECUTIVE both-in days; one missed sync resets it.
  if (day.you && day.her) {
    const s = readJSON<SyncState>(KEYS.sync, EMPTY_SYNC);
    if (s.lastSyncDate === today) return; // already counted
    const yesterday = todayISO(new Date(now.getTime() - 86_400_000));
    const next: SyncState = {
      lastSyncDate: today,
      syncStreak: s.lastSyncDate === yesterday ? s.syncStreak + 1 : 1,
      totalSyncs: s.totalSyncs + 1,
    };
    writeJSON(KEYS.sync, next);
  }
}

// Freeze the surprise content seen for today so the archive stays stable even
// if the bank rotates.
export function recordSparkSeen(
  date: string,
  spark: { kind: string; body: string },
  now: Date = new Date()
) {
  const all = readJSON<DailyCheckins>(KEYS.checkins, {});
  const day = all[date] ?? {};
  if (day.sparkSeen) return;
  day.sparkSeen = { ...spark, at: now.getTime() };
  all[date] = day;
  writeJSON(KEYS.checkins, all);
}

// ── Memories ───────────────────────────────────────────────────────────────

export function useMemories(): Memory[] {
  const memories = useStoreKey<Memory[]>(KEYS.memories, []);
  // Newest "date" first — these are sorted by when the moment happened, not
  // when it was added. Two memories on the same day fall back to createdAt.
  return [...memories].sort((a, b) => {
    if (a.date === b.date) return b.createdAt - a.createdAt;
    return a.date < b.date ? 1 : -1;
  });
}

export function addMemory(m: Omit<Memory, "id" | "createdAt">): Memory {
  const memory: Memory = {
    ...m,
    id: cryptoRandomId(),
    createdAt: Date.now(),
  };
  const all = readJSON<Memory[]>(KEYS.memories, []);
  writeJSON(KEYS.memories, [memory, ...all]);
  bumpStreak();
  return memory;
}

export function updateMemory(id: string, patch: Partial<Memory>) {
  const all = readJSON<Memory[]>(KEYS.memories, []);
  writeJSON(
    KEYS.memories,
    all.map((m) => (m.id === id ? { ...m, ...patch } : m))
  );
}

export function deleteMemory(id: string) {
  const all = readJSON<Memory[]>(KEYS.memories, []);
  writeJSON(KEYS.memories, all.filter((m) => m.id !== id));
}

// "On this day" — memories from a previous year that share month + day.
export function memoriesOnThisDay(memories: Memory[], now: Date = new Date()): Memory[] {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const todayKey = `-${mm}-${dd}`;
  return memories.filter((m) => m.date.endsWith(todayKey) && m.date !== todayISO(now));
}

// ── Someday — bucket list ──────────────────────────────────────────────────

export function useWishes(): Wish[] {
  return useStoreKey<Wish[]>(KEYS.wishes, []);
}

export function addWish(w: Omit<Wish, "id" | "createdAt" | "completed">): Wish {
  const wish: Wish = {
    ...w,
    id: cryptoRandomId(),
    completed: false,
    createdAt: Date.now(),
  };
  const all = readJSON<Wish[]>(KEYS.wishes, []);
  writeJSON(KEYS.wishes, [wish, ...all]);
  bumpStreak();
  return wish;
}

export function completeWish(id: string) {
  const all = readJSON<Wish[]>(KEYS.wishes, []);
  const wish = all.find((w) => w.id === id);
  if (!wish || wish.completed) return;
  writeJSON(
    KEYS.wishes,
    all.map((w) =>
      w.id === id ? { ...w, completed: true, completedAt: Date.now() } : w
    )
  );
  // The brief: completing a dream flows it into Our Constellation as a star.
  // Reunions and tiny wishes also become stars — every completion is worth one.
  addMemory({
    author: wish.author,
    title: wish.title,
    date: todayISO(),
    caption:
      wish.kind === "reunion"
        ? "we held each other again."
        : wish.kind === "dream"
        ? "a dream we made real."
        : "a tiny wish, finally checked.",
    fromDream: true,
  });
  bumpStreak();
}

export function uncompleteWish(id: string) {
  const all = readJSON<Wish[]>(KEYS.wishes, []);
  writeJSON(
    KEYS.wishes,
    all.map((w) =>
      w.id === id ? { ...w, completed: false, completedAt: undefined } : w
    )
  );
}

export function deleteWish(id: string) {
  const all = readJSON<Wish[]>(KEYS.wishes, []);
  writeJSON(KEYS.wishes, all.filter((w) => w.id !== id));
}

// ── Playground — Quiz ──────────────────────────────────────────────────────

export function useQuizQuestions(): QuizQuestion[] {
  const qs = useStoreKey<QuizQuestion[]>(KEYS.quizQuestions, []);
  return [...qs].sort((a, b) => a.createdAt - b.createdAt);
}

export function addQuizQuestion(q: Omit<QuizQuestion, "id" | "createdAt">): QuizQuestion {
  const question: QuizQuestion = {
    ...q,
    id: cryptoRandomId(),
    createdAt: Date.now(),
  };
  const all = readJSON<QuizQuestion[]>(KEYS.quizQuestions, []);
  writeJSON(KEYS.quizQuestions, [...all, question]);
  bumpStreak();
  return question;
}

export function deleteQuizQuestion(id: string) {
  const all = readJSON<QuizQuestion[]>(KEYS.quizQuestions, []);
  writeJSON(KEYS.quizQuestions, all.filter((q) => q.id !== id));
}

export function useQuizAttempts(): QuizAttempt[] {
  const as = useStoreKey<QuizAttempt[]>(KEYS.quizAttempts, []);
  return [...as].sort((a, b) => b.takenAt - a.takenAt);
}

export function addQuizAttempt(a: Omit<QuizAttempt, "id" | "takenAt">): QuizAttempt {
  const attempt: QuizAttempt = {
    ...a,
    id: cryptoRandomId(),
    takenAt: Date.now(),
  };
  const all = readJSON<QuizAttempt[]>(KEYS.quizAttempts, []);
  writeJSON(KEYS.quizAttempts, [attempt, ...all]);
  bumpStreak();
  return attempt;
}

// ── Playground — Date Jar ──────────────────────────────────────────────────

export function useDateIdeas(seed: string[] = []): DateIdea[] {
  return useStoreKey<DateIdea[]>(KEYS.dateIdeas, [], () => {
    const stored = readJSON<DateIdea[]>(KEYS.dateIdeas, []);
    // On first read, seed any built-in ideas that aren't already present.
    if (stored.length === 0 && seed.length > 0) {
      const seeded: DateIdea[] = seed.map((body, i) => ({
        id: `seed-${i}`,
        author: "seed",
        body,
      }));
      writeJSON(KEYS.dateIdeas, seeded);
      return seeded;
    }
    return stored;
  });
}

export function addDateIdea(body: string, author: Author): DateIdea {
  const idea: DateIdea = { id: cryptoRandomId(), author, body };
  const all = readJSON<DateIdea[]>(KEYS.dateIdeas, []);
  writeJSON(KEYS.dateIdeas, [...all, idea]);
  bumpStreak();
  return idea;
}

export function deleteDateIdea(id: string) {
  const all = readJSON<DateIdea[]>(KEYS.dateIdeas, []);
  writeJSON(KEYS.dateIdeas, all.filter((i) => i.id !== id));
}

export function recordDateLanding(id: string) {
  const all = readJSON<DateIdea[]>(KEYS.dateIdeas, []);
  writeJSON(
    KEYS.dateIdeas,
    all.map((i) => (i.id === id ? { ...i, lastLandedAt: Date.now() } : i))
  );
}

// ── Playground — Coupons ───────────────────────────────────────────────────

export function useCoupons(): Coupon[] {
  const items = useStoreKey<Coupon[]>(KEYS.coupons, []);
  return [...items].sort((a, b) => {
    if (a.redeemed !== b.redeemed) return a.redeemed ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
}

export function addCoupon(c: Omit<Coupon, "id" | "createdAt" | "redeemed">): Coupon {
  const coupon: Coupon = {
    ...c,
    id: cryptoRandomId(),
    redeemed: false,
    createdAt: Date.now(),
  };
  const all = readJSON<Coupon[]>(KEYS.coupons, []);
  writeJSON(KEYS.coupons, [coupon, ...all]);
  bumpStreak();
  return coupon;
}

export function redeemCoupon(id: string) {
  const all = readJSON<Coupon[]>(KEYS.coupons, []);
  writeJSON(
    KEYS.coupons,
    all.map((c) => (c.id === id ? { ...c, redeemed: true, redeemedAt: Date.now() } : c))
  );
  bumpStreak();
}

export function unredeemCoupon(id: string) {
  const all = readJSON<Coupon[]>(KEYS.coupons, []);
  writeJSON(
    KEYS.coupons,
    all.map((c) =>
      c.id === id ? { ...c, redeemed: false, redeemedAt: undefined } : c
    )
  );
}

export function deleteCoupon(id: string) {
  const all = readJSON<Coupon[]>(KEYS.coupons, []);
  writeJSON(KEYS.coupons, all.filter((c) => c.id !== id));
}

// ── Playground — Scratch records ───────────────────────────────────────────

export function useScratches(): ScratchRecord[] {
  const items = useStoreKey<ScratchRecord[]>(KEYS.scratches, []);
  return [...items].sort((a, b) => b.at - a.at);
}

export function recordScratch(taker: Author, body: string): ScratchRecord {
  const rec: ScratchRecord = {
    id: cryptoRandomId(),
    taker,
    body,
    at: Date.now(),
  };
  const all = readJSON<ScratchRecord[]>(KEYS.scratches, []);
  writeJSON(KEYS.scratches, [rec, ...all].slice(0, 200));
  bumpStreak();
  return rec;
}

// ── Time Capsules ──────────────────────────────────────────────────────────

export function useCapsules(): Capsule[] {
  const items = useStoreKey<Capsule[]>(KEYS.capsules, []);
  return [...items].sort((a, b) => a.unlockAt - b.unlockAt);
}

export function addCapsule(c: {
  title: string;
  authors: Author[];
  unlockAt: number;
  initialContribution: CapsuleContribution;
}): Capsule {
  const capsule: Capsule = {
    id: cryptoRandomId(),
    title: c.title,
    authors: c.authors,
    contributions: [c.initialContribution],
    unlockAt: c.unlockAt,
    sealedAt: null,
    openedAt: null,
    createdAt: Date.now(),
  };
  const all = readJSON<Capsule[]>(KEYS.capsules, []);
  writeJSON(KEYS.capsules, [capsule, ...all]);
  bumpStreak();
  return capsule;
}

export function addContribution(id: string, contribution: CapsuleContribution) {
  const all = readJSON<Capsule[]>(KEYS.capsules, []);
  writeJSON(
    KEYS.capsules,
    all.map((c) => {
      if (c.id !== id || c.sealedAt) return c;
      // Replace any existing contribution from this author rather than duplicating.
      const without = c.contributions.filter((x) => x.author !== contribution.author);
      return { ...c, contributions: [...without, contribution] };
    })
  );
  bumpStreak();
}

export function sealCapsule(id: string) {
  const all = readJSON<Capsule[]>(KEYS.capsules, []);
  writeJSON(
    KEYS.capsules,
    all.map((c) => (c.id === id && !c.sealedAt ? { ...c, sealedAt: Date.now() } : c))
  );
}

export function openCapsule(id: string) {
  const all = readJSON<Capsule[]>(KEYS.capsules, []);
  writeJSON(
    KEYS.capsules,
    all.map((c) =>
      c.id === id && c.sealedAt && c.unlockAt <= Date.now() && !c.openedAt
        ? { ...c, openedAt: Date.now() }
        : c
    )
  );
}

export function deleteCapsule(id: string) {
  const all = readJSON<Capsule[]>(KEYS.capsules, []);
  writeJSON(KEYS.capsules, all.filter((c) => c.id !== id));
}

export function capsuleStatus(c: Capsule, now: Date = new Date()): "drafting" | "sealed" | "unlockable" | "opened" {
  if (c.openedAt) return "opened";
  if (!c.sealedAt) return "drafting";
  if (c.unlockAt <= now.getTime()) return "unlockable";
  return "sealed";
}

// True iff this capsule has all required contributions and is ready to seal.
export function isCapsuleComplete(c: Capsule): boolean {
  return c.authors.every((a) =>
    c.contributions.some((x) => x.author === a && x.body.trim().length > 0)
  );
}

// ── Settings ───────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: Settings = {
  ambient: false,
  chime: false,
  milestoneShown: 0,
  language: "en",
};

// Sensible per-author defaults — Nora's defaults to 中文 since she's in Beijing.
const DEFAULT_SETTINGS_BY_AUTHOR: SettingsByAuthor = {
  you: { ...DEFAULT_SETTINGS, language: "en" },
  her: { ...DEFAULT_SETTINGS, language: "zh" },
};

// Read both authors' settings from storage, migrating from the old flat
// shape if needed.  Returns a fully-populated object.
function readSettingsByAuthor(): SettingsByAuthor {
  if (typeof window === "undefined") return DEFAULT_SETTINGS_BY_AUTHOR;
  const raw = window.localStorage.getItem(KEYS.settings);
  if (!raw) return DEFAULT_SETTINGS_BY_AUTHOR;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      // Migrate the flat shape — what we used before splitting per-author.
      if (!("you" in obj) && !("her" in obj)) {
        const flat = obj as Partial<Settings>;
        const migrated: SettingsByAuthor = {
          you: { ...DEFAULT_SETTINGS_BY_AUTHOR.you, ...flat },
          her: { ...DEFAULT_SETTINGS_BY_AUTHOR.her, ...flat, language: "zh" },
        };
        window.localStorage.setItem(KEYS.settings, JSON.stringify(migrated));
        return migrated;
      }
      return {
        you: { ...DEFAULT_SETTINGS_BY_AUTHOR.you, ...((obj.you as Partial<Settings>) ?? {}) },
        her: { ...DEFAULT_SETTINGS_BY_AUTHOR.her, ...((obj.her as Partial<Settings>) ?? {}) },
      };
    }
  } catch {}
  return DEFAULT_SETTINGS_BY_AUTHOR;
}

// All settings (both people). Useful for the SettingsPanel if it ever shows
// "Nora's settings" too. Most code wants useSettings().
export function useAllSettings(): SettingsByAuthor {
  return useStoreKey<SettingsByAuthor>(
    KEYS.settings,
    DEFAULT_SETTINGS_BY_AUTHOR,
    readSettingsByAuthor
  );
}

// Settings for the *currently active* identity. Switching identity switches
// language, sound preferences, etc. so each person controls their own
// experience on a shared device.
export function useSettings(): Settings {
  const [author] = useAuthor();
  const all = useAllSettings();
  return all[author];
}

// Update the currently active identity's settings — the active author owns
// the patch. Cannot be used to change the other person's settings.
export function updateSettings(patch: Partial<Settings>) {
  if (typeof window === "undefined") return;
  const author = (window.localStorage.getItem(KEYS.author) as Author | null) ?? "you";
  const current = readSettingsByAuthor();
  const next: SettingsByAuthor = {
    ...current,
    [author]: { ...current[author], ...patch },
  };
  writeJSON(KEYS.settings, next);
}

// ── Mood (per-author, only owner can change) ───────────────────────────────

export const MOODS = [
  { id: "sunny",   emoji: "☀",   en: "sunny",      zh: "晴朗" },
  { id: "warm",    emoji: "✦",   en: "warm",       zh: "暖暖的" },
  { id: "calm",    emoji: "☾",   en: "calm",       zh: "平静" },
  { id: "missing", emoji: "♡",   en: "missing you", zh: "想你" },
  { id: "tired",   emoji: "✧",   en: "tired",      zh: "累了" },
  { id: "cloudy",  emoji: "☁",   en: "cloudy",     zh: "阴沉" },
] as const;

export function useMoods(): Moods {
  return useStoreKey<Moods>(KEYS.moods, {});
}

// Helper: today's mood for a given author. Returns undefined if not set.
export function moodToday(moods: Moods, owner: Author, now: Date = new Date()): MoodEntry | undefined {
  return moods[todayISO(now)]?.[owner];
}

export function setMoodToday(owner: Author, id: string) {
  const all = readJSON<Moods>(KEYS.moods, {});
  const date = todayISO();
  const day = all[date] ?? {};
  day[owner] = { id, at: Date.now() };
  all[date] = day;
  writeJSON(KEYS.moods, all);
  bumpStreak();
}

export function clearMoodToday(owner: Author) {
  const all = readJSON<Moods>(KEYS.moods, {});
  const date = todayISO();
  const day = all[date];
  if (!day) return;
  delete day[owner];
  if (Object.keys(day).length === 0) delete all[date];
  else all[date] = day;
  writeJSON(KEYS.moods, all);
}

function cryptoRandomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
