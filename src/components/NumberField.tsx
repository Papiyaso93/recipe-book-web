"use client";

import { useState } from "react";

export function NumberField({
  value,
  onChange,
  min = 0,
  step,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  step?: string;
  className?: string;
}) {
  const [text, setText] = useState(String(value));
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    setText(String(value));
  }

  function commit() {
    const parsed = Number(text);
    const next = Number.isFinite(parsed) ? Math.max(min, parsed) : min;
    setText(String(next));
    onChange(next);
  }

  return (
    <input
      type="number"
      min={min}
      step={step}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onWheel={(e) => e.currentTarget.blur()}
      onBlur={commit}
      className={
        className ??
        "w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent"
      }
    />
  );
}
