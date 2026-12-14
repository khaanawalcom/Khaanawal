"use client";

import { useEffect, useMemo, useState } from "react";
import SmartVideoPlayer from "@/components/SmartVideoPlayer";
import { isVideoMediaUrl } from "@/lib/media";
import { Review } from "@/lib/types";

interface MediaItem {
  type: "image" | "video";
  src: string;
  caption?: string;
}

interface KitchenMediaCarouselProps {
  name: string;
  typeLabel: string;
  kind: string;
  coverImage: string;
  photosJson?: string;
  reviews?: Review[];
}

export default function KitchenMediaCarousel({
  name,
  typeLabel,
  kind,
  coverImage,
  photosJson,
  reviews = [],
}: KitchenMediaCarouselProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const items: MediaItem[] = useMemo(() => {
    const list: MediaItem[] = [];
    const seen = new Set<string>();

    const pushItem = (src: string, type?: "image" | "video", caption?: string) => {
      const clean = (src || "").trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push({
        type: type || (isVideoMediaUrl(clean) ? "video" : "image"),
        src: clean,
        caption,
      });
    };

    pushItem(coverImage, undefined, "Kitchen Cover");

    try {
      const parsed = JSON.parse(photosJson || "[]");
      if (Array.isArray(parsed)) {
        for (const p of parsed) {
          if (typeof p === "string") pushItem(p);
        }
      }
    } catch {
      // Ignore malformed JSON
    }

    for (const rev of reviews) {
      if (rev.videoUrl) {
        pushItem(rev.videoUrl, "video", `Kitchen Video · ${rev.authorName}`);
      }
    }

    return list;
  }, [coverImage, photosJson, reviews]);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [items.length, index]);

  const current = items[index] || items[0];

  useEffect(() => {
    if (items.length <= 1 || paused || current?.type === "video") return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [items.length, paused, current?.type]);

  if (!current) return null;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="h-[300px] lg:h-[380px] relative bg-[#d8e4d1] overflow-hidden select-none"
    >
      {current.type === "video" ? (
        <SmartVideoPlayer
          src={current.src}
          title={current.caption || name}
          className="w-full h-full"
        />
      ) : (
        <img
          key={current.src}
          src={current.src}
          alt={current.caption || name}
          className="w-full h-full object-cover transition-opacity duration-500"
        />
      )}

      {/* Top Left Meal Type Badge */}
      <span
        className={`absolute top-4 left-4 z-10 rounded-full bg-white/95 backdrop-blur-xs px-3.5 py-1.5 text-[12px] font-bold shadow-sm ${
          kind === "nonveg" ? "text-[#b9493f]" : "text-[#286647]"
        }`}
      >
        {typeLabel}
      </span>

      {/* Top Right Media Counter Badge */}
      {items.length > 1 && (
        <span className="absolute top-4 right-4 z-10 rounded-full bg-[#1b2620]/75 backdrop-blur-xs text-white px-3 py-1 text-[11px] font-semibold">
          {current.type === "video" ? "🎥 Video" : "📷 Photo"} · {index + 1}/{items.length}
        </span>
      )}

      {/* Prev / Next Arrows */}
      {items.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous kitchen media"
            onClick={() => setIndex((prev) => (prev - 1 + items.length) % items.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/85 hover:bg-white backdrop-blur-md text-[#202b24] shadow-md grid place-items-center cursor-pointer transition hover:scale-105"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next kitchen media"
            onClick={() => setIndex((prev) => (prev + 1) % items.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/85 hover:bg-white backdrop-blur-md text-[#202b24] shadow-md grid place-items-center cursor-pointer transition hover:scale-105"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </>
      )}

      {/* Bottom Dots & Caption inside Carousel (lifted slightly on videos so player controls remain clickable) */}
      {items.length > 1 && (
        <div
          className={`absolute left-4 right-4 z-10 flex items-center justify-between gap-2 pointer-events-none ${
            current.type === "video" ? "bottom-12" : "bottom-3"
          }`}
        >
          {current.caption ? (
            <span className="bg-white/90 backdrop-blur-md text-[#202b24] text-[11px] font-semibold px-3 py-1 rounded-full shadow-xs">
              {current.caption}
            </span>
          ) : (
            <span />
          )}

          <div className="pointer-events-auto flex items-center gap-1.5 bg-[#1b2620]/60 backdrop-blur-md px-2.5 py-1.5 rounded-full">
            {items.map((item, i) => (
              <button
                key={`${item.src.slice(0, 24)}-${i}`}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === index ? "w-5 bg-white" : "w-2 bg-white/55 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
