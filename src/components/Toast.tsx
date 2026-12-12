"use client";

import { useEffect } from "react";
import { CheckIcon } from "@/components/icons";

export function Toast({
  message,
  duration = 2000,
  onHide,
}: {
  message: string | null;
  duration?: number;
  onHide: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onHide, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onHide]);

  if (!message) return null;

  return (
    <div
      key={message}
      className="animate-toast-in pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center"
    >
      <div className="flex items-center gap-2 rounded-full bg-accent-tint px-5 py-3 text-sm font-medium text-white shadow-lg">
        <CheckIcon className="h-4 w-4" />
        {message}
      </div>
    </div>
  );
}
