"use client";

// Client → server fetch helpers. Every mutation in lib/store.ts goes through
// here. We attach the current author as a header so the server can attribute
// writes without trusting the request body, and so the wire shape stays
// consistent across every endpoint.

function authorHeader(): HeadersInit {
  if (typeof window === "undefined") return {};
  const author = window.localStorage.getItem("uos:author") ?? "you";
  return { "x-author": author, "Content-Type": "application/json" };
}

export async function apiPost(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: authorHeader(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json();
}

export async function apiPatch(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "PATCH",
    headers: authorHeader(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PATCH ${path} failed: ${res.status}`);
  return res.json();
}

export async function apiDelete(path: string) {
  const res = await fetch(path, {
    method: "DELETE",
    headers: authorHeader(),
  });
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.status}`);
  return res.json();
}
