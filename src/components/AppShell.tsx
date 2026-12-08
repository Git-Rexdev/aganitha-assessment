"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { clearRecent, onRecentChange, readRecent, type RecentPaste } from "@/lib/recent";
import { formatTimeLeft } from "@/lib/format";
import { CopyButton } from "./CopyButton";
import { IconMenu, IconPlus, IconX } from "./icons";

const EMPTY: RecentPaste[] = [];
let cache: { raw: string; list: RecentPaste[] } = { raw: "", list: EMPTY };

function snapshot(): RecentPaste[] {
  const list = readRecent();
  const raw = JSON.stringify(list);
  if (raw !== cache.raw) cache = { raw, list };
  return cache.list;
}

function useRecent() {
  return useSyncExternalStore(onRecentChange, snapshot, () => EMPTY);
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function RecentRow({ p, now }: { p: RecentPaste; now: number }) {
  const expired = p.expiresAt !== null && now >= p.expiresAt;
  const meta: string[] = [];
  if (expired) meta.push("Expired");
  else if (p.expiresAt !== null) meta.push(`${formatTimeLeft(p.expiresAt - now)} left`);
  else meta.push("No time limit");
  if (p.maxViews !== null) meta.push(p.maxViews === 1 ? "Opens once" : `${p.maxViews} views max`);

  return (
    <li className={expired ? "recent-row is-expired" : "recent-row"}>
      <a href={`/p/${p.id}`} className="recent-link" title={p.title}>
        <span className="recent-title">{p.title}</span>
        <span className="recent-meta">{meta.join(" · ")}</span>
      </a>
      {!expired && <CopyButton text={p.url} label="Copy" copiedLabel="Copied" quiet />}
    </li>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const recent = useRecent();
  const now = useNow(30_000);
  const path = usePathname();

  return (
    <nav className="side" aria-label="Pastes">
      <a href="/" className={path === "/" ? "side-new is-active" : "side-new"} onClick={onNavigate}>
        <IconPlus /> New paste
      </a>

      <div className="side-section">
        <div className="side-head">
          <h2>Recent on this device</h2>
          {recent.length > 0 && (
            <button type="button" className="text-btn" onClick={clearRecent}>
              Clear
            </button>
          )}
        </div>
        {now === null ? null : recent.length === 0 ? (
          <p className="side-empty">
            Links you create in this browser are listed here, so you can copy them again
          </p>
        ) : (
          <ul className="recent">
            {recent.map((p) => (
              <RecentRow key={p.id} p={p} now={now} />
            ))}
          </ul>
        )}
        {recent.some((p) => p.maxViews !== null) && (
          <p className="side-note">Opening a paste with a view limit uses one of its views</p>
        )}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="frame">
      <header className="topbar">
        <a href="/" className="wordmark" aria-label="Pastebin-Lite, new paste">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <rect x="3" y="1.5" width="12" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6 6h6M6 9h6M6 12h3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Pastebin-Lite
        </a>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(true)}
        >
          <IconMenu /> <span>Recent</span>
        </button>
      </header>

      <aside className="sidebar">
        <Sidebar />
      </aside>

      <div className="sheet">{children}</div>

      {open && (
        <div className="menu-sheet" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="menu-sheet-bar">
            <span className="wordmark">Pastebin-Lite</span>
            <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}>
              <IconX />
            </button>
          </div>
          <Sidebar onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
