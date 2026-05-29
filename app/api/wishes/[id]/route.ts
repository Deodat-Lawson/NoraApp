import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { bumpStreak, todayISO } from "@/lib/server/streak";
import { publish } from "@/lib/server/events";
import { randomId } from "@/lib/server/util";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

// PATCH supports {action: "complete" | "uncomplete"}. Completion is the
// non-atomic operation that previously caused duplicate memories — here it
// runs inside one request so the wish flip and the memory insert succeed
// together or not at all (modulo DB-level transaction; Neon HTTP doesn't
// expose interactive tx — we use idempotent guards instead).
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();

  if (body.action === "complete") {
    const rows = await db.select().from(schema.wishes).where(eq(schema.wishes.id, id));
    const wish = rows[0];
    if (!wish || wish.completed) {
      return NextResponse.json({ ok: true, skipped: true });
    }
    await db
      .update(schema.wishes)
      .set({ completed: true, completedAt: Date.now() })
      .where(eq(schema.wishes.id, id));

    // Mint the corresponding memory. The id is derived from the wish id so
    // a retried request can't create a second memory for the same wish.
    const memoryId = `wish-${wish.id}`;
    const caption =
      wish.kind === "reunion"
        ? "we held each other again."
        : wish.kind === "dream"
        ? "a dream we made real."
        : "a tiny wish, finally checked.";
    await db
      .insert(schema.memories)
      .values({
        id: memoryId,
        author: wish.author,
        title: wish.title,
        date: todayISO(),
        caption,
        photoDataUrl: null,
        createdAt: Date.now(),
        fromDream: true,
      })
      .onConflictDoNothing();
    await bumpStreak();
    publish("wishes");
    publish("memories");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "uncomplete") {
    await db
      .update(schema.wishes)
      .set({ completed: false, completedAt: null })
      .where(eq(schema.wishes.id, id));
    // Remove the auto-minted memory if it's still the derived one.
    await db.delete(schema.memories).where(eq(schema.memories.id, `wish-${id}`));
    publish("wishes");
    publish("memories");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(schema.wishes).where(eq(schema.wishes.id, id));
  publish("wishes");
  return NextResponse.json({ ok: true });
}
