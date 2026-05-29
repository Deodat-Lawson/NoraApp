import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const memory = {
    id: body.id ?? randomId(),
    author: body.author,
    title: String(body.title ?? ""),
    date: String(body.date),
    caption: String(body.caption ?? ""),
    photoDataUrl: body.photoDataUrl ?? null,
    createdAt: body.createdAt ?? Date.now(),
    fromDream: !!body.fromDream,
  };
  await db.insert(schema.memories).values(memory).onConflictDoNothing();
  await bumpStreak();
  publish("memories");
  return NextResponse.json(memory);
}
