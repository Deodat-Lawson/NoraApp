import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { publish } from "@/lib/server/events";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.quizQuestions).where(eq(schema.quizQuestions.id, id));
  publish("quizQuestions");
  return NextResponse.json({ ok: true });
}
