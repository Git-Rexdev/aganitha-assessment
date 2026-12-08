import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await getStore().ping();
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}
