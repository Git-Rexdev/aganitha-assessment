"use client";

import { useEffect, useState } from "react";
import { IconCheck, IconCopy } from "./icons";

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  quiet = false,
  className = "",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  quiet?: boolean;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`${quiet ? "text-btn" : "btn"} ${className}`.trim()}
      aria-live="polite"
    >
      {!quiet && (state === "copied" ? <IconCheck /> : <IconCopy />)}
      {state === "copied" ? copiedLabel : state === "failed" ? "Press Ctrl+C" : label}
    </button>
  );
}
