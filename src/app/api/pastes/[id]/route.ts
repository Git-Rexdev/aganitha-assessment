import { getStore } from "@/lib/store";
import { isValidId, nowMs } from "@/lib/paste";

export const dynamic = "force-dynamic";

const notFound = () => Response.json({ error: "Paste not found" }, { status: 404 });

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isValidId(id)) return notFound();

  let paste;
  try {
    paste = await getStore().view(id, nowMs(req.headers));
  } catch (err) {
    console.error("view paste failed", err);
    return Response.json({ error: "Storage unavailable" }, { status: 503 });
  }
  if (!paste) return notFound();

  return Response.json(
    {
      content: paste.content,
      remaining_views: paste.remainingViews,
      expires_at: paste.expiresAt === null ? null : new Date(paste.expiresAt).toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
