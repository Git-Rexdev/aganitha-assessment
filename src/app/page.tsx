"use client";

import { useEffect, useRef, useState } from "react";
import { addRecent, titleFrom } from "@/lib/recent";
import { countLines, describeLimits, fmtInt, formatDuration } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { IconExternal } from "@/components/icons";

type Choice<T> = { label: string; value: T };

const TTL_CHOICES: Choice<number | null | "custom">[] = [
  { label: "Never", value: null },
  { label: "10 min", value: 600 },
  { label: "1 hour", value: 3600 },
  { label: "1 day", value: 86400 },
  { label: "1 week", value: 604800 },
  { label: "Custom", value: "custom" },
];

const VIEW_CHOICES: Choice<number | null | "custom">[] = [
  { label: "No limit", value: null },
  { label: "1 view", value: 1 },
  { label: "5 views", value: 5 },
  { label: "10 views", value: 10 },
  { label: "25 views", value: 25 },
  { label: "Custom", value: "custom" },
];

const UNIT_SECONDS = { minutes: 60, hours: 3600, days: 86400 } as const;
type Unit = keyof typeof UNIT_SECONDS;

type Created = { id: string; url: string; ttl: number | null; views: number | null };

function OptionGrid<T>({
  name,
  choices,
  value,
  onChange,
}: {
  name: string;
  choices: Choice<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="options" role="radiogroup" aria-label={name}>
      {choices.map((c) => (
        <button
          key={c.label}
          type="button"
          role="radio"
          aria-checked={c.value === value}
          className="option"
          onClick={() => onChange(c.value)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

const positiveInt = (s: string) => (/^\d+$/.test(s.trim()) && Number(s) >= 1 ? Number(s) : null);

export default function NewPaste() {
  const [content, setContent] = useState("");
  const [ttlChoice, setTtlChoice] = useState<number | null | "custom">(null);
  const [customTtl, setCustomTtl] = useState("30");
  const [customUnit, setCustomUnit] = useState<Unit>("minutes");
  const [viewChoice, setViewChoice] = useState<number | null | "custom">(null);
  const [customViews, setCustomViews] = useState("3");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);

  const customTtlN = positiveInt(customTtl);
  const customViewsN = positiveInt(customViews);
  const ttlSeconds =
    ttlChoice === "custom" ? (customTtlN === null ? null : customTtlN * UNIT_SECONDS[customUnit]) : ttlChoice;
  const maxViews = viewChoice === "custom" ? customViewsN : viewChoice;
  const customInvalid =
    (ttlChoice === "custom" && customTtlN === null) || (viewChoice === "custom" && customViewsN === null);
  const empty = content.trim().length === 0;

  useEffect(() => {
    textRef.current?.focus();
  }, []);

  // On a phone the result panel sits below the editor: bring it into view.
  useEffect(() => {
    if (!created || !window.matchMedia("(max-width: 860px)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [created]);

  async function create() {
    if (busy || created) return;
    if (empty) {
      setError("Add some text first");
      textRef.current?.focus();
      return;
    }
    if (customInvalid) {
      setError("Custom values must be whole numbers of 1 or more");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = { content };
      if (ttlSeconds !== null) body.ttl_seconds = ttlSeconds;
      if (maxViews !== null) body.max_views = maxViews;
      const res = await fetch("/api/pastes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? `Could not create the paste (error ${res.status}). Try again.`);
        return;
      }
      const now = Date.now();
      addRecent({
        id: data.id,
        url: data.url,
        title: titleFrom(content),
        createdAt: now,
        expiresAt: ttlSeconds === null ? null : now + ttlSeconds * 1000,
        maxViews,
      });
      setCreated({ id: data.id, url: data.url, ttl: ttlSeconds, views: maxViews });
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setCreated(null);
    setContent("");
    setError(null);
    requestAnimationFrame(() => textRef.current?.focus());
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      create();
    }
  }

  const chars = content.length;
  const lines = countLines(content);

  return (
    <div className="page">
      <div className="title-row">
        <div>
          <h1>New paste</h1>
          <p className="subline">Paste text, choose how long it lasts, and share the link</p>
        </div>
      </div>

      <div className="create-grid">
        <section className="card editor-card" aria-labelledby="text-label">
          <div className="card-head">
            <label id="text-label" htmlFor="content" className="card-title">
              Text
            </label>
            <span className="card-meta num">
              {fmtInt(chars)} {chars === 1 ? "character" : "characters"} · {fmtInt(lines)}{" "}
              {lines === 1 ? "line" : "lines"}
            </span>
          </div>
          <textarea
            id="content"
            ref={textRef}
            className="editor"
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={onKeyDown}
            readOnly={created !== null}
            spellCheck={false}
            placeholder="Paste text here"
          />
        </section>

        <aside ref={resultRef} className="card settings-card" aria-label={created ? "Your link" : "Expiry settings"}>
          {created ? (
            <div className="done">
              <h2 className="card-title">Link ready</h2>
              <a className="link-box mono" href={created.url} data-testid="paste-url">
                {created.url}
              </a>
              <CopyButton text={created.url} label="Copy link" className="btn-primary btn-block" />
              <p className="lifetime">{describeLimits(created.ttl, created.views)}</p>
              <div className="done-actions">
                <a className="btn" href={created.url}>
                  <IconExternal /> Open paste
                </a>
                <button type="button" className="btn" onClick={startOver}>
                  New paste
                </button>
              </div>
              {created.views !== null && (
                <p className="hint">Opening it yourself uses one of its {created.views === 1 ? "view" : `${created.views} views`}</p>
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                create();
              }}
              onKeyDown={onKeyDown}
            >
              <fieldset className="field">
                <legend className="field-label">Expires after</legend>
                <OptionGrid name="Expires after" choices={TTL_CHOICES} value={ttlChoice} onChange={setTtlChoice} />
                {ttlChoice === "custom" && (
                  <div className="custom-row">
                    <input
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={customTtl}
                      onChange={(e) => setCustomTtl(e.target.value)}
                      aria-label="Custom expiry amount"
                      aria-invalid={customTtlN === null}
                    />
                    <select
                      value={customUnit}
                      onChange={(e) => setCustomUnit(e.target.value as Unit)}
                      aria-label="Custom expiry unit"
                    >
                      <option value="minutes">minutes</option>
                      <option value="hours">hours</option>
                      <option value="days">days</option>
                    </select>
                  </div>
                )}
              </fieldset>

              <fieldset className="field">
                <legend className="field-label">View limit</legend>
                <OptionGrid name="View limit" choices={VIEW_CHOICES} value={viewChoice} onChange={setViewChoice} />
                {viewChoice === "custom" && (
                  <div className="custom-row">
                    <input
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={customViews}
                      onChange={(e) => setCustomViews(e.target.value)}
                      aria-label="Custom view limit"
                      aria-invalid={customViewsN === null}
                    />
                    <span className="unit">views</span>
                  </div>
                )}
              </fieldset>

              <div className="preview" aria-live="polite">
                <p className="lifetime">
                  {customInvalid
                    ? "Enter a whole number of 1 or more"
                    : describeLimits(ttlSeconds, maxViews)}
                </p>
                {ttlSeconds !== null && maxViews !== null && !customInvalid && (
                  <p className="hint">Whichever comes first: {formatDuration(ttlSeconds)} or {maxViews === 1 ? "1 view" : `${maxViews} views`}</p>
                )}
              </div>

              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? "Creating link…" : "Create link"}
              </button>
              <p className="hint center kbd-hint">
                or press <kbd>Ctrl</kbd> + <kbd>Enter</kbd>
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
