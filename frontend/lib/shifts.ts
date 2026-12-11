import type { LangCode } from "./i18n";

export interface ShopShifts {
  shift1Start: string;
  shift1End: string;
  hasShift2: boolean;
  shift2Start: string;
  shift2End: string;
}

export interface ParsedShiftRange {
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
}

export interface ShopOpenStatus {
  isOpen: boolean;
  nextTimeLabel: string;
  shifts: ParsedShiftRange[];
}

function parseTimeToMinutes(raw: string): number | null {
  const cleaned = raw.trim().replace(/\./g, ":").toUpperCase();
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3];
  if (Number.isNaN(hour) || Number.isNaN(minute) || minute < 0 || minute > 59) return null;

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "AM") {
      if (hour === 12) hour = 0;
    } else if (meridiem === "PM") {
      if (hour !== 12) hour += 12;
    }
  } else if (hour < 0 || hour > 23) {
    return null;
  }

  return hour * 60 + minute;
}

export function minutesTo24h(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh24 = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  const meridiem = hh24 >= 12 ? "PM" : "AM";
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${hh12}:${String(mm).padStart(2, "0")} ${meridiem}`;
}

export function format24hTo12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  return formatMinutesTo12h(mins);
}

export function extractShiftRanges(hoursStr?: string | null): ParsedShiftRange[] {
  if (!hoursStr || !hoursStr.trim()) return [];
  const parts = hoursStr
    .split(/[·,|&/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const ranges: ParsedShiftRange[] = [];
  for (const part of parts) {
    const sides = part.split(/\s*(?:–|—|-|to)\s*/i);
    if (sides.length < 2) continue;
    const startMin = parseTimeToMinutes(sides[0]);
    const endMin = parseTimeToMinutes(sides[1]);
    if (startMin === null || endMin === null || startMin === endMin) continue;
    ranges.push({
      startMin,
      endMin,
      startLabel: formatMinutesTo12h(startMin),
      endLabel: formatMinutesTo12h(endMin),
    });
  }
  return ranges;
}

export function parseHoursToShifts(hoursStr?: string | null): ShopShifts {
  const ranges = extractShiftRanges(hoursStr);
  const s1 = ranges[0];
  const s2 = ranges[1];
  return {
    shift1Start: s1 ? minutesTo24h(s1.startMin) : "11:30",
    shift1End: s1 ? minutesTo24h(s1.endMin) : "15:00",
    hasShift2: Boolean(s2),
    shift2Start: s2 ? minutesTo24h(s2.startMin) : "19:30",
    shift2End: s2 ? minutesTo24h(s2.endMin) : "22:00",
  };
}

export function formatShiftsToHours(shifts: ShopShifts): string {
  if (!shifts.shift1Start || !shifts.shift1End) return "";
  const first = `${format24hTo12h(shifts.shift1Start)} – ${format24hTo12h(shifts.shift1End)}`;
  if (shifts.hasShift2 && shifts.shift2Start && shifts.shift2End) {
    const second = `${format24hTo12h(shifts.shift2Start)} – ${format24hTo12h(shifts.shift2End)}`;
    return `${first} · ${second}`;
  }
  return first;
}

export function getShopOpenStatus(
  hoursStr?: string | null,
  now: Date = new Date()
): ShopOpenStatus | null {
  const shifts = extractShiftRanges(hoursStr);
  if (shifts.length === 0) return null;

  const nowMin = now.getHours() * 60 + now.getMinutes();

  for (const s of shifts) {
    const isInside =
      s.endMin > s.startMin
        ? nowMin >= s.startMin && nowMin < s.endMin
        : nowMin >= s.startMin || nowMin < s.endMin;
    if (isInside) {
      return {
        isOpen: true,
        nextTimeLabel: s.endLabel,
        shifts,
      };
    }
  }

  // Shop is currently closed — find earliest upcoming opening time
  const sortedByWait = [...shifts].sort((a, b) => {
    const waitA = a.startMin > nowMin ? a.startMin - nowMin : a.startMin + 1440 - nowMin;
    const waitB = b.startMin > nowMin ? b.startMin - nowMin : b.startMin + 1440 - nowMin;
    return waitA - waitB;
  });

  return {
    isOpen: false,
    nextTimeLabel: sortedByWait[0].startLabel,
    shifts,
  };
}

export function getLocalizedOpenStatusText(
  status: ShopOpenStatus,
  lang: LangCode
): { statusWord: string; timingNote: string } {
  if (lang === "mr") {
    return status.isOpen
      ? { statusWord: "उघडे आहे", timingNote: `बंद: ${status.nextTimeLabel}` }
      : { statusWord: "बंद आहे", timingNote: `उघडेल: ${status.nextTimeLabel}` };
  }
  if (lang === "hi") {
    return status.isOpen
      ? { statusWord: "खुला है", timingNote: `बंद: ${status.nextTimeLabel}` }
      : { statusWord: "बंद है", timingNote: `खुलेगा: ${status.nextTimeLabel}` };
  }
  return status.isOpen
    ? { statusWord: "Open", timingNote: `Closes ${status.nextTimeLabel}` }
    : { statusWord: "Closed", timingNote: `Opens ${status.nextTimeLabel}` };
}
