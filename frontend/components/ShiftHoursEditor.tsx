"use client";

import { useEffect, useState } from "react";
import { LangCode } from "@/lib/i18n";
import {
  formatShiftsToHours,
  getLocalizedOpenStatusText,
  getShopOpenStatus,
  parseHoursToShifts,
  ShopShifts,
} from "@/lib/shifts";

interface ShiftHoursEditorProps {
  value: string;
  onChange: (nextHours: string) => void;
  lang?: LangCode;
  labels?: {
    title?: string;
    shift1Label?: string;
    shift2Label?: string;
    fromLabel?: string;
    toLabel?: string;
  };
}

export default function ShiftHoursEditor({
  value,
  onChange,
  lang = "en",
  labels,
}: ShiftHoursEditorProps) {
  const [shifts, setShifts] = useState<ShopShifts>(() => parseHoursToShifts(value));

  useEffect(() => {
    const currentFormatted = formatShiftsToHours(shifts);
    if (value && value !== currentFormatted) {
      setShifts(parseHoursToShifts(value));
    }
    // Sync when parent loads another shop's hours string
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function updateShifts(patch: Partial<ShopShifts>) {
    const next: ShopShifts = { ...shifts, ...patch };
    setShifts(next);
    onChange(formatShiftsToHours(next));
  }

  const formatted = formatShiftsToHours(shifts);
  const status = getShopOpenStatus(formatted);
  const localized = status ? getLocalizedOpenStatusText(status, lang) : null;

  const title = labels?.title ?? "Serving Hours (Shifts)";
  const shift1Label = labels?.shift1Label ?? "1st Shift (Compulsory *)";
  const shift2Label = labels?.shift2Label ?? "2nd Shift (Optional)";
  const fromLabel = labels?.fromLabel ?? "From";
  const toLabel = labels?.toLabel ?? "To";

  return (
    <div className="bg-[#f8f9f5] border border-[#e3e8dc] rounded-[12px] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-[#202b24]">{title}</span>
        {status && localized && (
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              status.isOpen
                ? "bg-[#e9f5ec] text-[#1f6a42] border-[#b9dfc4]"
                : "bg-[#fdf1ef] text-[#a73c31] border-[#efc4be]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status.isOpen ? "bg-[#20a153]" : "bg-[#d9483b]"
              }`}
            />
            {localized.statusWord} · {localized.timingNote}
          </span>
        )}
      </div>

      {/* Shift 1 — Compulsory */}
      <div className="bg-white border border-[#e7e9e2] rounded-[10px] p-2.5 space-y-1.5">
        <div className="text-[11.5px] font-bold text-[#286647]">{shift1Label}</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10.5px] text-[#738078] mb-0.5">{fromLabel}</label>
            <input
              type="time"
              required
              value={shifts.shift1Start}
              onChange={(e) => updateShifts({ shift1Start: e.target.value })}
              className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12.5px] bg-white"
            />
          </div>
          <div>
            <label className="block text-[10.5px] text-[#738078] mb-0.5">{toLabel}</label>
            <input
              type="time"
              required
              value={shifts.shift1End}
              onChange={(e) => updateShifts({ shift1End: e.target.value })}
              className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12.5px] bg-white"
            />
          </div>
        </div>
      </div>

      {/* Shift 2 — Optional */}
      <div className="bg-white border border-[#e7e9e2] rounded-[10px] p-2.5 space-y-1.5">
        <label className="flex items-center gap-2 text-[11.5px] font-semibold text-[#202b24] cursor-pointer">
          <input
            type="checkbox"
            checked={shifts.hasShift2}
            onChange={(e) => updateShifts({ hasShift2: e.target.checked })}
            className="accent-[#286647]"
          />
          <span>{shift2Label}</span>
        </label>
        {shifts.hasShift2 && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="block text-[10.5px] text-[#738078] mb-0.5">{fromLabel}</label>
              <input
                type="time"
                value={shifts.shift2Start}
                onChange={(e) => updateShifts({ shift2Start: e.target.value })}
                className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12.5px] bg-white"
              />
            </div>
            <div>
              <label className="block text-[10.5px] text-[#738078] mb-0.5">{toLabel}</label>
              <input
                type="time"
                value={shifts.shift2End}
                onChange={(e) => updateShifts({ shift2End: e.target.value })}
                className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12.5px] bg-white"
              />
            </div>
          </div>
        )}
      </div>

      {formatted && (
        <div className="text-[11px] text-[#536058] font-medium px-0.5">
          {formatted}
        </div>
      )}
    </div>
  );
}
