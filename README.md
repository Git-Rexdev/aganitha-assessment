# Pastebin-Lite

A small Pastebin-like app. Paste some text, get a link to share, and open the link to read the text. A paste can expire after a set time, after a set number of views, or both.

Built with Next.js (App Router, TypeScript), with Redis (Upstash) for storage.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Redis variables set, the app keeps pastes in memory. That works for local development, but the pastes are lost when the server restarts.

To use Redis locally, copy `.env.example` to `.env.local` and fill in the Upstash REST URL and token.

## Persistence

Pastes are stored in **Redis via Upstash** (`@upstash/redis`, REST API). Serverless functions on Vercel share no memory, so the store has to be external. Each paste is a Redis hash `paste:<id>` with `content`, `created_at`, `expires_at`, `max_views` and `views`.

Checking whether a paste is still available and counting the view happen together in one Lua script, so two requests at the same moment cannot both get the last view. Redis key expiry only cleans up old pastes. Whether a paste is still available is decided by the stored `expires_at`.

The app reads `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` or the Vercel KV names `KV_REST_API_URL`/`KV_REST_API_TOKEN`.

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/healthz` | `200 {"ok": true}` (or `503 {"ok": false}` if storage is down) |
| POST | `/api/pastes` | Body `{"content": "...", "ttl_seconds"?: 60, "max_views"?: 5}` → `201 {"id", "url"}`; invalid input → `400 {"error"}` |
| GET | `/api/pastes/:id` | `200 {"content", "remaining_views", "expires_at"}` (both `null` when there is no limit). Counts as a view. Unavailable → `404 {"error"}` |
| GET | `/p/:id` | HTML page with the content, escaped. Counts as a view. Unavailable → 404 |

- `ttl_seconds` and `max_views` must be integers of 1 or more if given.
- A paste becomes unavailable at `created + ttl_seconds`, or once it has been viewed `max_views` times, whichever comes first.

### Testing expiry

If `TEST_MODE=1` is set, the `x-test-now-ms` request header (milliseconds since the epoch) is used as the current time for all expiry checks. Without `TEST_MODE=1` the header is ignored.

## Checks

```bash
npm run lint                                  # type check
TEST_MODE=1 npm run build && TEST_MODE=1 npm start
npm run smoke -- http://localhost:3000        # 26 contract checks
```

## Deploy (Vercel)

1. Import the repo into Vercel.
2. Add an Upstash Redis database from the Vercel Marketplace (Storage tab). This sets the `KV_REST_API_*` variables.
3. Set `TEST_MODE=1` if the graders rely on `x-test-now-ms`.
4. Deploy, then run `npm run smoke -- https://<your-app>.vercel.app`.
