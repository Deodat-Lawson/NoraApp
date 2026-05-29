"use client";

// Client-side store. The DATABASE is the source of truth — every read is a
// projection of /api/state (cached + revalidated by SWR), every write is a
// POST/PATCH/DELETE against an /api/* route followed by a revalidation.
//
// Local mirrors:
//   - "uos:author" in localStorage — which partner is using this device.
//     Purely client-side; the server doesn't care about identity beyond
//     accepting it as the x-author header on writes.
//   - "uos:snapshot:v1" in localStorage — the most recent snapshot returned
//     by SWR, kept so the first paint after a reload isn't empty while the
//     fetcher is in flight. Never mutated except via SWR's onSuccess.
//
// Everything else (notes, memories, streak, settings, …) lives in Postgres.

import { useEffect, useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { config } from "./config";
import { apiDelete, apiPatch, apiPost } from "./api";

export type Author = "you" | "her";

export type LetterPhoto = {
  id: string;
  // base64 data URL for an attached photo (downscaled client-side).
  dataUrl?: string;
  // Optional caption shown beneath the polaroid.
  caption?: string;
  // Fallback placeholder kind if no dataUrl was attached.
  placeholder?: string;
};

export type Note = {
  id: string;
  author: Author;
  body: string;
  kind: "note" | "letter";
  createdAt: number;
  unsealAt: number | null;
  // Optional metadata for the redesigned Letters room.
  title?: string;
  place?: string;
  photos?: LetterPhoto[];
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
  [date: string]: { you?: Answer; her?: Answer };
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
  date: string;
  caption: string;
  photoDataUrl?: string;
  createdAt: number;
  fromDream?: boolean;
};

export type WishKind = "reunion" | "dream" | "wish";

export type Wish = {
  id: string;
  author: Author;
  kind: WishKind;
  title: string;
  when?: string;
  note?: string;
  completed: boolean;
  completedAt?: number;
  createdAt: number;
};

export type QuizQuestion = {
  id: string;
  about: Author;
  prompt: string;
  options: string[];
  correctIndex: number;
  createdAt: number;
};

export type QuizAttempt = {
  id: string;
  about: Author;
  taker: Author;
  items: {
    questionId: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    pickedIndex: number;
  }[];
  score: number;
  takenAt: number;
};

export type DateIdea = {
  id: string;
  author: Author | "seed";
  body: string;
  lastLandedAt?: number;
};

export type Coupon = {
  id: string;
  from: Author;
  title: string;
  description?: string;
  expiresOn?: string;
  redeemed: boolean;
  redeemedAt?: number;
  createdAt: number;
};

export type CapsuleContribution = {
  author: Author;
  body: string;
  at: number;
};

export type Capsule = {
  id: string;
  title: string;
  authors: Author[];
  contributions: CapsuleContribution[];
  unlockAt: number;
  sealedAt: number | null;
  openedAt: number | null;
  createdAt: number;
};

export type Settings = {
  ambient: boolean;
  chime: boolean;
  milestoneShown: number;
  language: "en" | "zh";
};

export type SettingsByAuthor = {
  you: Settings;
  her: Settings;
};

export type MoodEntry = { id: string; at: number };

export type Moods = {
  [date: string]: {
    you?: MoodEntry;
    her?: MoodEntry;
  };
};

export type ScratchRecord = {
  id: string;
  taker: Author;
  body: string;
  at: number;
};

export type StreakState = {
  lastActiveDate: string | null;
  streak: number;
  totalDays: number;
};

export type Checkin = { at: number };

export type DailyCheckins = {
  [date: string]: {
    you?: Checkin;
    her?: Checkin;
    sparkSeen?: { kind: string; body: string; at: number };
  };
};

export type SyncState = {
  lastSyncDate: string | null;
  syncStreak: number;
  totalSyncs: number;
};

// ── Snapshot ───────────────────────────────────────────────────────────────

type Snapshot = {
  notes: Note[];
  reasons: Reason[];
  answers: DailyAnswers;
  journal: JournalEntry[];
  memories: Memory[];
  wishes: Wish[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  dateIdeas: DateIdea[];
  coupons: Coupon[];
  scratches: ScratchRecord[];
  capsules: Capsule[];
  checkins: DailyCheckins;
  moods: Moods;
  settings: SettingsByAuthor;
  streak: StreakState;
  syncState: SyncState;
};

const EMPTY_SNAPSHOT: Snapshot = {
  notes: [],
  reasons: [],
  answers: {},
  journal: [],
  memories: [],
  wishes: [],
  quizQuestions: [],
  quizAttempts: [],
  dateIdeas: [],
  coupons: [],
  scratches: [],
  capsules: [],
  checkins: {},
  moods: {},
  settings: {
    you: { ambient: true, chime: false, milestoneShown: 0, language: "en" },
    her: { ambient: true, chime: false, milestoneShown: 0, language: "zh" },
  },
  streak: { lastActiveDate: null, streak: 0, totalDays: 0 },
  syncState: { lastSyncDate: null, syncStreak: 0, totalSyncs: 0 },
};

const SNAPSHOT_KEY = "/api/state";
const SNAPSHOT_CACHE_LS = "uos:snapshot:v1";

const fetcher = async (url: string): Promise<Snapshot> => {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`fetch ${url} failed: ${res.status}`);
  const data = (await res.json()) as Snapshot;
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SNAPSHOT_CACHE_LS, JSON.stringify(data));
    }
  } catch {}
  return data;
};

