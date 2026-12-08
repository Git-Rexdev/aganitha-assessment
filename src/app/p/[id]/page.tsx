import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { isValidId, nowMs } from "@/lib/paste";
import { fmtInt, formatTimeLeft, splitLines } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { LocalTime } from "@/components/LocalTime";
import { IconPlus } from "@/components/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Paste · Pastebin-Lite",
  robots: { index: false, follow: false },
};

export default async function PastePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidId(id)) notFound();

  const now = nowMs(await headers());
  const paste = await getStore().view(id, now);
  if (!paste) notFound();

  const lines = splitLines(paste.content);
  const lineCount = lines.length;
  const chars = paste.content.length;
  const lastView = paste.remainingViews === 0;
  const used = paste.maxViews === null ? 0 : paste.maxViews - (paste.remainingViews ?? 0);

  return (
    <div className="page">
      <div className="title-row">
        <div>
          <h1>
            Paste <span className="mono id">{id}</span>
          </h1>
          <p className="subline">
            Created <LocalTime ms={paste.createdAt} />
          </p>
        </div>
        <div className="title-actions">
          <a className="btn btn-primary" href="/">
            <IconPlus /> New paste
          </a>
        </div>
      </div>

      {lastView && (
        <p className="notice" role="status">
          This was the last view. The link no longer works, for you or anyone else, so copy the text now
          if you need it.
        </p>
      )}

      <section className="card stats" aria-label="How long this paste lasts">
        <div className="stat">
          <h2 className="stat-label">Views left</h2>
          {paste.maxViews === null ? (
            <>
              <p className="stat-value is-none">No limit</p>
              <p className="stat-sub">Anyone with the link can open it</p>
            </>
          ) : (
            <>
              <p className="stat-value num">
                {paste.remainingViews} <span className="stat-unit">of {paste.maxViews}</span>
              </p>
              <div
                className="meter"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={paste.maxViews}
                aria-valuenow={paste.remainingViews ?? 0}
                aria-label="Views left"
              >
                <span style={{ width: `${((paste.remainingViews ?? 0) / paste.maxViews) * 100}%` }} />
              </div>
              <p className="stat-sub num">
                {used} used, including this one
              </p>
            </>
          )}
        </div>

        <div className="stat">
          <h2 className="stat-label">Expires</h2>
          {paste.expiresAt === null ? (
            <>
              <p className="stat-value is-none">Never</p>
              <p className="stat-sub">No time limit</p>
            </>
          ) : (
            <>
              <p className="stat-value num">in {formatTimeLeft(paste.expiresAt - now)}</p>
              <p className="stat-sub">
                at <LocalTime ms={paste.expiresAt} />
              </p>
            </>
          )}
        </div>

        <div className="stat">
          <h2 className="stat-label">Size</h2>
          <p className="stat-value num">
            {fmtInt(lineCount)} <span className="stat-unit">{lineCount === 1 ? "line" : "lines"}</span>
          </p>
          <p className="stat-sub num">
            {fmtInt(chars)} {chars === 1 ? "character" : "characters"}
          </p>
        </div>
      </section>

      <section className="card code-card" aria-labelledby="content-title">
        <div className="card-head">
          <h2 id="content-title" className="card-title">
            Content
          </h2>
          <CopyButton text={paste.content} label="Copy text" />
        </div>
        {/* React escapes text children, so pasted HTML is shown as text and never runs. */}
        <pre className="code" tabIndex={0} aria-label="Paste content">
          <code>
            {lines.map((line, i) => (
              <span className="ln" key={i}>
                {line}
              </span>
            ))}
          </code>
        </pre>
      </section>
    </div>
  );
}
