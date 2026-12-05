"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdCampaign } from "@/lib/types";
import { LangCode, TRANSLATIONS } from "@/lib/i18n";

export type MealFilterType = "all" | "veg" | "nonveg";

interface AdCarouselProps {
  ads: AdCampaign[];
  city: string;
  lang: LangCode;
  mealFilter: MealFilterType;
  loading?: boolean;
  onSelectKhanawal: (slug: string) => void;
  onOpenEnroll: () => void;
}

interface SlideItem {
  id: string;
  badge: string;
  line1: string;
  line2: string;
  line3: string;
  image: string;
  isCutout: boolean;
  ctaLabel: string;
  khanawalSlug?: string;
}

function matchesMealType(ad: AdCampaign, filter: MealFilterType): boolean {
  if (filter === "all") return true;
  if (ad.mealType && ad.mealType !== "all") {
    return ad.mealType === filter;
  }
  const typeLabel = ad.khanawal?.typeLabel || "";
  if (!typeLabel) return true;
  const lower = typeLabel.toLowerCase();
  if (filter === "veg") return !lower.startsWith("non-veg");
  return lower.includes("non-veg");
}

function splitFallbackHeadline(headline: string, subtext: string): {
  line1: string;
  line2: string;
  line3: string;
} {
  const words = headline.trim().split(/\s+/);
  if (words.length >= 4) {
    const mid = Math.ceil(words.length / 2);
    return {
      line1: words.slice(0, mid).join(" "),
      line2: words.slice(mid).join(" "),
      line3: subtext.split("•")[0].trim() || subtext,
    };
  }
  return {
    line1: headline,
    line2: subtext.split("•")[0].trim() || "Authentic home kitchen",
    line3: "Freshly prepared when you arrive.",
  };
}

