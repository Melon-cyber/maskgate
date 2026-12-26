"use client";
/** Копирует текст в буфер; итог объявляется вежливо, чтобы скринридер его прочитал. */
import { useState } from "react";

import { Button } from "./ui";

type CopyState = "idle" | "copied" | "failed";

const LABELS: Readonly<Record<CopyState, string>> = {
  idle: "",
  copied: "Copied.",
  failed: "Copy failed. Select the text and copy it by hand.",
};

export function CopyButton({ text, label }: Readonly<{ text: string; label: string }>) {
  const [state, setState] = useState<CopyState>("idle");
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => {
        setState("copied");
      },
      () => {
        setState("failed");
      },
    );
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <Button onClick={copy}>{label}</Button>
      <span role="status" className="text-sm">
        {LABELS[state]}
      </span>
    </div>
  );
}
