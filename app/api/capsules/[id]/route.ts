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
  const rows = await db.select().from(schema.capsules).where(eq(schema.capsules.id, id));
  const capsule = rows[0];
  if (!capsule) {
    return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  }

  if (body.action === "contribute") {
    if (capsule.sealedAt) {
      return NextResponse.json({ ok: true, skipped: true });
    }
    const contribution = body.contribution as { author: string; body: string; at: number };
    const without = (capsule.contributions ?? []).filter((x) => x.author !== contribution.author);
    const next = [...without, contribution];
    await db
      .update(schema.capsules)
      .set({ contributions: next })
      .where(eq(schema.capsules.id, id));
    await bumpStreak();
  } else if (body.action === "seal") {
    if (!capsule.sealedAt) {
      await db
        .update(schema.capsules)
        .set({ sealedAt: Date.now() })
        .where(eq(schema.capsules.id, id));
    }
  } else if (body.action === "open") {
    if (capsule.sealedAt && capsule.unlockAt <= Date.now() && !capsule.openedAt) {
      await db
        .update(schema.capsules)
        .set({ openedAt: Date.now() })
        .where(eq(schema.capsules.id, id));
    }
  }
  publish("capsules");
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.capsules).where(eq(schema.capsules.id, id));
  publish("capsules");
  return NextResponse.json({ ok: true });
}