function readCachedSnapshot(): Snapshot | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_CACHE_LS);
    if (!raw) return undefined;
    return { ...EMPTY_SNAPSHOT, ...(JSON.parse(raw) as Snapshot) };
  } catch {
    return undefined;
  }
}

function useSnapshot(): Snapshot {
  const { data } = useSWR<Snapshot>(SNAPSHOT_KEY, fetcher, {
    fallbackData: readCachedSnapshot(),
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    dedupingInterval: 500,
  });
  return data ?? EMPTY_SNAPSHOT;
}

// Optimistically patch the cached snapshot, fire the request, then refetch.
// On failure SWR rolls back to the previous data.
async function withOptimistic(
  patch: (s: Snapshot) => Snapshot,
  request: () => Promise<unknown>
) {
  await globalMutate(
    SNAPSHOT_KEY,
    async (current: Snapshot | undefined) => {
      const base = current ?? EMPTY_SNAPSHOT;
      await request();
      const res = await fetch(SNAPSHOT_KEY, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const next = (await res.json()) as Snapshot;
        try {
          window.localStorage.setItem(SNAPSHOT_CACHE_LS, JSON.stringify(next));
        } catch {}
        return next;
      }
      return base;
    },
    {
      optimisticData: (current: Snapshot | undefined) =>
        patch(current ?? EMPTY_SNAPSHOT),
      rollbackOnError: true,
      revalidate: false,
    }
  );
}

export function revalidateSnapshot() {
  return globalMutate(SNAPSHOT_KEY);
}

// ── Helpers ────────────────────────────────────────────────────────────────

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function authorName(a: Author): string {
  return a === "you" ? config.you.name : config.her.name;
}

function tempId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ── Author (client-side only) ──────────────────────────────────────────────

const AUTHOR_KEY = "uos:author";

export function useAuthor(): [Author, (a: Author) => void] {
  const [author, setAuthor] = useState<Author>("her");
  useEffect(() => {
    const stored = window.localStorage.getItem(AUTHOR_KEY) as Author | null;
    if (stored === "you" || stored === "her") setAuthor(stored);
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail === AUTHOR_KEY) {
        const v = window.localStorage.getItem(AUTHOR_KEY) as Author | null;
        if (v === "you" || v === "her") setAuthor(v);
      }
    };
    window.addEventListener("uos:change", onChange);
    return () => window.removeEventListener("uos:change", onChange);
  }, []);
  const set = (a: Author) => {
    setAuthor(a);
    window.localStorage.setItem(AUTHOR_KEY, a);
    window.dispatchEvent(new CustomEvent("uos:change", { detail: AUTHOR_KEY }));
  };
  return [author, set];
}

// ── Notes ──────────────────────────────────────────────────────────────────

