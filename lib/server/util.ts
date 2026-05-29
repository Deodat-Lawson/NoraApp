import "server-only";

export function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function authorFromHeader(headers: Headers): "you" | "her" {
  const v = headers.get("x-author");
  return v === "you" || v === "her" ? v : "you";
}
