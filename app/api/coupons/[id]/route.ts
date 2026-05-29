import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  if (body.action === "redeem") {
    await db
      .update(schema.coupons)
      .set({ redeemed: true, redeemedAt: Date.now() })
      .where(eq(schema.coupons.id, id));
    await bumpStreak();
  } else if (body.action === "unredeem") {
    await db
      .update(schema.coupons)
      .set({ redeemed: false, redeemedAt: null })
      .where(eq(schema.coupons.id, id));
  }
  publish("coupons");
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.coupons).where(eq(schema.coupons.id, id));
  publish("coupons");
  return NextResponse.json({ ok: true });
}