export function useNotes(): Note[] {
  const snap = useSnapshot();
  return [...snap.notes].sort((a, b) => b.createdAt - a.createdAt);
}

export async function addNote(n: Omit<Note, "id" | "createdAt">): Promise<Note> {
  const note: Note = { ...n, id: tempId(), createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, notes: [note, ...s.notes] }),
    () => apiPost("/api/notes", note)
  );
  return note;
}

export async function deleteNote(id: string) {
  await withOptimistic(
    (s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }),
    () => apiDelete(`/api/notes/${id}`)
  );
}

export function isSealed(n: Note, now: Date = new Date()): boolean {
  return n.unsealAt != null && n.unsealAt > now.getTime();
}

// ── Reasons ────────────────────────────────────────────────────────────────

export function useReasons(): Reason[] {
  const snap = useSnapshot();
  return [...snap.reasons].sort((a, b) => b.createdAt - a.createdAt);
}

export async function addReason(r: Omit<Reason, "id" | "createdAt">): Promise<Reason> {
  const reason: Reason = { ...r, id: tempId(), createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, reasons: [reason, ...s.reasons] }),
    () => apiPost("/api/reasons", reason)
  );
  return reason;
}

export function reasonOfTheDay(reasons: Reason[], now: Date = new Date()): Reason | null {
  if (reasons.length === 0) return null;
  const key = todayISO(now);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  const idx = Math.abs(h) % reasons.length;
  return reasons[idx];
}

// ── Daily answers ──────────────────────────────────────────────────────────

export function useDailyAnswers(): DailyAnswers {
  return useSnapshot().answers;
}

export async function setDailyAnswer(date: string, author: Author, body: string) {
  await withOptimistic(
    (s) => {
      const next = { ...s.answers };
      const day = { ...(next[date] ?? {}) };
      day[author] = { author, body, at: Date.now() };
      next[date] = day;
      return { ...s, answers: next };
    },
    () => apiPost("/api/answers", { date, author, body })
  );
}

// ── Journal ────────────────────────────────────────────────────────────────

export function useJournal(): JournalEntry[] {
  const snap = useSnapshot();
  return [...snap.journal].sort((a, b) => b.createdAt - a.createdAt);
}

export async function addJournalEntry(e: Omit<JournalEntry, "id" | "createdAt">) {
  const entry: JournalEntry = { ...e, id: tempId(), createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, journal: [entry, ...s.journal] }),
    () => apiPost("/api/journal", entry)
  );
}

// ── Streak ─────────────────────────────────────────────────────────────────

export function useStreak(): StreakState {
  return useSnapshot().streak;
}

// Kept for compatibility. The server bumps the streak automatically on every
// mutation, so this is a no-op for callers that still invoke it.
export function bumpStreak(_now?: Date) {
  // intentionally empty
}

// ── Check-ins & sync ───────────────────────────────────────────────────────

export function useCheckins(): DailyCheckins {
  return useSnapshot().checkins;
}

export function useSyncState(): SyncState {
  return useSnapshot().syncState;
}

export async function markCheckin(author: Author, _now?: Date) {
  const today = todayISO();
  await withOptimistic(
    (s) => {
      if (s.checkins[today]?.[author]) return s;
      const next = { ...s.checkins };
      next[today] = { ...(next[today] ?? {}), [author]: { at: Date.now() } };
      return { ...s, checkins: next };
    },
    () => apiPost("/api/checkins", { action: "checkin", author })
  );
}

export async function recordSparkSeen(
  date: string,
  spark: { kind: string; body: string }
) {
  await withOptimistic(
    (s) => {
      const next = { ...s.checkins };
      const day = { ...(next[date] ?? {}) };
      if (day.sparkSeen) return s;
      day.sparkSeen = { ...spark, at: Date.now() };
      next[date] = day;
      return { ...s, checkins: next };
    },
    () => apiPost("/api/checkins", { action: "spark", date, spark })
  );
}

// ── Memories ───────────────────────────────────────────────────────────────

export function useMemories(): Memory[] {
  const snap = useSnapshot();
  return [...snap.memories].sort((a, b) => {
    if (a.date === b.date) return b.createdAt - a.createdAt;
    return a.date < b.date ? 1 : -1;
  });
}

