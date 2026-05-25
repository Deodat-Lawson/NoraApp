// Word bank for Sky Painter. Three tiers so the drawer can pick whichever
// fits the moment.

export const EASY: string[] = [
  "moon", "sun", "star", "cloud", "rainbow", "umbrella", "snowflake",
  "heart", "kiss", "hug", "hand", "smile", "eye", "tear",
  "coffee", "tea", "cake", "pizza", "noodles", "wine", "donut",
  "dog", "cat", "fish", "bird", "butterfly", "duck", "fox",
  "house", "window", "door", "bed", "lamp", "key", "ring",
  "rose", "tree", "leaf", "mushroom", "garden", "cactus",
  "plane", "train", "boat", "balloon", "kite", "bicycle",
  "book", "pen", "phone", "camera", "headphones", "guitar",
  "shoe", "hat", "scarf", "glasses", "mask",
  "moon cake", "sunglasses", "ice cream",
];

export const MEDIUM: string[] = [
  "long distance", "good morning", "good night", "video call",
  "first date", "last date", "our song", "coming home", "missing you",
  "pillow talk", "text me back", "one more day", "under the moon",
  "shooting star", "sunrise", "sunset", "thinking of you",
  "warm hug", "cold hands", "rainy day", "movie night",
  "flight booked", "airport", "passport", "boarding pass",
  "subway map", "central park", "great wall", "skyline",
  "shared playlist", "love letter", "secret note",
  "wedding cake", "candle light", "fireplace", "soft blanket",
];

export const HARD: string[] = [
  "the way you laugh",
  "watching the same film",
  "two clocks under one sky",
  "the smell of rain",
  "saying goodbye at the gate",
  "stargazing together",
  "the morning after",
  "his and hers mugs",
  "the lighthouse keeper",
  "lost in translation",
  "waiting at the door",
  "writing a postcard",
  "the day she lands",
  "growing old together",
  "matching tattoos",
  "running through the airport",
  "sealed envelope",
  "two beds on a video call",
  "the gap between hands",
  "secret handshake",
];

export type WordTier = "easy" | "medium" | "hard";

export function pickWord(tier: WordTier, recent: string[] = []): string {
  const pool = tier === "easy" ? EASY : tier === "medium" ? MEDIUM : HARD;
  const recentSet = new Set(recent);
  const fresh = pool.filter((w) => !recentSet.has(w));
  const choices = fresh.length > 0 ? fresh : pool;
  return choices[Math.floor(Math.random() * choices.length)];
}

// Fuzzy match — case-insensitive, ignore punctuation and trailing 's', allow
// the guess to be a substring of the answer or vice versa.
export function isCorrectGuess(guess: string, answer: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, "")
      .replace(/\bs\b/g, "")
      .replace(/\s+/g, " ")
      .replace(/s$/, "")
      .trim();
  const g = norm(guess);
  const a = norm(answer);
  if (!g || !a) return false;
  if (g === a) return true;
  // Multi-word answers: every meaningful token must appear.
  const tokens = a.split(" ").filter((t) => t.length >= 3);
  if (tokens.length > 1) return tokens.every((t) => g.includes(t));
  // Single-word answers: substring match (handles "rose" → "roses" → "rose").
  return g.includes(a) || a.includes(g);
}
