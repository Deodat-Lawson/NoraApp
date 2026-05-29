import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const rec = {
    id: body.id ?? randomId(),
    taker: body.taker,
    body: String(body.body ?? ""),
    at: body.at ?? Date.now(),
  };
  await db.insert(schema.scratches).values(rec).onConflictDoNothing();
  await bumpStreak();
  publish("scratches");
  return NextResponse.json(rec);
}