export async function addMemory(m: Omit<Memory, "id" | "createdAt">): Promise<Memory> {
  const memory: Memory = { ...m, id: tempId(), createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, memories: [memory, ...s.memories] }),
    () => apiPost("/api/memories", memory)
  );
  return memory;
}

export async function updateMemory(id: string, patch: Partial<Memory>) {
  await withOptimistic(
    (s) => ({
      ...s,
      memories: s.memories.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }),
    () => apiPatch(`/api/memories/${id}`, patch)
  );
}

export async function deleteMemory(id: string) {
  await withOptimistic(
    (s) => ({ ...s, memories: s.memories.filter((m) => m.id !== id) }),
    () => apiDelete(`/api/memories/${id}`)
  );
}

export function memoriesOnThisDay(memories: Memory[], now: Date = new Date()): Memory[] {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const todayKey = `-${mm}-${dd}`;
  return memories.filter((m) => m.date.endsWith(todayKey) && m.date !== todayISO(now));
}

// ── Wishes ─────────────────────────────────────────────────────────────────

export function useWishes(): Wish[] {
  return useSnapshot().wishes;
}

export async function addWish(w: Omit<Wish, "id" | "createdAt" | "completed">): Promise<Wish> {
  const wish: Wish = { ...w, id: tempId(), completed: false, createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, wishes: [wish, ...s.wishes] }),
    () => apiPost("/api/wishes", wish)
  );
  return wish;
}

export async function completeWish(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      wishes: s.wishes.map((w) =>
        w.id === id ? { ...w, completed: true, completedAt: Date.now() } : w
      ),
    }),
    () => apiPatch(`/api/wishes/${id}`, { action: "complete" })
  );
}

export async function uncompleteWish(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      wishes: s.wishes.map((w) =>
        w.id === id ? { ...w, completed: false, completedAt: undefined } : w
      ),
    }),
    () => apiPatch(`/api/wishes/${id}`, { action: "uncomplete" })
  );
}

export async function deleteWish(id: string) {
  await withOptimistic(
    (s) => ({ ...s, wishes: s.wishes.filter((w) => w.id !== id) }),
    () => apiDelete(`/api/wishes/${id}`)
  );
}

// ── Quiz ───────────────────────────────────────────────────────────────────

export function useQuizQuestions(): QuizQuestion[] {
  const snap = useSnapshot();
  return [...snap.quizQuestions].sort((a, b) => a.createdAt - b.createdAt);
}

export async function addQuizQuestion(q: Omit<QuizQuestion, "id" | "createdAt">): Promise<QuizQuestion> {
  const question: QuizQuestion = { ...q, id: tempId(), createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, quizQuestions: [...s.quizQuestions, question] }),
    () => apiPost("/api/quiz-questions", question)
  );
  return question;
}

export async function deleteQuizQuestion(id: string) {
  await withOptimistic(
    (s) => ({ ...s, quizQuestions: s.quizQuestions.filter((q) => q.id !== id) }),
    () => apiDelete(`/api/quiz-questions/${id}`)
  );
}

export function useQuizAttempts(): QuizAttempt[] {
  const snap = useSnapshot();
  return [...snap.quizAttempts].sort((a, b) => b.takenAt - a.takenAt);
}

export async function addQuizAttempt(a: Omit<QuizAttempt, "id" | "takenAt">): Promise<QuizAttempt> {
  const attempt: QuizAttempt = { ...a, id: tempId(), takenAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, quizAttempts: [attempt, ...s.quizAttempts] }),
    () => apiPost("/api/quiz-attempts", attempt)
  );
  return attempt;
}

// ── Date jar ───────────────────────────────────────────────────────────────

export function useDateIdeas(seed: string[] = []): DateIdea[] {
  const snap = useSnapshot();
  // First-time seed: if the server has no ideas yet, post the seed list once.
  // The /api/date-ideas POST with action:"seed" is idempotent (no-op when the
  // table already has rows).
  useEffect(() => {
    if (seed.length === 0) return;
    if (snap.dateIdeas.length > 0) return;
    apiPost("/api/date-ideas", { action: "seed", seeds: seed })
      .then(() => revalidateSnapshot())
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed.length, snap.dateIdeas.length === 0]);
  return snap.dateIdeas;
}

