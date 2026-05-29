import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const wish = {
    id: body.id ?? randomId(),
    author: body.author,
    kind: body.kind,
    title: String(body.title ?? ""),
    whenStr: body.when ?? null,
    note: body.note ?? null,
    completed: false,
    completedAt: null,
    createdAt: body.createdAt ?? Date.now(),
  };
  await db.insert(schema.wishes).values(wish).onConflictDoNothing();
  await bumpStreak();
  publish("wishes");
  return NextResponse.json(wish);
}
