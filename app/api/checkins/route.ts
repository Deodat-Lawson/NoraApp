import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak, maybeAdvanceSyncStreak, todayISO } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";

export const runtime = "nodejs";

// POST {action: "checkin", author} or {action: "spark", date, spark}
export async function POST(req: Request) {
  const body = await req.json();
  const today = todayISO();

  if (body.action === "spark") {
    const date = String(body.date ?? today);
    const spark = body.spark as { kind: string; body: string };
    // Idempotent — won't overwrite an already-recorded spark.
    await db
      .insert(schema.checkins)
      .values({
        date,
        author: "spark",
        at: Date.now(),
        sparkKind: spark.kind,
        sparkBody: spark.body,
      })
      .onConflictDoNothing();
    publish("checkins");
    return NextResponse.json({ ok: true });
  }

  // Regular checkin.
  const author: string = body.author;
  await db
    .insert(schema.checkins)
    .values({ date: today, author, at: Date.now() })
    .onConflictDoNothing();
  await bumpStreak();
  await maybeAdvanceSyncStreak(today);
  publish("checkins");
  publish("syncState");
  return NextResponse.json({ ok: true });
}
