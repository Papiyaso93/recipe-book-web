"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/icons";

export function Toast({
  message,
  duration = 2000,
  onHide,
  actionLabel,
  onAction,
}: {
  message: string | null;
  duration?: number;
  onHide: () => void;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setLeaving(false);
    if (!message) return;
    const timer = setTimeout(() => setLeaving(true), duration);
    return () => clearTimeout(timer);
  }, [message, duration]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onHide, 250);
    return () => clearTimeout(timer);
  }, [leaving, onHide]);

  if (!message) return null;

  return (
    <div
      key={message}
      className={`pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center ${leaving ? "animate-toast-out" : "animate-toast-in"}`}
    >
      <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-accent-tint px-5 py-3 text-sm font-medium text-white shadow-lg">
        <CheckIcon className="h-4 w-4" />
        {message}
        {actionLabel && onAction && (
          <button
            onClick={() => {
              onAction();
              setLeaving(true);
            }}
            className="ml-1 font-semibold underline"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
