import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const note = {
    id: body.id ?? randomId(),
    author: body.author,
    body: String(body.body ?? ""),
    kind: body.kind === "letter" ? "letter" : "note",
    createdAt: body.createdAt ?? Date.now(),
    unsealAt: body.unsealAt ?? null,
    title: body.title ?? null,
    place: body.place ?? null,
    photos: Array.isArray(body.photos) ? body.photos : null,
  };
  await db.insert(schema.notes).values(note).onConflictDoNothing();
  await bumpStreak();
  publish("notes");
  return NextResponse.json(note);
}
