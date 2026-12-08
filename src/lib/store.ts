import { Redis } from "@upstash/redis";

export type StoredPaste = {
  content: string;
  createdAt: number;
  expiresAt: number | null; // ms since epoch
  maxViews: number | null;
};

export type ViewedPaste = {
  content: string;
  createdAt: number;
  expiresAt: number | null;
  maxViews: number | null;
  remainingViews: number | null;
};

export interface PasteStore {
  create(id: string, paste: StoredPaste): Promise<void>;
  /** Atomically checks availability at `now` and counts one view. Null if unavailable. */
  view(id: string, now: number): Promise<ViewedPaste | null>;
  ping(): Promise<boolean>;
}

const KEY = (id: string) => `paste:${id}`;
// Keep keys around a little past their TTL; availability is decided by the
// stored expires_at, Redis expiry is only for cleanup.
const CLEANUP_GRACE_MS = 24 * 60 * 60 * 1000;

// KEYS[1] = paste key, ARGV[1] = now (ms).
// Returns nil when unavailable, else {content, expires_at, max_views, views_after, created_at}.
const VIEW_SCRIPT = `
local d = redis.call('HMGET', KEYS[1], 'content', 'expires_at', 'max_views', 'views', 'created_at')
if not d[1] then return nil end
local now = tonumber(ARGV[1])
local exp = d[2]
if exp and exp ~= '' and now >= tonumber(exp) then return nil end
local maxv = d[3]
if maxv and maxv ~= '' then
  if tonumber(d[4] or '0') >= tonumber(maxv) then return nil end
end
local v = redis.call('HINCRBY', KEYS[1], 'views', 1)
return {d[1], exp or '', maxv or '', tostring(v), d[5] or '0'}
`;

function toViewed(
  content: string,
  exp: string,
  maxv: string,
  views: number,
  created: number,
): ViewedPaste {
  const maxViews = maxv === "" ? null : Number(maxv);
  return {
    content,
    createdAt: created,
    expiresAt: exp === "" ? null : Number(exp),
    maxViews,
    remainingViews: maxViews === null ? null : Math.max(0, maxViews - views),
  };
}

class RedisStore implements PasteStore {
  constructor(private redis: Redis) {}

  async create(id: string, p: StoredPaste) {
    const key = KEY(id);
    const tx = this.redis.multi();
    tx.hset(key, {
      content: p.content,
      created_at: String(p.createdAt),
      expires_at: p.expiresAt === null ? "" : String(p.expiresAt),
      max_views: p.maxViews === null ? "" : String(p.maxViews),
      views: "0",
    });
    if (p.expiresAt !== null) {
      tx.pexpire(key, Math.max(1, p.expiresAt - p.createdAt) + CLEANUP_GRACE_MS);
    }
    await tx.exec();
  }

  async view(id: string, now: number) {
    const res = (await this.redis.eval(VIEW_SCRIPT, [KEY(id)], [String(now)])) as
      | [unknown, unknown, unknown, unknown, unknown]
      | null;
    if (!res) return null;
    // Upstash auto-deserializes JSON-looking strings, so coerce back to strings.
    const [content, exp, maxv, views, created] = res;
    return toViewed(
      typeof content === "string" ? content : JSON.stringify(content),
      String(exp ?? ""),
      String(maxv ?? ""),
      Number(views),
      Number(created),
    );
  }

  async ping() {
    try {
      return (await this.redis.ping()) === "PONG";
    } catch {
      return false;
    }
  }
}

/** Local-dev fallback only: serverless instances do not share memory. */
class MemoryStore implements PasteStore {
  private data = new Map<string, StoredPaste & { views: number }>();

  async create(id: string, p: StoredPaste) {
    this.data.set(id, { ...p, views: 0 });
  }

  async view(id: string, now: number) {
    const p = this.data.get(id);
    if (!p) return null;
    if (p.expiresAt !== null && now >= p.expiresAt) return null;
    if (p.maxViews !== null && p.views >= p.maxViews) return null;
    p.views += 1;
    return {
      content: p.content,
      createdAt: p.createdAt,
      expiresAt: p.expiresAt,
      maxViews: p.maxViews,
      remainingViews: p.maxViews === null ? null : p.maxViews - p.views,
    };
  }

  async ping() {
    return true;
  }
}

const g = globalThis as unknown as { __pasteStore?: PasteStore };

export function getStore(): PasteStore {
  if (g.__pasteStore) return g.__pasteStore;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    g.__pasteStore = new RedisStore(
      new Redis({ url, token, automaticDeserialization: false }),
    );
  } else {
    if (process.env.VERCEL) {
      console.warn("No Redis configured: using in-memory store, data will not persist.");
    }
    g.__pasteStore = new MemoryStore();
  }
  return g.__pasteStore;
}