export async function addDateIdea(body: string, author: Author): Promise<DateIdea> {
  const idea: DateIdea = { id: tempId(), author, body };
  await withOptimistic(
    (s) => ({ ...s, dateIdeas: [...s.dateIdeas, idea] }),
    () => apiPost("/api/date-ideas", idea)
  );
  return idea;
}

export async function deleteDateIdea(id: string) {
  await withOptimistic(
    (s) => ({ ...s, dateIdeas: s.dateIdeas.filter((i) => i.id !== id) }),
    () => apiDelete(`/api/date-ideas/${id}`)
  );
}

export async function recordDateLanding(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      dateIdeas: s.dateIdeas.map((i) =>
        i.id === id ? { ...i, lastLandedAt: Date.now() } : i
      ),
    }),
    () => apiPatch(`/api/date-ideas/${id}`, { action: "land" })
  );
}

// ── Coupons ────────────────────────────────────────────────────────────────

export function useCoupons(): Coupon[] {
  const snap = useSnapshot();
  return [...snap.coupons].sort((a, b) => {
    if (a.redeemed !== b.redeemed) return a.redeemed ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
}

export async function addCoupon(c: Omit<Coupon, "id" | "createdAt" | "redeemed">): Promise<Coupon> {
  const coupon: Coupon = { ...c, id: tempId(), redeemed: false, createdAt: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, coupons: [coupon, ...s.coupons] }),
    () => apiPost("/api/coupons", coupon)
  );
  return coupon;
}

export async function redeemCoupon(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      coupons: s.coupons.map((c) =>
        c.id === id ? { ...c, redeemed: true, redeemedAt: Date.now() } : c
      ),
    }),
    () => apiPatch(`/api/coupons/${id}`, { action: "redeem" })
  );
}

export async function unredeemCoupon(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      coupons: s.coupons.map((c) =>
        c.id === id ? { ...c, redeemed: false, redeemedAt: undefined } : c
      ),
    }),
    () => apiPatch(`/api/coupons/${id}`, { action: "unredeem" })
  );
}

export async function deleteCoupon(id: string) {
  await withOptimistic(
    (s) => ({ ...s, coupons: s.coupons.filter((c) => c.id !== id) }),
    () => apiDelete(`/api/coupons/${id}`)
  );
}

// ── Scratches ──────────────────────────────────────────────────────────────

export function useScratches(): ScratchRecord[] {
  const snap = useSnapshot();
  return [...snap.scratches].sort((a, b) => b.at - a.at);
}

export async function recordScratch(taker: Author, body: string): Promise<ScratchRecord> {
  const rec: ScratchRecord = { id: tempId(), taker, body, at: Date.now() };
  await withOptimistic(
    (s) => ({ ...s, scratches: [rec, ...s.scratches].slice(0, 200) }),
    () => apiPost("/api/scratches", rec)
  );
  return rec;
}

// ── Capsules ───────────────────────────────────────────────────────────────

export function useCapsules(): Capsule[] {
  const snap = useSnapshot();
  return [...snap.capsules].sort((a, b) => a.unlockAt - b.unlockAt);
}

export async function addCapsule(c: {
  title: string;
  authors: Author[];
  unlockAt: number;
  initialContribution: CapsuleContribution;
}): Promise<Capsule> {
  const capsule: Capsule = {
    id: tempId(),
    title: c.title,
    authors: c.authors,
    contributions: [c.initialContribution],
    unlockAt: c.unlockAt,
    sealedAt: null,
    openedAt: null,
    createdAt: Date.now(),
  };
  await withOptimistic(
    (s) => ({ ...s, capsules: [capsule, ...s.capsules] }),
    () => apiPost("/api/capsules", capsule)
  );
  return capsule;
}

