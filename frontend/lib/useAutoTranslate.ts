"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { LangCode } from "@/lib/i18n";

const clientTranslationCache = new Map<string, string>();

export function useAutoTranslate(lang: LangCode, texts: Array<string | null | undefined>) {
  const [, setTick] = useState(0);

  const normalized = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const t of texts) {
      const clean = String(t || "").trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
    return out;
  }, [texts]);

  const signature = `${lang}::${normalized.join("\u0001")}`;

  useEffect(() => {
    if (lang === "en" || normalized.length === 0) return;

    const missing = normalized.filter((t) => !clientTranslationCache.has(`${lang}::${t}`));
    if (missing.length === 0) return;

    let cancelled = false;
    apiFetch<{ translations: Record<string, string> }>("/api/translate/batch", {
      method: "POST",
      body: JSON.stringify({ targetLang: lang, texts: missing }),
    })
      .then((res) => {
        if (cancelled || !res?.translations) return;
        for (const [orig, translated] of Object.entries(res.translations)) {
          clientTranslationCache.set(`${lang}::${orig}`, translated || orig);
        }
        setTick((n) => n + 1);
      })
      .catch(() => {
        // Keep original text if offline
      });

    return () => {
      cancelled = true;
    };
  }, [lang, normalized, signature]);

  return function tr(value: string | null | undefined): string {
    const clean = String(value || "").trim();
    if (!clean || lang === "en") return clean;
    return clientTranslationCache.get(`${lang}::${clean}`) || clean;
  };
}
