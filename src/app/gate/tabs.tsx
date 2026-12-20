/** Вкладки по шаблону WAI-ARIA: одна остановка Tab, стрелки, Home и End; обе панели всегда в DOM. */
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";

export type TabItem = Readonly<{ id: string; label: string; content: ReactNode }>;

const targetIndex = (key: string, index: number, count: number): number | undefined => {
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : undefined;
};

export function Tabs({ label, items }: Readonly<{ label: string; items: readonly TabItem[] }>) {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent) => {
    const next = targetIndex(event.key, active, items.length);
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-6 border-b-2 border-rule"
      >
        {items.map((item, index) => (
          <button
            key={item.id}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-controls={`panel-${item.id}`}
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => {
              setActive(index);
            }}
            className={`-mb-0.5 min-h-11 cursor-pointer border-b-4 px-1 text-left font-bold ${index === active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item, index) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`panel-${item.id}`}
          aria-labelledby={`tab-${item.id}`}
          hidden={index !== active}
          className="pt-8"
        >
          {item.content}
        </div>
      ))}
    </>
  );
}
