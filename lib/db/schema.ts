import {
  pgTable,
  text,
  bigint,
  integer,
  boolean,
  jsonb,
  primaryKey,
} from "drizzle-orm/pg-core";

// All shared user data for the two of you. There is exactly one logical
// account here — "you" and "her" identify which partner owns each row.
// We use bigint(ms epoch) for createdAt/at, matching the existing client
// types in lib/store.ts so the JSON shape going to the client is unchanged.

export const notes = pgTable("notes", {
  id: text("id").primaryKey(),
  author: text("author").notNull(), // "you" | "her"
  body: text("body").notNull(),
  kind: text("kind").notNull(), // "note" | "letter"
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  unsealAt: bigint("unseal_at", { mode: "number" }),
  title: text("title"),
  place: text("place"),
  photos: jsonb("photos").$type<{ id: string; dataUrl?: string; caption?: string; placeholder?: string }[]>(),
});

export const reasons = pgTable("reasons", {
  id: text("id").primaryKey(),
  author: text("author").notNull(),
  body: text("body").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const answers = pgTable(
  "answers",
  {
    date: text("date").notNull(), // YYYY-MM-DD
    author: text("author").notNull(),
    body: text("body").notNull(),
    at: bigint("at", { mode: "number" }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.date, t.author] }),
  })
);

export const journal = pgTable("journal", {
  id: text("id").primaryKey(),
  author: text("author").notNull(),
  body: text("body").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const memories = pgTable("memories", {
  id: text("id").primaryKey(),
  author: text("author").notNull(),
  title: text("title").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD
  caption: text("caption").notNull(),
  photoDataUrl: text("photo_data_url"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  fromDream: boolean("from_dream").notNull().default(false),
});

export const wishes = pgTable("wishes", {
  id: text("id").primaryKey(),
  author: text("author").notNull(),
  kind: text("kind").notNull(), // "reunion" | "dream" | "wish"
  title: text("title").notNull(),
  whenStr: text("when_str"),
  note: text("note"),
  completed: boolean("completed").notNull().default(false),
  completedAt: bigint("completed_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const quizQuestions = pgTable("quiz_questions", {
  id: text("id").primaryKey(),
  about: text("about").notNull(), // "you" | "her"
  prompt: text("prompt").notNull(),
  options: jsonb("options").$type<string[]>().notNull(),
  correctIndex: integer("correct_index").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const quizAttempts = pgTable("quiz_attempts", {
  id: text("id").primaryKey(),
  about: text("about").notNull(),
  taker: text("taker").notNull(),
  items: jsonb("items").$type<
    {
      questionId: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      pickedIndex: number;
    }[]
  >().notNull(),
  score: integer("score").notNull(),
  takenAt: bigint("taken_at", { mode: "number" }).notNull(),
});

export const dateIdeas = pgTable("date_ideas", {
  id: text("id").primaryKey(),
  author: text("author").notNull(), // "you" | "her" | "seed"
  body: text("body").notNull(),
  lastLandedAt: bigint("last_landed_at", { mode: "number" }),
});

export const coupons = pgTable("coupons", {
  id: text("id").primaryKey(),
  fromAuthor: text("from_author").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  expiresOn: text("expires_on"),
  redeemed: boolean("redeemed").notNull().default(false),
  redeemedAt: bigint("redeemed_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const scratches = pgTable("scratches", {
  id: text("id").primaryKey(),
  taker: text("taker").notNull(),
  body: text("body").notNull(),
  at: bigint("at", { mode: "number" }).notNull(),
});

export const capsules = pgTable("capsules", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  authors: jsonb("authors").$type<string[]>().notNull(),
  contributions: jsonb("contributions").$type<
    { author: string; body: string; at: number }[]
  >().notNull(),
  unlockAt: bigint("unlock_at", { mode: "number" }).notNull(),
  sealedAt: bigint("sealed_at", { mode: "number" }),
  openedAt: bigint("opened_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

// Per-day check-in. One row per (date, author). The "spark seen" record is
// stored on its own row (author="spark") to keep the two writes independent.
export const checkins = pgTable(
  "checkins",
  {
    date: text("date").notNull(),
    author: text("author").notNull(), // "you" | "her" | "spark"
    at: bigint("at", { mode: "number" }).notNull(),
    sparkKind: text("spark_kind"),
    sparkBody: text("spark_body"),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.date, t.author] }),
  })
);

export const moods = pgTable(
  "moods",
  {
    date: text("date").notNull(),
    author: text("author").notNull(),
    moodId: text("mood_id").notNull(),
    at: bigint("at", { mode: "number" }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.date, t.author] }),
  })
);

export const settings = pgTable("settings", {
  author: text("author").primaryKey(), // "you" | "her"
  ambient: boolean("ambient").notNull().default(true),
  chime: boolean("chime").notNull().default(false),
  milestoneShown: integer("milestone_shown").notNull().default(0),
  language: text("language").notNull(), // "en" | "zh"
});

// Singleton row: id="global".
export const streak = pgTable("streak", {
  id: text("id").primaryKey(),
  lastActiveDate: text("last_active_date"),
  streak: integer("streak").notNull().default(0),
  totalDays: integer("total_days").notNull().default(0),
});

// Singleton row: id="global".
export const syncState = pgTable("sync_state", {
  id: text("id").primaryKey(),
  lastSyncDate: text("last_sync_date"),
  syncStreak: integer("sync_streak").notNull().default(0),
  totalSyncs: integer("total_syncs").notNull().default(0),
});
