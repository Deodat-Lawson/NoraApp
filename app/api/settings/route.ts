import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { publish } from "@/lib/server/events";

export const runtime = "nodejs";

// PATCH {author, patch}
export async function PATCH(req: Request) {
  const body = await req.json();
  const author: string = body.author;
  const patch = body.patch ?? {};
  const defaults = {
    author,
    ambient: true,
    chime: false,
    milestoneShown: 0,
    language: author === "her" ? "zh" : "en",
  };
  const set: Record<string, unknown> = {};
  if ("ambient" in patch) set.ambient = !!patch.ambient;
  if ("chime" in patch) set.chime = !!patch.chime;
  if ("milestoneShown" in patch) set.milestoneShown = Number(patch.milestoneShown);
  if ("language" in patch) set.language = patch.language === "zh" ? "zh" : "en";

  await db
    .insert(schema.settings)
    .values({ ...defaults, ...set })
    .onConflictDoUpdate({
      target: schema.settings.author,
      set,
    });
  publish("settings");
  return NextResponse.json({ ok: true });
}
