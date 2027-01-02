"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

export interface PlacePrediction {
  placeId: string;
  mainText: string;
  secondaryText: string;
  description: string;
}

export interface SelectedPlaceResult {
  placeId: string;
  label: string;
  formattedAddress: string;
  lat: number;
  lng: number;
}

interface PlacesAutocompleteDropdownProps {
  query: string;
  biasLat?: number | null;
  biasLng?: number | null;
  isFocused: boolean;
  onSelectPlace: (place: SelectedPlaceResult) => void;
  onClose?: () => void;
}

export default function PlacesAutocompleteDropdown({
  query,
  biasLat,
  biasLng,
  isFocused,
  onSelectPlace,
  onClose,
}: PlacesAutocompleteDropdownProps) {
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const suppressedValueRef = useRef<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isFocused || trimmed.length < 2) {
      setPredictions([]);
      setLoading(false);
      return;
    }

    if (suppressedValueRef.current && suppressedValueRef.current === trimmed) {
      setPredictions([]);
      return;
    }
    suppressedValueRef.current = null;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ input: trimmed });
        if (typeof biasLat === "number" && Number.isFinite(biasLat) && typeof biasLng === "number" && Number.isFinite(biasLng)) {
          params.set("lat", String(biasLat));
          params.set("lng", String(biasLng));
        }
        const data = await apiFetch<{ predictions?: PlacePrediction[] }>(
          `/api/khanawals/places-autocomplete?${params.toString()}`
        );
        if (!cancelled) {
          setPredictions(Array.isArray(data?.predictions) ? data.predictions : []);
        }
      } catch {
        if (!cancelled) setPredictions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, biasLat, biasLng, isFocused]);

  async function handleSelect(item: PlacePrediction) {
    setResolvingId(item.placeId);
    try {
      const data = await apiFetch<{ place?: SelectedPlaceResult }>(
        `/api/khanawals/place-details?placeId=${encodeURIComponent(item.placeId)}`
      );
      if (data?.place) {
        suppressedValueRef.current = data.place.label.trim();
        setPredictions([]);
        onSelectPlace(data.place);
        onClose?.();
      }
    } catch {
      // If details lookup fails silently, keep input usable
    } finally {
      setResolvingId(null);
    }
  }

  if (!isFocused || query.trim().length < 2 || (!loading && predictions.length === 0)) {
    return null;
  }

  return (
    <div
      role="listbox"
      aria-label="Place suggestions"
      className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-[14px] border border-[#dce3d5] bg-white shadow-[0_14px_34px_-10px_rgba(32,43,36,0.2)] overflow-hidden"
    >
      {loading && predictions.length === 0 ? (
        <div className="px-3.5 py-2.5 text-[12px] text-[#738078]">Searching places...</div>
      ) : (
        <ul className="m-0 p-1 list-none divide-y divide-[#f1f4ec] max-h-[260px] overflow-y-auto">
          {predictions.map((item) => (
            <li key={item.placeId}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  void handleSelect(item);
                }}
                onClick={() => void handleSelect(item)}
                disabled={resolvingId === item.placeId}
                className="w-full text-left px-3 py-2.5 hover:bg-[#f4f7ef] rounded-[10px] flex items-start gap-2.5 cursor-pointer transition disabled:opacity-60"
              >
                <span className="mt-0.5 w-5 h-5 rounded-full bg-[#edf1e6] text-[#617947] grid place-items-center shrink-0">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-3 h-3"
                    aria-hidden="true"
                  >
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-[#202b24] truncate">
                    {item.mainText}
                  </span>
                  {item.secondaryText && (
                    <span className="block text-[11px] text-[#738078] truncate">
                      {item.secondaryText}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
