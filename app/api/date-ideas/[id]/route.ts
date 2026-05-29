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
  const body = await req.json();
  if (body.action === "land") {
    await db
      .update(schema.dateIdeas)
      .set({ lastLandedAt: Date.now() })
      .where(eq(schema.dateIdeas.id, id));
    publish("dateIdeas");
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.dateIdeas).where(eq(schema.dateIdeas.id, id));
  publish("dateIdeas");
  return NextResponse.json({ ok: true });
}
