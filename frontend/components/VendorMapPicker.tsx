"use client";

import { useEffect, useRef } from "react";
import type LType from "leaflet";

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
    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap bg-[#286647] text-white shadow-lg border border-white";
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
  const mapRef = useRef<LType.Map | null>(null);
  const markerRef = useRef<LType.Marker | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const onPickRef = useRef(onPickCoords);

  useEffect(() => {
    onPickRef.current = onPickCoords;
  }, [onPickCoords]);

  useEffect(() => {
    let active = true;
    if (!containerRef.current) return;

    (async () => {
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current || mapRef.current) return;

      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 14,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      const icon = L.divIcon({
        className: "khanawal-leaflet-pin",
        html: createVendorPinElement(shopName),
        iconSize: [0, 0],
        iconAnchor: [30, 12],
      });

      const marker = L.marker([lat, lng], { icon }).addTo(map);
      markerRef.current = marker;
      mapRef.current = map;

      map.on("click", (e: LType.LeafletMouseEvent) => {
        const pickedLat = Number(e.latlng.lat.toFixed(6));
        const pickedLng = Number(e.latlng.lng.toFixed(6));
        onPickRef.current(pickedLat, pickedLng);
      });
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const L = leafletRef.current;
    if (!map || !marker || !L) return;

    marker.setLatLng([lat, lng]);
    marker.setIcon(
      L.divIcon({
        className: "khanawal-leaflet-pin",
        html: createVendorPinElement(shopName),
        iconSize: [0, 0],
        iconAnchor: [30, 12],
      })
    );
    map.panTo([lat, lng], { animate: true });
  }, [lat, lng, shopName]);

  return (
    <div
      ref={containerRef}
      title={hint}
      className="h-[190px] w-full rounded-[12px] border border-[#dfe5d9] overflow-hidden cursor-crosshair bg-[#edf0e8]"
    />
  );
}