export default function AdCarousel({
  ads,
  city,
  lang,
  mealFilter,
  loading = false,
  onSelectKhanawal,
  onOpenEnroll,
}: AdCarouselProps) {
  const t = TRANSLATIONS[lang];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slides: SlideItem[] = useMemo(() => {
    const filteredAds = ads.filter((ad) => matchesMealType(ad, mealFilter));
    const effectiveAds = filteredAds.length > 0 ? filteredAds : ads;

    return effectiveAds.map((ad) => {
      let trMap: Record<string, { badge?: string; headline?: string; line2?: string; subtext?: string; ctaLabel?: string }> = {};
      if (ad.translationsJson) {
        try {
          trMap = JSON.parse(ad.translationsJson);
        } catch {
          trMap = {};
        }
      }
      const tr = lang !== "en" ? trMap[lang] || {} : {};

      const headlineText = tr.headline?.trim() || ad.headline;
      const line2Text = tr.line2?.trim() || ad.line2;
      const subtextText = tr.subtext?.trim() || ad.subtext;

      const hasExplicitLines = Boolean(line2Text?.trim());
      const split = hasExplicitLines
        ? {
            line1: headlineText,
            line2: line2Text,
            line3: subtextText,
          }
        : splitFallbackHeadline(headlineText, subtextText || "");

      const targetSlug = ad.ctaType === "KHANAWAL" ? ad.khanawal?.slug : undefined;
      const fallbackCta = targetSlug
        ? `${t.visitPrefix} ${ad.khanawal?.name || "Khanaval"}`
        : t.listYourKhanawal;

      let ctaText = tr.ctaLabel?.trim() || ad.ctaLabel?.trim() || fallbackCta;
      if (lang !== "en" && !tr.ctaLabel?.trim()) {
        if (ad.ctaType === "ENROLL") {
          ctaText = t.listYourKhanawal;
        } else if (ctaText.toLowerCase().startsWith("visit ")) {
          ctaText = `${t.visitPrefix} ${ctaText.slice(6).trim()}`;
        }
      }

      let badgeText = tr.badge?.trim() || ad.badge?.trim() || `${t.featuredKitchen} · ${ad.city === "All" ? city : ad.city}`;
      if (lang !== "en" && !tr.badge?.trim()) {
        badgeText = badgeText
          .replace(/Featured Homely Kitchen/gi, t.featuredHomelyKitchen)
          .replace(/Featured Kitchen/gi, t.featuredKitchen);
      }

      return {
        id: ad.id,
        badge: badgeText,
        line1: split.line1,
        line2: split.line2,
        line3: split.line3,
        image: ad.imageUrl?.trim() || ad.khanawal?.coverImage || "/images/carousel-veg-thali.jpg",
        isCutout: Boolean(ad.isCutout),
        ctaLabel: ctaText,
        khanawalSlug: targetSlug,
      };
    });
  }, [ads, city, lang, mealFilter, t]);

  const goNext = useCallback(() => {
    setIndex((prev) => (slides.length > 0 ? (prev + 1) % slides.length : 0));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setIndex((prev) => (slides.length > 0 ? (prev - 1 + slides.length) % slides.length : 0));
  }, [slides.length]);

  useEffect(() => {
    setIndex(0);
  }, [slides.length, mealFilter]);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(goNext, 3500);
    return () => clearInterval(timer);
  }, [slides.length, paused, goNext]);

  if (slides.length === 0) {
    if (loading) {
      return (
        <section
          aria-label="Loading featured carousel"
          className="w-full bg-white border-b border-[#e6ece2] min-h-[300px] sm:min-h-[340px] flex items-center justify-center text-[13px] text-[#738078]"
        >
          Loading spotlight slides...
        </section>
      );
    }
    return null;
  }

  const safeIndex = index % slides.length;
  const slide = slides[safeIndex] || slides[0];

  function handleSlideAction(item: SlideItem) {
    if (item.khanawalSlug) {
      onSelectKhanawal(item.khanawalSlug);
    } else {
      onOpenEnroll();
    }
  }

  return (
    <section
      aria-label="Featured Khanaval Advertisements"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 45) {
          if (delta < 0) goNext();
          else goPrev();
        }
        touchStartX.current = null;
      }}
      className="relative w-full bg-white border-b border-[#e6ece2] overflow-hidden min-h-[300px] sm:min-h-[340px]"
    >
      {/* Faint decorative kitchen pot & cloche watermark doodles */}
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        className="pointer-events-none absolute top-7 left-7 w-14 h-14 text-[#2aa153] opacity-[0.07] -rotate-12"
      >
        <path d="M16 24h32v20a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V24Z" />
        <path d="M12 24h40M26 16h12M10 30h6M48 30h6" strokeLinecap="round" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        className="pointer-events-none hidden md:block absolute bottom-12 left-[45%] w-16 h-16 text-[#2aa153] opacity-[0.07] rotate-12"
      >
        <path d="M12 42h40M16 42a16 16 0 0 1 32 0M32 20v6" strokeLinecap="round" />
      </svg>

      {/* Main Slide Layout: Circular Dish on Left, Pill-Stacked Headline on Right */}
      <div
        key={`${slide.id}-${safeIndex}`}
        className="w-full px-3 sm:px-5 grid grid-cols-1 md:grid-cols-[0.88fr_1.12fr] items-center gap-4 md:gap-8 pt-6 pb-20 md:py-8 relative z-[1]"
      >
        {/* Left Side: Crisp Circular Food Platter */}
        <div className="flex items-center justify-center">
          <div
            style={{ animationDelay: "60ms" }}
            className="animate-slide-left flex items-center justify-center"
          >
            {slide.isCutout ? (
              <img
                src={slide.image}
                alt={`${slide.line1} ${slide.line2}`}
                className="w-[210px] h-[210px] sm:w-[255px] sm:h-[255px] lg:w-[290px] lg:h-[290px] object-contain mix-blend-multiply brightness-[1.03] contrast-[1.03] [mask-image:radial-gradient(circle,black_60%,transparent_72%)] select-none"
              />
            ) : (
                  <div className="w-[195px] h-[195px] sm:w-[235px] sm:h-[235px] lg:w-[260px] lg:h-[260px] rounded-full overflow-hidden ring-[7px] ring-[#eef7f0] shadow-[0_20px_42px_-10px_rgba(21,94,44,0.22)] bg-[#f4f8f4]">
                    <img
                      src={slide.image}
                      alt={`${slide.line1} ${slide.line2}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right Side: Tilted Mint & Deep Green Pill Stacked Copy */}
            <div className="flex flex-col items-start justify-center min-w-0">
              <div
                style={{ animationDelay: "0ms" }}
                className="animate-slide-right inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[1.4px] text-[#286647] mb-3"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#286647]" />
                <span>{slide.badge}</span>
              </div>

              <div className="flex flex-col items-start gap-1.5 sm:gap-2 max-w-full">
                <span
                  style={{ animationDelay: "120ms" }}
                  className="animate-slide-right inline-block bg-[#eaf8ec] text-[#17211a] font-bold px-4 sm:px-5 py-1.5 sm:py-2 rounded-[14px] -rotate-[0.7deg] text-[17px] sm:text-[23px] lg:text-[26px] leading-[1.2] tracking-[-0.35px] shadow-[0_2px_10px_rgba(21,94,44,0.04)]"
                >
                  {slide.line1}
                </span>

                <div
                  style={{ animationDelay: "240ms" }}
                  className="animate-slide-right relative inline-block my-0.5 max-w-full"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-[3px] rounded-[18px] border border-[#155e2c]/45 rotate-[0.9deg]"
                  />
                  <span className="relative block bg-[#155e2c] text-white font-bold px-5 sm:px-7 py-2 sm:py-3 rounded-[16px] text-[18px] sm:text-[25px] lg:text-[29px] leading-[1.18] tracking-[-0.45px] shadow-[0_14px_28px_-10px_rgba(21,94,44,0.42)]">
                    {slide.line2}
                  </span>
                </div>

                <span
                  style={{ animationDelay: "360ms" }}
                  className="animate-slide-right inline-block bg-[#eaf8ec] text-[#17211a] font-bold px-4 sm:px-5 py-1.5 sm:py-2 rounded-[14px] -rotate-[0.4deg] text-[17px] sm:text-[23px] lg:text-[26px] leading-[1.2] tracking-[-0.35px] shadow-[0_2px_10px_rgba(21,94,44,0.04)]"
                >
                  {slide.line3}
                </span>
              </div>

              <div
                style={{ animationDelay: "460ms" }}
                className="animate-slide-right mt-4"
              >
                <button
                  type="button"
                  onClick={() => handleSlideAction(slide)}
                  className="group inline-flex items-center gap-2 bg-[#f5faf6] hover:bg-[#155e2c] border border-[#cfe2d3] hover:border-[#155e2c] text-[#155e2c] hover:text-white rounded-full px-4 py-2 text-[12.5px] sm:text-[13px] font-semibold cursor-pointer transition shadow-xs"
                >
                  <span>{slide.ctaLabel}</span>
                  <span className="transition-transform group-hover:translate-x-1">→</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom-Right Curved Green Wave with Dots & Arrows */}
          {slides.length > 1 && (
            <div className="absolute bottom-0 right-0 z-10 bg-gradient-to-tr from-[#137c39] to-[#1aa24d] rounded-tl-[96px] sm:rounded-tl-[150px] pl-10 sm:pl-16 pr-5 sm:pr-8 pt-4 sm:pt-5 pb-3.5 sm:pb-4 flex items-center gap-4 sm:gap-6 shadow-[0_-8px_24px_rgba(20,131,61,0.18)]">
              <div className="flex items-center gap-2" role="tablist" aria-label="Carousel slides">
                {slides.map((s, i) => {
                  const active = i === safeIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Go to slide ${i + 1}`}
                      onClick={() => setIndex(i)}
                      className={`h-2 sm:h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                        active
                          ? "w-8 sm:w-11 bg-white"
                          : "w-2 sm:w-2.5 bg-white/45 hover:bg-white/80"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={goPrev}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-white/60 text-white hover:bg-white/15 grid place-items-center transition cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={goNext}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-white/60 text-white hover:bg-white/15 grid place-items-center transition cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
              </div>
            </div>
          )}
    </section>
  );
}
