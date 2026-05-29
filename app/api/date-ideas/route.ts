import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

// POST adds a new user-authored idea OR seeds the bank if empty.
export async function POST(req: Request) {
  const body = await req.json();
  if (body.action === "seed") {
    const existing = await db.select().from(schema.dateIdeas);
    if (existing.length > 0) {
      return NextResponse.json({ ok: true, skipped: true });
    }
    const seeds: string[] = Array.isArray(body.seeds) ? body.seeds : [];
    if (seeds.length) {
      await db.insert(schema.dateIdeas).values(
        seeds.map((s, i) => ({
          id: `seed-${i}`,
          author: "seed",
          body: s,
          lastLandedAt: null,
        }))
      );
      publish("dateIdeas");
    }
    return NextResponse.json({ ok: true });
  }
  const idea = {
    id: body.id ?? randomId(),
    author: body.author,
    body: String(body.body ?? ""),
    lastLandedAt: null,
  };
  await db.insert(schema.dateIdeas).values(idea).onConflictDoNothing();
  await bumpStreak();
  publish("dateIdeas");
  return NextResponse.json(idea);
}
