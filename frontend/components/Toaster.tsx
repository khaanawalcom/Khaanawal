"use client";

import { useEffect, useState } from "react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

type ToastListener = (item: ToastItem) => void;

const listeners = new Set<ToastListener>();
let lastSig = "";
let lastAt = 0;

function emitToast(type: ToastType, message: string, title?: string) {
  const clean = String(message || "").trim();
  if (!clean || typeof window === "undefined") return;

  const now = Date.now();
  const sig = `${type}:${clean}`;
  if (sig === lastSig && now - lastAt < 800) return;
  lastSig = sig;
  lastAt = now;

  const item: ToastItem = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    title,
    message: clean,
  };
  listeners.forEach((listener) => listener(item));
}

export const showToast = {
  success: (message: string, title?: string) => emitToast("success", message, title),
  error: (message: string, title?: string) => emitToast("error", message, title),
  info: (message: string, title?: string) => emitToast("info", message, title),
};

export default function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const handleToast: ToastListener = (item) => {
      // Keep the latest message centered cleanly so multiple stacked popups never clutter mid-screen
      setItems((prev) => [...prev.slice(-1), item]);
      const delay = item.type === "error" ? 5000 : 3500;
      const timer = setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== item.id));
        timers.delete(item.id);
      }, delay);
      timers.set(item.id, timer);
    };

    listeners.add(handleToast);
    return () => {
      listeners.delete(handleToast);
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  if (items.length === 0) return null;

  const current = items[items.length - 1];
  const isError = current.type === "error";
  const isInfo = current.type === "info";

  const borderTone = isError
    ? "border-[#e7b9b2]"
    : isInfo
    ? "border-[#f2cca8]"
    : "border-[#c6d3b6]";
  const badgeTone = isError
    ? "bg-[#fdf2f0] text-[#b91c1c] border-[#e7b9b2]"
    : isInfo
    ? "bg-[#fff7ed] text-[#9a4d17] border-[#f2cca8]"
    : "bg-[#edf1e6] text-[#4f6439] border-[#c6d3b6]";
  const btnTone = isError
    ? "bg-[#b91c1c] hover:bg-[#991b1b] text-white"
    : isInfo
    ? "bg-[#9a4d17] hover:bg-[#7c3d12] text-white"
    : "bg-[#617947] hover:bg-[#4f6439] text-white";

  const heading =
    current.title || (isError ? "Something went wrong" : isInfo ? "Notice" : "Thank you!");
  const icon = isError ? "!" : isInfo ? "i" : "✓";

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      onClick={() => setItems([])}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#17221d]/25 backdrop-blur-[1.5px]"
    >
      <div
        key={current.id}
        role="status"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[380px] rounded-[22px] border ${borderTone} bg-white px-6 py-6 shadow-[0_24px_60px_-12px_rgba(20,38,26,0.34)] flex flex-col items-center text-center gap-3`}
      >
        <button
          type="button"
          onClick={() => setItems([])}
          aria-label="Dismiss notification"
          className="absolute top-3 right-3 w-7 h-7 rounded-full text-[#738078] hover:text-[#202b24] hover:bg-[#f4f6f0] grid place-items-center text-[17px] font-bold cursor-pointer transition"
        >
          ×
        </button>

        <span
          className={`w-14 h-14 rounded-full border-2 ${badgeTone} grid place-items-center text-[24px] font-extrabold shadow-xs`}
          aria-hidden="true"
        >
          {icon}
        </span>

        <div className="space-y-1">
          <div
            className={`font-playfair font-bold text-[21px] leading-tight ${
              isError ? "text-[#b91c1c]" : isInfo ? "text-[#9a4d17]" : "text-[#202b24]"
            }`}
          >
            {heading}
          </div>
          <p className="text-[13.5px] font-medium text-[#536058] leading-[1.5] m-0 break-words">
            {current.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setItems([])}
          className={`mt-1 px-7 py-2 rounded-full text-[13px] font-bold cursor-pointer transition shadow-xs ${btnTone}`}
        >
          OK
        </button>
      </div>
    </div>
  );
}
