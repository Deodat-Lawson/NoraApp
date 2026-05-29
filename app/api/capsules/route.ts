import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const capsule = {
    id: body.id ?? randomId(),
    title: String(body.title ?? ""),
    authors: Array.isArray(body.authors) ? body.authors : [],
    contributions: [body.initialContribution],
    unlockAt: Number(body.unlockAt),
    sealedAt: null,
    openedAt: null,
    createdAt: Date.now(),
  };
  await db.insert(schema.capsules).values(capsule).onConflictDoNothing();
  await bumpStreak();
  publish("capsules");
  return NextResponse.json(capsule);
}
