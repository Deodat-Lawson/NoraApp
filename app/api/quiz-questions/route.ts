import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const q = {
    id: body.id ?? randomId(),
    about: body.about,
    prompt: String(body.prompt ?? ""),
    options: Array.isArray(body.options) ? body.options : [],
    correctIndex: Number(body.correctIndex ?? 0),
    createdAt: body.createdAt ?? Date.now(),
  };
  await db.insert(schema.quizQuestions).values(q).onConflictDoNothing();
  await bumpStreak();
  publish("quizQuestions");
  return NextResponse.json(q);
}
