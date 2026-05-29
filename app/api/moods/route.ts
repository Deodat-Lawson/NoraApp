import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak, todayISO } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";

// POST {action: "set"|"clear", author, moodId?}
export async function POST(req: Request) {
  const body = await req.json();
  const today = todayISO();
  const author: string = body.author;

  if (body.action === "clear") {
    await db
      .delete(schema.moods)
      .where(and(eq(schema.moods.date, today), eq(schema.moods.author, author)));
    publish("moods");
    return NextResponse.json({ ok: true });
  }

  const moodId: string = body.moodId;
  await db
    .insert(schema.moods)
    .values({ date: today, author, moodId, at: Date.now() })
    .onConflictDoUpdate({
      target: [schema.moods.date, schema.moods.author],
      set: { moodId, at: Date.now() },
    });
  await bumpStreak();
  publish("moods");
  return NextResponse.json({ ok: true });
}
