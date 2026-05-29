import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json();
  const coupon = {
    id: body.id ?? randomId(),
    fromAuthor: body.from,
    title: String(body.title ?? ""),
    description: body.description ?? null,
    expiresOn: body.expiresOn ?? null,
    redeemed: false,
    redeemedAt: null,
    createdAt: body.createdAt ?? Date.now(),
  };
  await db.insert(schema.coupons).values(coupon).onConflictDoNothing();
  await bumpStreak();
  publish("coupons");
  return NextResponse.json(coupon);
}
