"use client";

// Pastes created in this browser. Only what was known at creation is kept;
// the list never fetches a paste, because a fetch would use up one of its views.
export type RecentPaste = {
  id: string;
  url: string;
  title: string;
  createdAt: number;
  expiresAt: number | null;
  maxViews: number | null;
};

const KEY = "pastebin-lite:recent";
const EVENT = "pastebin-lite:recent-changed";
const LIMIT = 12;

export function readRecent(): RecentPaste[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as RecentPaste[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list: RecentPaste[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)));
  } catch {
    /* storage full or disabled: the list is a convenience only */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function addRecent(p: RecentPaste) {
  write([p, ...readRecent().filter((r) => r.id !== p.id)]);
}

export function clearRecent() {
  write([]);
}

export function onRecentChange(cb: () => void): () => void {
  const handler = (e: Event) => {
    if (e.type === EVENT || (e as StorageEvent).key === KEY) cb();
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function titleFrom(content: string): string {
  const first = content.split("\n").find((l) => l.trim()) ?? "";
  const t = first.trim();
  return t.length > 60 ? t.slice(0, 57) + "…" : t || "Untitled paste";
}