export async function addContribution(id: string, contribution: CapsuleContribution) {
  await withOptimistic(
    (s) => ({
      ...s,
      capsules: s.capsules.map((c) => {
        if (c.id !== id || c.sealedAt) return c;
        const without = c.contributions.filter((x) => x.author !== contribution.author);
        return { ...c, contributions: [...without, contribution] };
      }),
    }),
    () => apiPatch(`/api/capsules/${id}`, { action: "contribute", contribution })
  );
}

export async function sealCapsule(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      capsules: s.capsules.map((c) =>
        c.id === id && !c.sealedAt ? { ...c, sealedAt: Date.now() } : c
      ),
    }),
    () => apiPatch(`/api/capsules/${id}`, { action: "seal" })
  );
}

export async function openCapsule(id: string) {
  await withOptimistic(
    (s) => ({
      ...s,
      capsules: s.capsules.map((c) =>
        c.id === id && c.sealedAt && c.unlockAt <= Date.now() && !c.openedAt
          ? { ...c, openedAt: Date.now() }
          : c
      ),
    }),
    () => apiPatch(`/api/capsules/${id}`, { action: "open" })
  );
}

export async function deleteCapsule(id: string) {
  await withOptimistic(
    (s) => ({ ...s, capsules: s.capsules.filter((c) => c.id !== id) }),
    () => apiDelete(`/api/capsules/${id}`)
  );
}

export function capsuleStatus(c: Capsule, now: Date = new Date()): "drafting" | "sealed" | "unlockable" | "opened" {
  if (c.openedAt) return "opened";
  if (!c.sealedAt) return "drafting";
  if (c.unlockAt <= now.getTime()) return "unlockable";
  return "sealed";
}

export function isCapsuleComplete(c: Capsule): boolean {
  return c.authors.every((a) =>
    c.contributions.some((x) => x.author === a && x.body.trim().length > 0)
  );
}

// ── Settings ───────────────────────────────────────────────────────────────

export function useAllSettings(): SettingsByAuthor {
  return useSnapshot().settings;
}

export function useSettings(): Settings {
  const [author] = useAuthor();
  return useAllSettings()[author];
}

export async function updateSettings(patch: Partial<Settings>) {
  if (typeof window === "undefined") return;
  const author = (window.localStorage.getItem(AUTHOR_KEY) as Author | null) ?? "you";
  await withOptimistic(
    (s) => ({
      ...s,
      settings: {
        ...s.settings,
        [author]: { ...s.settings[author], ...patch },
      },
    }),
    () => apiPatch("/api/settings", { author, patch })
  );
}

// ── Moods ──────────────────────────────────────────────────────────────────

export const MOODS = [
  { id: "sunny",   emoji: "☀",   en: "sunny",      zh: "晴朗" },
  { id: "warm",    emoji: "✦",   en: "warm",       zh: "暖暖的" },
  { id: "calm",    emoji: "☾",   en: "calm",       zh: "平静" },
  { id: "missing", emoji: "♡",   en: "missing you", zh: "想你" },
  { id: "tired",   emoji: "✧",   en: "tired",      zh: "累了" },
  { id: "cloudy",  emoji: "☁",   en: "cloudy",     zh: "阴沉" },
] as const;

export function useMoods(): Moods {
  return useSnapshot().moods;
}

export function moodToday(moods: Moods, owner: Author, now: Date = new Date()): MoodEntry | undefined {
  return moods[todayISO(now)]?.[owner];
}

export async function setMoodToday(owner: Author, id: string) {
  const today = todayISO();
  await withOptimistic(
    (s) => {
      const next = { ...s.moods };
      next[today] = { ...(next[today] ?? {}), [owner]: { id, at: Date.now() } };
      return { ...s, moods: next };
    },
    () => apiPost("/api/moods", { action: "set", author: owner, moodId: id })
  );
}

export async function clearMoodToday(owner: Author) {
  const today = todayISO();
  await withOptimistic(
    (s) => {
      const next = { ...s.moods };
      const day = { ...(next[today] ?? {}) };
      delete day[owner];
      if (Object.keys(day).length === 0) delete next[today];
      else next[today] = day;
      return { ...s, moods: next };
    },
    () => apiPost("/api/moods", { action: "clear", author: owner })
  );
}
