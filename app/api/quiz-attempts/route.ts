import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const attempt = {
    id: body.id ?? randomId(),
    about: body.about,
    taker: body.taker,
    items: Array.isArray(body.items) ? body.items : [],
    score: Number(body.score ?? 0),
    takenAt: body.takenAt ?? Date.now(),
  };
  await db.insert(schema.quizAttempts).values(attempt).onConflictDoNothing();
  await bumpStreak();
  publish("quizAttempts");
  return NextResponse.json(attempt);
}
