/** Общие элементы: шлагбаум с вердиктом, кнопки, блок кода. */
import type { ButtonHTMLAttributes } from "react";

import type { GateScorecard, Verdict } from "@/shared/contracts/scan";

function Barrier({ open }: Readonly<{ open: boolean }>) {
  const signal = open ? "fill-go" : "fill-stop";
  return (
    <svg viewBox="0 0 320 136" className="block w-full max-w-sm" aria-hidden="true">
      <rect x="0" y="130" width="320" height="3" className="fill-rule" />
      <g className="barrier-arm" style={{ transform: open ? "rotate(-20deg)" : "rotate(0deg)" }}>
        <rect x="28" y="85" width="236" height="14" rx="3" className="fill-sheet" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${String(56 + i * 52)} 85h26l-10 14h-26z`} className={signal} />
        ))}
        <rect
          x="28"
          y="85"
          width="236"
          height="14"
          rx="3"
          className="fill-none stroke-ink"
          strokeWidth="2"
        />
      </g>
      <rect x="14" y="76" width="28" height="56" rx="4" className="fill-ink" />
      <circle cx="28" cy="92" r="6" className={signal} />
    </svg>
  );
}

const VERDICT_TEXT: Readonly<Record<Verdict, string>> = {
  SHIP: "text-go",
  BLOCK: "text-stop",
};

/** Вердикт гейта. До первой проверки шлагбаум опущен, а вердикта нет. */
export function Gate({ card, idle }: Readonly<{ card: GateScorecard | undefined; idle: string }>) {
  return (
    <div>
      <Barrier open={card?.verdict === "SHIP"} />
      <div role="status" className="mt-4">
        {card === undefined ? (
          <p className="max-w-prose text-muted">{idle}</p>
        ) : (
          <>
            <p className={`text-4xl leading-none font-extrabold ${VERDICT_TEXT[card.verdict]}`}>
              {card.verdict}
            </p>
            {card.verdict === "SHIP" && <p className="mt-2">No critical findings.</p>}
            <ul className="mt-2 max-w-prose space-y-1">
              {card.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

export function Button({
  primary = false,
  className = "",
  ...props
}: Readonly<ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }>) {
  const look = primary
    ? "bg-ink text-sheet hover:bg-console"
    : "border-2 border-ink text-ink hover:bg-sheet";
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 cursor-pointer rounded-md px-4 py-2 font-bold disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
    />
  );
}

/** Код прокручивается внутри своего блока, страница по горизонтали — никогда. */
export function CodeBlock({ label, code }: Readonly<{ label: string; code: string }>) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 font-bold">{label}</figcaption>
      <pre
        tabIndex={0}
        aria-label={label}
        className="max-h-80 overflow-auto rounded-md bg-console p-4 font-mono text-sm leading-normal text-console-text"
      >
        {code}
      </pre>
    </figure>
  );
}

export function ErrorNote({ message }: Readonly<{ message: string | undefined }>) {
  return (
    <p role="alert" className={message === undefined ? "sr-only" : "mt-4 font-bold text-stop"}>
      {message}
    </p>
  );
}
