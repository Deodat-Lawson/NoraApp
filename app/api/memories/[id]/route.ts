import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { publish } from "@/lib/server/events";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const patch = await req.json();
  const update: Record<string, unknown> = {};
  if ("title" in patch) update.title = patch.title;
  if ("date" in patch) update.date = patch.date;
  if ("caption" in patch) update.caption = patch.caption;
  if ("photoDataUrl" in patch) update.photoDataUrl = patch.photoDataUrl ?? null;
  if ("fromDream" in patch) update.fromDream = !!patch.fromDream;
  if (Object.keys(update).length) {
    await db.update(schema.memories).set(update).where(eq(schema.memories.id, id));
  }
  publish("memories");
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.memories).where(eq(schema.memories.id, id));
  publish("memories");
  return NextResponse.json({ ok: true });
}
