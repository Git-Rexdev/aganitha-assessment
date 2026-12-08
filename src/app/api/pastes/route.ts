import { getStore } from "@/lib/store";
import { newId, nowMs, originFrom, validateCreate } from "@/lib/paste";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }

  const v = validateCreate(body);
  if (!v.ok) return Response.json({ error: v.error }, { status: 400 });

  const now = nowMs(req.headers);
  const id = newId();
  try {
    await getStore().create(id, {
      content: v.value.content,
      createdAt: now,
      expiresAt: v.value.ttlSeconds === null ? null : now + v.value.ttlSeconds * 1000,
      maxViews: v.value.maxViews,
    });
  } catch (err) {
    console.error("create paste failed", err);
    return Response.json({ error: "Storage unavailable" }, { status: 503 });
  }

  const url = `${originFrom(req.headers, req.url)}/p/${id}`;
  return Response.json({ id, url }, { status: 201 });
}
