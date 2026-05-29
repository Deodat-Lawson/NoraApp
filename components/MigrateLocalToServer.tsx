"use client";

// One-time import of any pre-existing localStorage data into the server.
// Runs once per browser, guarded by "uos:migrated:v1". Best-effort: if any
// individual write fails, we still mark the migration done so we never block
// the app — the user can always re-add anything that didn't make it.

import { useEffect, useState } from "react";
import { apiPatch, apiPost } from "@/lib/api";
import { revalidateSnapshot } from "@/lib/store";

const FLAG = "uos:migrated:v1";

const KEYS = {
  notes: "uos:notes",
  reasons: "uos:reasons",
  answers: "uos:answers",
  journal: "uos:journal",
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
  moods: "uos:moods",
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function runOnce() {
  if (window.localStorage.getItem(FLAG)) return;

  const tasks: Promise<unknown>[] = [];

  for (const n of readJSON<any[]>(KEYS.notes, [])) {
    tasks.push(apiPost("/api/notes", n).catch(() => {}));
  }
  for (const r of readJSON<any[]>(KEYS.reasons, [])) {
    tasks.push(apiPost("/api/reasons", r).catch(() => {}));
  }
  for (const j of readJSON<any[]>(KEYS.journal, [])) {
    tasks.push(apiPost("/api/journal", j).catch(() => {}));
  }
  for (const m of readJSON<any[]>(KEYS.memories, [])) {
    tasks.push(apiPost("/api/memories", m).catch(() => {}));
  }
  for (const w of readJSON<any[]>(KEYS.wishes, [])) {
    tasks.push(apiPost("/api/wishes", w).catch(() => {}));
    if (w.completed) {
      // Replay the completion so the auto-minted memory + streak land too.
      // The server is idempotent on already-completed wishes.
      tasks.push(
        apiPatch(`/api/wishes/${w.id}`, { action: "complete" }).catch(() => {})
      );
    }
  }
  for (const q of readJSON<any[]>(KEYS.quizQuestions, [])) {
    tasks.push(apiPost("/api/quiz-questions", q).catch(() => {}));
  }
  for (const a of readJSON<any[]>(KEYS.quizAttempts, [])) {
    tasks.push(apiPost("/api/quiz-attempts", a).catch(() => {}));
  }
  for (const i of readJSON<any[]>(KEYS.dateIdeas, [])) {
    tasks.push(apiPost("/api/date-ideas", i).catch(() => {}));
  }
  for (const c of readJSON<any[]>(KEYS.coupons, [])) {
    tasks.push(apiPost("/api/coupons", c).catch(() => {}));
    if (c.redeemed) {
      tasks.push(
        apiPatch(`/api/coupons/${c.id}`, { action: "redeem" }).catch(() => {})
      );
    }
  }
  for (const s of readJSON<any[]>(KEYS.scratches, [])) {
    tasks.push(apiPost("/api/scratches", s).catch(() => {}));
  }
  for (const cap of readJSON<any[]>(KEYS.capsules, [])) {
    tasks.push(
      apiPost("/api/capsules", {
        id: cap.id,
        title: cap.title,
        authors: cap.authors,
        unlockAt: cap.unlockAt,
        initialContribution: cap.contributions?.[0] ?? {
          author: cap.authors?.[0] ?? "you",
          body: "",
          at: cap.createdAt ?? Date.now(),
        },
      }).catch(() => {})
    );
    // Replay extra contributions.
    for (let k = 1; k < (cap.contributions?.length ?? 0); k++) {
      tasks.push(
        apiPatch(`/api/capsules/${cap.id}`, {
          action: "contribute",
          contribution: cap.contributions[k],
        }).catch(() => {})
      );
    }
    if (cap.sealedAt) {
      tasks.push(
        apiPatch(`/api/capsules/${cap.id}`, { action: "seal" }).catch(() => {})
      );
    }
    if (cap.openedAt) {
      tasks.push(
        apiPatch(`/api/capsules/${cap.id}`, { action: "open" }).catch(() => {})
      );
    }
  }

  // Daily answers — flatten {date:{you?,her?}}
  const answers = readJSON<Record<string, any>>(KEYS.answers, {});
  for (const [date, day] of Object.entries(answers)) {
    for (const author of ["you", "her"] as const) {
      const a = day?.[author];
      if (a?.body) {
        tasks.push(
          apiPost("/api/answers", { date, author, body: a.body }).catch(() => {})
        );
      }
    }
  }

  // Check-ins.
  const checkins = readJSON<Record<string, any>>(KEYS.checkins, {});
  for (const [_date, day] of Object.entries(checkins)) {
    for (const author of ["you", "her"] as const) {
      if (day?.[author]?.at) {
        tasks.push(
          apiPost("/api/checkins", { action: "checkin", author }).catch(() => {})
        );
      }
    }
    if (day?.sparkSeen) {
      tasks.push(
        apiPost("/api/checkins", {
          action: "spark",
          date: _date,
          spark: { kind: day.sparkSeen.kind, body: day.sparkSeen.body },
        }).catch(() => {})
      );
    }
  }

  // Moods.
  const moods = readJSON<Record<string, any>>(KEYS.moods, {});
  for (const [_date, day] of Object.entries(moods)) {
    for (const author of ["you", "her"] as const) {
      if (day?.[author]?.id) {
        tasks.push(
          apiPost("/api/moods", {
            action: "set",
            author,
            moodId: day[author].id,
          }).catch(() => {})
        );
      }
    }
  }

  // Settings.
  const settings = readJSON<any>(KEYS.settings, null);
  if (settings) {
    if (settings.you) {
      tasks.push(
        apiPatch("/api/settings", { author: "you", patch: settings.you }).catch(() => {})
      );
    }
    if (settings.her) {
      tasks.push(
        apiPatch("/api/settings", { author: "her", patch: settings.her }).catch(() => {})
      );
    }
  }

  await Promise.allSettled(tasks);
  window.localStorage.setItem(FLAG, String(Date.now()));
  revalidateSnapshot();
}

export function MigrateLocalToServer() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(FLAG)) {
      setDone(true);
      return;
    }
    runOnce()
      .catch(() => {})
      .finally(() => setDone(true));
  }, []);
  // Renders nothing; the migration is invisible. Errors are silent by design —
  // the user's localStorage data is preserved in case a manual reimport is
  // needed later.
  return null;
}
