"use client";

import { useEffect, useState } from "react";

/** Absolute time in the reader's own timezone; UTC until the browser takes over. */
export function LocalTime({ ms }: { ms: number }) {
  const [text, setText] = useState(() => utc(ms));
  useEffect(() => {
    const d = new Date(ms);
    const sameDay = d.toDateString() === new Date().toDateString();
    setText(
      d.toLocaleString(undefined, {
        ...(sameDay ? {} : { day: "numeric", month: "short" }),
        hour: "numeric",
        minute: "2-digit",
      }) + (sameDay ? " today" : ""),
    );
  }, [ms]);
  return <time dateTime={new Date(ms).toISOString()}>{text}</time>;
}

function utc(ms: number) {
  return new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
