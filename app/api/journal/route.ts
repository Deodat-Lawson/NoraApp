import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const entry = {
    id: body.id ?? randomId(),
    author: body.author,
    body: String(body.body ?? ""),
    createdAt: body.createdAt ?? Date.now(),
  };
  await db.insert(schema.journal).values(entry).onConflictDoNothing();
  await bumpStreak();
  publish("journal");
  return NextResponse.json(entry);
}
