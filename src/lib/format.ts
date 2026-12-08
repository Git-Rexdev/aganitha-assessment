// Shared by server and client components: no Node-only imports here.

const UNITS: [number, string][] = [
  [604800, "week"],
  [86400, "day"],
  [3600, "hour"],
  [60, "minute"],
  [1, "second"],
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** 3600 -> "1 hour", 5400 -> "1 hour 30 minutes", 45 -> "45 seconds". */
export function formatDuration(totalSeconds: number): string {
  let rest = Math.max(0, Math.round(totalSeconds));
  if (rest === 0) return "0 seconds";
  const parts: string[] = [];
  for (const [size, word] of UNITS) {
    if (rest >= size) {
      const n = Math.floor(rest / size);
      rest -= n * size;
      parts.push(plural(n, word));
      if (parts.length === 2) break;
    } else if (parts.length) {
      break; // keep it to adjacent units: "1 day 2 hours", never "1 day 5 seconds"
    }
  }
  return parts.join(" ");
}

/** Compact time left: "52 min", "3 h 10 min", "2 days 4 h". */
export function formatTimeLeft(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} days ${h % 24} h` : `${d} days`;
}

/** The sentence that says what a link will allow, before or after it is made. */
export function describeLimits(ttlSeconds: number | null, maxViews: number | null): string {
  if (ttlSeconds === null && maxViews === null) {
    return "Anyone with the link can open it, with no time or view limit.";
  }
  const views =
    maxViews === null ? "as often as they like" : maxViews === 1 ? "once" : `${maxViews} times`;
  const time = ttlSeconds === null ? "" : ` within ${formatDuration(ttlSeconds)}`;
  const then =
    maxViews === 1 && ttlSeconds === null
      ? " The first view deletes it."
      : " After that, the link stops working.";
  return `Anyone with the link can open it ${views}${time}.${then}`;
}

/** Lines as an editor counts them: one trailing newline does not start a new line. */
export function splitLines(text: string): string[] {
  if (text === "") return [];
  return text.replace(/\r?\n$/, "").split(/\r?\n/);
}

export function countLines(text: string): number {
  return splitLines(text).length;
}

export const fmtInt = (n: number) => n.toLocaleString("en-US");
