"use client";

import { useEffect, useState } from "react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

type ToastListener = (item: ToastItem) => void;

const listeners = new Set<ToastListener>();
let lastSig = "";
let lastAt = 0;

function emitToast(type: ToastType, message: string) {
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
    message: clean,
  };
  listeners.forEach((listener) => listener(item));
}

export const showToast = {
  success: (message: string) => emitToast("success", message),
  error: (message: string) => emitToast("error", message),
  info: (message: string) => emitToast("info", message),
};

export default function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const handleToast: ToastListener = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      const delay = item.type === "error" ? 5500 : 4000;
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

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[390px] z-[9999] flex flex-col gap-2.5 pointer-events-none"
    >
      {items.map((item) => {
        const isError = item.type === "error";
        const isInfo = item.type === "info";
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
        const label = isError ? "Error" : isInfo ? "Notice" : "Success";
        const icon = isError ? "!" : isInfo ? "i" : "✓";

        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto rounded-[14px] border ${borderTone} bg-white px-3.5 py-3 shadow-[0_18px_40px_-10px_rgba(32,43,36,0.22)] flex items-start gap-3 transition-all duration-200`}
          >
            <span
              className={`w-6 h-6 rounded-full border ${badgeTone} grid place-items-center text-[12px] font-bold shrink-0 mt-0.5`}
              aria-hidden="true"
            >
              {icon}
            </span>
            <div className="flex-1 min-w-0">
              <div
                className={`text-[10.5px] font-bold uppercase tracking-wider ${
                  isError ? "text-[#b91c1c]" : isInfo ? "text-[#9a4d17]" : "text-[#617947]"
                }`}
              >
                {label}
              </div>
              <div className="text-[13px] font-medium text-[#202b24] leading-[1.4] break-words">
                {item.message}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
              aria-label="Dismiss notification"
              className="w-6 h-6 rounded-full text-[#738078] hover:text-[#202b24] hover:bg-[#f4f6f0] grid place-items-center text-[15px] font-bold shrink-0 cursor-pointer transition"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
