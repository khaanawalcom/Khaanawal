"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from "react";
import {
  createHtmlMapOverlay,
  HtmlOverlayHandle,
  loadGoogleMaps,
  subscribeGoogleMapsAuthError,
} from "@/lib/googleMaps";
import PlacesAutocompleteDropdown from "@/components/PlacesAutocompleteDropdown";

interface VendorMapPickerProps {
  lat: number;
  lng: number;
  shopName: string;
  hint?: string;
  onPickCoords: (lat: number, lng: number) => void;
}

function createVendorPinElement(shopName: string): HTMLElement {
  const pill = document.createElement("div");
  pill.className =
    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap bg-[#617947] text-white shadow-lg border border-white";
  pill.textContent = `● ${shopName}`;
  return pill;
}

export default function VendorMapPicker({
  lat,
  lng,
  shopName,
  hint,
  onPickCoords,
}: VendorMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gmapsRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<HtmlOverlayHandle | null>(null);
  const onPickRef = useRef(onPickCoords);
  const initialRef = useRef({ lat, lng, shopName });
  const [mapError, setMapError] = useState<string | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeFocused, setPlaceFocused] = useState(false);

  useEffect(() => {
    return subscribeGoogleMapsAuthError((errMsg) => setMapError(errMsg));
  }, []);

  useEffect(() => {
    onPickRef.current = onPickCoords;
  }, [onPickCoords]);

  useEffect(() => {
    let active = true;
    let clickListener: any = null;

    (async () => {
      try {
        const gmaps = await loadGoogleMaps();
        if (!active || !containerRef.current || mapRef.current) return;

        gmapsRef.current = gmaps;
        const init = initialRef.current;
        const center = { lat: Number(init.lat) || 18.5074, lng: Number(init.lng) || 73.8077 };
        const map = new gmaps.Map(containerRef.current, {
          center,
          zoom: 15,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
        });

        const overlay = createHtmlMapOverlay(
          gmaps,
          map,
          center,
          createVendorPinElement(init.shopName),
          { zIndex: 20 }
        );

        clickListener = map.addListener("click", (e: any) => {
          const pickedLat = Number(e?.latLng?.lat?.().toFixed(6));
          const pickedLng = Number(e?.latLng?.lng?.().toFixed(6));
          if (Number.isFinite(pickedLat) && Number.isFinite(pickedLng)) {
            onPickRef.current(pickedLat, pickedLng);
          }
        });

        mapRef.current = map;
        markerRef.current = overlay;
        setMapError(null);
      } catch (err: unknown) {
        if (!active) return;
        setMapError(
          err instanceof Error
            ? err.message
            : "Google Maps could not be loaded. Check NEXT_PUBLIC_GOOGLE_MAPS_API_KEY."
        );
      }
    })();

    return () => {
      active = false;
      if (clickListener && gmapsRef.current?.event) {
        gmapsRef.current.event.removeListener(clickListener);
      }
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    const nextPos = { lat: Number(lat) || 18.5074, lng: Number(lng) || 73.8077 };
    marker.setPosition(nextPos);
    marker.setContent(createVendorPinElement(shopName));
    map.panTo(nextPos);
  }, [lat, lng, shopName]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <input
          type="text"
          value={placeQuery}
          onFocus={() => setPlaceFocused(true)}
          onBlur={() => setTimeout(() => setPlaceFocused(false), 150)}
          onChange={(e) => {
            setPlaceQuery(e.target.value);
            setPlaceFocused(true);
          }}
          placeholder="Search shop area, street or landmark (Google Places)..."
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
            if (e.key === "Escape") setPlaceFocused(false);
          }}
          className="w-full p-2 border border-[#dfe5d9] rounded-[9px] text-[12px] bg-white outline-none focus:border-[#617947]"
        />
        <PlacesAutocompleteDropdown
          query={placeQuery}
          biasLat={Number(lat) || undefined}
          biasLng={Number(lng) || undefined}
          isFocused={placeFocused}
          onClose={() => setPlaceFocused(false)}
          onSelectPlace={(place) => {
            setPlaceQuery(place.label);
            setPlaceFocused(false);
            if (mapRef.current) {
              mapRef.current.panTo({ lat: place.lat, lng: place.lng });
              mapRef.current.setZoom(16);
            }
            onPickRef.current(place.lat, place.lng);
          }}
        />
      </div>
      {mapError ? (
        <div
          key="vendor-gmaps-fallback"
          className="h-[190px] w-full rounded-[12px] border border-[#e7d9b8] bg-[#fffaf0] p-4 flex flex-col items-center justify-center text-center gap-1.5 text-[12px] text-[#7a5418]"
        >
          <b>Manual Coordinates &amp; GPS Ready</b>
          <span>{mapError}</span>
          <span className="text-[11px] text-[#9b7433]">
            Current coordinates: {Number(lat).toFixed(4)}, {Number(lng).toFixed(4)}
          </span>
        </div>
      ) : (
        <div
          key="vendor-gmaps-canvas"
          ref={containerRef}
          title={hint}
          className="h-[190px] w-full rounded-[12px] border border-[#dfe5d9] overflow-hidden cursor-crosshair bg-[#edf0e8]"
        />
      )}
    </div>
  );
}
