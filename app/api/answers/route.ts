import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const date: string = body.date;
  const author: string = body.author;
  const text: string = String(body.body ?? "");
  const at = Date.now();
  // Upsert per (date, author).
  await db
    .insert(schema.answers)
    .values({ date, author, body: text, at })
    .onConflictDoUpdate({
      target: [schema.answers.date, schema.answers.author],
      set: { body: text, at },
    });
  await bumpStreak();
  publish("answers");
  return NextResponse.json({ ok: true });
}
