"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type LType from "leaflet";
import { getShopOpenStatus } from "@/lib/shifts";
import { Khanawal } from "@/lib/types";

interface KhanawalLiveMapProps {
  khanawals: Khanawal[];
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  fallbackApplied?: boolean;
  isLiveGps: boolean;
  isPinnedLocation: boolean;
  locationLabel: string;
  hoveredId: string | null;
  focusRequest?: { id: string; seq: number } | null;
  onHover: (id: string | null) => void;
  onSelectKhanawal: (slug: string) => void;
  onDropLocation: (lat: number, lng: number) => void;
  onRequestLiveLocation: () => void;
  onStopLiveLocation: () => void;
}

function createPinElement(k: Khanawal, isHovered: boolean): HTMLElement {
  const pill = document.createElement("div");
  pill.className = isHovered
    ? "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold whitespace-nowrap bg-[#617947] text-white border border-[#617947] shadow-xl scale-105 transition cursor-pointer"
    : "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold whitespace-nowrap bg-white/95 text-[#202b24] border border-[#dfe5d9] shadow-md hover:scale-105 transition cursor-pointer";

  const dot = document.createElement("span");
  dot.textContent = "●";
  if (isHovered) {
    dot.style.color = "#ffffff";
  } else if (k.kind === "nonveg") {
    dot.style.color = "#c75143";
  } else if (k.kind === "both") {
    dot.style.color = "#bd8243";
  } else {
    dot.style.color = "#617947";
  }

  const label = document.createElement("span");
  label.textContent = `${k.name} · ${k.distanceKm} km`;

  pill.appendChild(dot);
  pill.appendChild(label);
  return pill;
}

function createUserBeaconElement(): HTMLElement {
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.width = "18px";
  wrap.style.height = "18px";

  const ring = document.createElement("span");
  ring.className = "user-beacon-ring";
  ring.style.position = "absolute";
  ring.style.inset = "0";
  ring.style.borderRadius = "9999px";
  ring.style.background = "#3282db";

  const core = document.createElement("span");
  core.style.position = "absolute";
  core.style.inset = "0";
  core.style.borderRadius = "9999px";
  core.style.background = "#3282db";
  core.style.border = "3px solid #ffffff";
  core.style.boxShadow = "0 2px 10px rgba(50,130,219,0.5)";

  wrap.appendChild(ring);
  wrap.appendChild(core);
  return wrap;
}

export default function KhanawalLiveMap({
  khanawals,
  centerLat,
  centerLng,
  radiusKm,
  fallbackApplied = false,
  isLiveGps,
  isPinnedLocation,
  locationLabel,
  hoveredId,
  focusRequest,
  onHover,
  onSelectKhanawal,
  onDropLocation,
  onRequestLiveLocation,
  onStopLiveLocation,
}: KhanawalLiveMapProps) {
  const [selectedKitchenId, setSelectedKitchenId] = useState<string | null>(null);
  const [routeMode, setRouteMode] = useState<"driving" | "foot">("driving");
  const [routeStats, setRouteStats] = useState<{
    distanceKm: number;
    durationMin: number;
    mode: "driving" | "foot";
    isFallbackLine?: boolean;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const circleRef = useRef<LType.Circle | null>(null);
  const routeLayerRef = useRef<LType.Polyline | null>(null);
  const popupRef = useRef<LType.Popup | null>(null);
  const userMarkerRef = useRef<LType.Marker | null>(null);
  const kitchenMarkersRef = useRef<Map<string, LType.Marker>>(new Map());
  const callbacksRef = useRef({ onHover, onSelectKhanawal, onDropLocation });

  const selectedKitchen = khanawals.find((k) => k.id === selectedKitchenId) || null;

  const closePopup = useCallback(() => {
    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }
  }, []);

  const clearRoute = useCallback(() => {
    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }
    setRouteStats(null);
  }, []);

  const handleShowDirections = useCallback(
    async (k: Khanawal, mode: "driving" | "foot" = routeMode) => {
      const map = mapRef.current;
      const L = leafletRef.current;
      if (!map || !L) return;

      clearRoute();
      setRouteMode(mode);
      setRouteLoading(true);

      try {
        const url = `https://router.project-osrm.org/route/v1/${mode}/${centerLng},${centerLat};${k.lng},${k.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
        const data = await res.json().catch(() => null);
        const firstRoute = data?.routes?.[0];
        const coords: [number, number][] | undefined = firstRoute?.geometry?.coordinates?.map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );

        if (coords && coords.length > 1) {
          const line = L.polyline(coords, {
            color: mode === "foot" ? "#617947" : "#1565c0",
            weight: 5,
            dashArray: mode === "foot" ? "4 8" : undefined,
            opacity: 0.9,
          }).addTo(map);
          routeLayerRef.current = line;
          map.fitBounds(line.getBounds(), { padding: [56, 56], animate: true });
          setRouteStats({
            distanceKm: Math.max(0.1, Math.round((firstRoute.distance / 1000) * 10) / 10),
            durationMin: Math.max(2, Math.round(firstRoute.duration / 60)),
            mode,
          });
          return;
        }
      } catch {
        // Fall back to direct guide line below
      } finally {
        setRouteLoading(false);
      }

      const fallbackLine = L.polyline(
        [
          [centerLat, centerLng],
          [k.lat, k.lng],
        ],
        {
          color: mode === "foot" ? "#617947" : "#1565c0",
          weight: 4,
          dashArray: "8 8",
          opacity: 0.9,
        }
      ).addTo(map);
      routeLayerRef.current = fallbackLine;
      map.fitBounds(fallbackLine.getBounds(), { padding: [56, 56], animate: true });
      setRouteStats({
        distanceKm: k.distanceKm,
        durationMin: mode === "foot" ? Math.max(3, Math.round(k.distanceKm * 13)) : k.travelTimeMin,
        mode,
        isFallbackLine: true,
      });
    },
    [centerLat, centerLng, clearRoute, routeMode]
  );

  const handleFitBounds = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (circleRef.current) {
      map.fitBounds(circleRef.current.getBounds(), { padding: [28, 28], animate: true });
    } else {
      map.setView([centerLat, centerLng], 13, { animate: true });
    }
  }, [centerLat, centerLng]);

  useEffect(() => {
    if (!focusRequest?.id) return;
    clearRoute();
    setSelectedKitchenId(focusRequest.id);
    const target = khanawals.find((k) => k.id === focusRequest.id);
    if (target && mapRef.current && Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
      mapRef.current.setView([target.lat, target.lng], Math.max(mapRef.current.getZoom(), 14), {
        animate: true,
      });
    }
  }, [focusRequest, khanawals, clearRoute]);

  const dirActionRef = useRef(handleShowDirections);
  useEffect(() => {
    dirActionRef.current = handleShowDirections;
  }, [handleShowDirections]);

  useEffect(() => {
    callbacksRef.current = { onHover, onSelectKhanawal, onDropLocation };
  }, [onHover, onSelectKhanawal, onDropLocation]);

  // Initialize Leaflet map client-side
  useEffect(() => {
    let active = true;
    if (!containerRef.current) return;

    (async () => {
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current || mapRef.current) return;

      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: 13,
        zoomControl: false,
      });

      L.control.zoom({ position: "bottomright" }).addTo(map);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      mapRef.current = map;

      // Trigger first render of radius & pins once map is ready
      const circle = L.circle([centerLat, centerLng], {
        radius: radiusKm * 1000,
        color: "#617947",
        weight: 1.5,
        dashArray: "6 6",
        fillColor: "#617947",
        fillOpacity: 0.08,
      }).addTo(map);
      circleRef.current = circle;

      const userIcon = L.divIcon({
        className: "khanawal-user-beacon",
        html: createUserBeaconElement().outerHTML,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const userMarker = L.marker([centerLat, centerLng], {
        icon: userIcon,
        draggable: true,
        zIndexOffset: 900,
      }).addTo(map);
      userMarker.on("dragend", () => {
        const ll = userMarker.getLatLng();
        callbacksRef.current.onDropLocation(
          Number(ll.lat.toFixed(6)),
          Number(ll.lng.toFixed(6))
        );
      });
      userMarkerRef.current = userMarker;

      map.on("click", (e: LType.LeafletMouseEvent) => {
        setSelectedKitchenId(null);
        closePopup();
        clearRoute();
        callbacksRef.current.onDropLocation(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });

      map.fitBounds(circle.getBounds(), { padding: [24, 24] });
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        circleRef.current = null;
        routeLayerRef.current = null;
        popupRef.current = null;
        userMarkerRef.current = null;
        kitchenMarkersRef.current.clear();
      }
    };
  }, [clearRoute, closePopup]);

  // Sync center coordinates & radius circle smoothly (and fit nearest fallback pins when 0 are inside radius)
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map) return;

    closePopup();
    clearRoute();

    if (circleRef.current) {
      circleRef.current.setLatLng([centerLat, centerLng]);
      circleRef.current.setRadius(radiusKm * 1000);
      if (fallbackApplied && L && khanawals.length > 0 && !selectedKitchenId) {
        const pts: [number, number][] = [
          [centerLat, centerLng],
          ...khanawals
            .filter((k) => Number.isFinite(k.lat) && Number.isFinite(k.lng))
            .map((k): [number, number] => [k.lat, k.lng]),
        ];
        if (pts.length > 1) {
          map.fitBounds(L.latLngBounds(pts), { padding: [44, 44], maxZoom: 13, animate: true });
        } else {
          map.fitBounds(circleRef.current.getBounds(), { padding: [28, 28], animate: true });
        }
      } else if (!selectedKitchenId) {
        map.fitBounds(circleRef.current.getBounds(), { padding: [28, 28], animate: true });
      }
    } else {
      map.setView([centerLat, centerLng], radiusKm <= 3 ? 13 : radiusKm <= 5 ? 12 : 11);
    }

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([centerLat, centerLng]);
    }
  }, [centerLat, centerLng, radiusKm, fallbackApplied, khanawals.length, selectedKitchenId, clearRoute, closePopup]);

  // Sync kitchen pins & hover highlight (with tiny spiral anti-stack offset if two share exact coords)
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    const existing = kitchenMarkersRef.current;
    const nextIds = new Set(khanawals.map((k) => k.id));

    for (const [id, marker] of existing.entries()) {
      if (!nextIds.has(id)) {
        marker.remove();
        existing.delete(id);
      }
    }

    const coordSeen = new Map<string, number>();

    for (const k of khanawals) {
      const coordKey = `${Number(k.lat).toFixed(4)},${Number(k.lng).toFixed(4)}`;
      const dupIdx = coordSeen.get(coordKey) || 0;
      coordSeen.set(coordKey, dupIdx + 1);
      const angle = dupIdx * 2.1;
      const offsetRadius = dupIdx === 0 ? 0 : 0.00045 * (1 + Math.floor(dupIdx / 4) * 0.6);
      const pinLat = k.lat + offsetRadius * Math.sin(angle);
      const pinLng = k.lng + offsetRadius * Math.cos(angle);

      const isHighlighted = hoveredId === k.id || selectedKitchenId === k.id;
      const el = createPinElement(k, isHighlighted);
      const icon = L.divIcon({
        className: "khanawal-leaflet-pin",
        html: el,
        iconSize: [0, 0],
        iconAnchor: [40, 14],
      });

      const currentMarker = existing.get(k.id);
      if (currentMarker) {
        currentMarker.setLatLng([pinLat, pinLng]);
        currentMarker.setIcon(icon);
        currentMarker.setZIndexOffset(isHighlighted ? 1000 : 100);
      } else {
        const marker = L.marker([pinLat, pinLng], {
          icon,
          zIndexOffset: isHighlighted ? 1000 : 100,
        }).addTo(map);
        marker.on("mouseover", () => callbacksRef.current.onHover(k.id));
        marker.on("mouseout", () => callbacksRef.current.onHover(null));
        marker.on("click", (e: LType.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          setSelectedKitchenId(k.id);
          clearRoute();
        });
        existing.set(k.id, marker);
      }
    }
  }, [khanawals, hoveredId, selectedKitchenId, clearRoute]);

  // Render clean pin-anchored Leaflet popup right next to the clicked kitchen pin
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (!selectedKitchen) {
      closePopup();
      return;
    }

    const wrap = document.createElement("div");
    wrap.style.width = "252px";
    wrap.style.fontFamily = "inherit";

    const top = document.createElement("div");
    top.style.display = "flex";
    top.style.alignItems = "flex-start";
    top.style.gap = "10px";
    top.style.marginBottom = "10px";

    const img = document.createElement("img");
    img.src = selectedKitchen.coverImage;
    img.alt = selectedKitchen.name;
    img.style.width = "46px";
    img.style.height = "46px";
    img.style.borderRadius = "10px";
    img.style.objectFit = "cover";
    img.style.border = "1px solid #e5eae0";
    img.style.flexShrink = "0";

    const info = document.createElement("div");
    info.style.flex = "1";
    info.style.minWidth = "0";

    const titleRow = document.createElement("div");
    titleRow.style.display = "flex";
    titleRow.style.justifyContent = "space-between";
    titleRow.style.alignItems = "flex-start";
    titleRow.style.gap = "6px";

    const title = document.createElement("div");
    title.textContent = selectedKitchen.name;
    title.style.fontWeight = "700";
    title.style.fontSize = "13.5px";
    title.style.color = "#1c2620";
    title.style.lineHeight = "1.25";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.style.width = "20px";
    closeBtn.style.height = "20px";
    closeBtn.style.borderRadius = "9999px";
    closeBtn.style.background = "#f0f3ec";
    closeBtn.style.color = "#55645a";
    closeBtn.style.fontWeight = "700";
    closeBtn.style.fontSize = "12px";
    closeBtn.style.border = "none";
    closeBtn.style.cursor = "pointer";
    closeBtn.style.flexShrink = "0";
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      setSelectedKitchenId(null);
      clearRoute();
    };

    titleRow.appendChild(title);
    titleRow.appendChild(closeBtn);

    const openInfo = getShopOpenStatus(selectedKitchen.hours);
    const sub = document.createElement("div");
    sub.textContent = `${selectedKitchen.area} · ${selectedKitchen.typeLabel}${
      openInfo
        ? ` · ${openInfo.isOpen ? "Open" : "Closed"} (${
            openInfo.isOpen ? "Closes" : "Opens"
          } ${openInfo.nextTimeLabel})`
        : ""
    }`;
    sub.style.fontSize = "11px";
    sub.style.color = openInfo ? (openInfo.isOpen ? "#617947" : "#a73c31") : "#738078";
    sub.style.marginTop = "2px";

    const meta = document.createElement("div");
    meta.textContent = routeStats
      ? `${routeStats.isFallbackLine ? "Approx." : routeStats.mode === "foot" ? "Walk:" : "Drive:"} ${routeStats.distanceKm} km · ${routeStats.durationMin} min`
      : `${selectedKitchen.distanceKm} km · ${selectedKitchen.travelTimeMin} min · ${selectedKitchen.priceRange}`;
    meta.style.fontSize = "11.5px";
    meta.style.fontWeight = "600";
    meta.style.color = "#617947";
    meta.style.marginTop = "3px";

    info.appendChild(titleRow);
    info.appendChild(sub);
    info.appendChild(meta);
    top.appendChild(img);
    top.appendChild(info);

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "8px";

    const dirBtn = document.createElement("button");
    dirBtn.type = "button";
    dirBtn.disabled = routeLoading;
    dirBtn.textContent = routeLoading ? "Routing..." : "Directions";
    dirBtn.style.flex = "1";
    dirBtn.style.padding = "7px 10px";
    dirBtn.style.borderRadius = "9999px";
    dirBtn.style.border = "1px solid rgba(97,121,71,0.35)";
    dirBtn.style.background = "#f4f7ef";
    dirBtn.style.color = "#617947";
    dirBtn.style.fontWeight = "700";
    dirBtn.style.fontSize = "12px";
    dirBtn.style.cursor = "pointer";
    dirBtn.onclick = (e) => {
      e.stopPropagation();
      dirActionRef.current(selectedKitchen, routeMode);
    };

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.textContent = "Open →";
    openBtn.style.flex = "1";
    openBtn.style.padding = "7px 10px";
    openBtn.style.borderRadius = "9999px";
    openBtn.style.border = "none";
    openBtn.style.background = "#617947";
    openBtn.style.color = "#ffffff";
    openBtn.style.fontWeight = "700";
    openBtn.style.fontSize = "12px";
    openBtn.style.cursor = "pointer";
    openBtn.onclick = (e) => {
      e.stopPropagation();
      callbacksRef.current.onSelectKhanawal(selectedKitchen.slug);
    };

    actions.appendChild(dirBtn);
    actions.appendChild(openBtn);
    wrap.appendChild(top);
    wrap.appendChild(actions);

    if (routeStats) {
      const modeRow = document.createElement("div");
      modeRow.style.display = "flex";
      modeRow.style.alignItems = "center";
      modeRow.style.justifyContent = "space-between";
      modeRow.style.gap = "6px";
      modeRow.style.marginTop = "8px";

      const modeToggle = document.createElement("div");
      modeToggle.style.display = "inline-flex";
      modeToggle.style.gap = "4px";

      (
        [
          { key: "driving", label: "Drive" },
          { key: "foot", label: "Walk" },
        ] as const
      ).forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = m.label;
        b.style.fontSize = "10.5px";
        b.style.fontWeight = "700";
        b.style.padding = "3px 8px";
        b.style.borderRadius = "9999px";
        b.style.border = "1px solid #d7e1d4";
        b.style.cursor = "pointer";
        b.style.background = routeMode === m.key ? "#617947" : "#f7faf6";
        b.style.color = routeMode === m.key ? "#ffffff" : "#4e5d53";
        b.onclick = (e) => {
          e.stopPropagation();
          dirActionRef.current(selectedKitchen, m.key);
        };
        modeToggle.appendChild(b);
      });

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.textContent = "Clear";
      clearBtn.style.fontSize = "10.5px";
      clearBtn.style.fontWeight = "600";
      clearBtn.style.color = "#738078";
      clearBtn.style.background = "transparent";
      clearBtn.style.border = "none";
      clearBtn.style.cursor = "pointer";
      clearBtn.onclick = (e) => {
        e.stopPropagation();
        clearRoute();
      };

      modeRow.appendChild(modeToggle);
      modeRow.appendChild(clearBtn);
      wrap.appendChild(modeRow);

      const gmaps = document.createElement("a");
      gmaps.href = `https://www.google.com/maps/dir/?api=1&origin=${centerLat},${centerLng}&destination=${selectedKitchen.lat},${selectedKitchen.lng}&travelmode=${routeMode === "foot" ? "walking" : "driving"}`;
      gmaps.target = "_blank";
      gmaps.rel = "noreferrer";
      gmaps.textContent = "Turn-by-turn in Google Maps ↗";
      gmaps.style.display = "block";
      gmaps.style.textAlign = "center";
      gmaps.style.marginTop = "6px";
      gmaps.style.fontSize = "11px";
      gmaps.style.fontWeight = "600";
      gmaps.style.color = "#1565c0";
      gmaps.style.textDecoration = "underline";
      wrap.appendChild(gmaps);
    }

    if (!popupRef.current) {
      popupRef.current = L.popup({
        className: "khanawal-leaflet-popup",
        closeButton: false,
        autoClose: false,
        closeOnClick: false,
        maxWidth: 290,
        offset: [0, -14],
        autoPan: true,
        autoPanPaddingTopLeft: [16, 58],
        autoPanPaddingBottomRight: [16, 68],
      });
    }

    popupRef.current
      .setLatLng([selectedKitchen.lat, selectedKitchen.lng])
      .setContent(wrap)
      .openOn(map);
  }, [selectedKitchen, routeStats, routeLoading, routeMode, centerLat, centerLng, clearRoute, closePopup]);

  return (
    <div
      className="relative w-full h-full max-[850px]:h-[360px] max-[520px]:h-[310px] bg-[#edf0e8]"
      aria-label="Live street map of nearby Khanavals"
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-left Active Area / Live GPS Status Pill */}
      <div className="absolute z-[10] left-3.5 top-3.5 bg-white/95 backdrop-blur-md border border-[#e3e9de] rounded-full px-3.5 py-1.5 text-[12px] font-semibold shadow-md inline-flex items-center gap-2 max-w-[66%] truncate">
        {isLiveGps ? (
          <>
            <span className="w-2 h-2 rounded-full bg-[#3282db] animate-pulse shrink-0" />
            <span className="truncate">
              {locationLabel && locationLabel !== "Live GPS tracking"
                ? `${locationLabel} · ${radiusKm} km`
                : `Live GPS · ${radiusKm} km`}
            </span>
          </>
        ) : isPinnedLocation ? (
          <>
            <span className="w-2 h-2 rounded-full bg-[#3282db] shrink-0" />
            <span className="truncate">{locationLabel} · {radiusKm} km</span>
          </>
        ) : (
          <>
            <span className="text-[#617947] shrink-0">⌖</span>
            <span className="truncate">{locationLabel} · {radiusKm} km</span>
          </>
        )}
      </div>

      {/* Top-right Map Controls: Fit Bounds + Track Live */}
      <div className="absolute z-[10] right-3.5 top-3.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleFitBounds}
          title="Recenter map to search area"
          className="rounded-full px-3 py-1.5 text-[11.5px] font-bold shadow-md bg-white/95 hover:bg-white text-[#202b24] border border-[#e3e9de] cursor-pointer transition"
        >
          ⌖ Fit
        </button>
        <button
          type="button"
          onClick={isLiveGps ? onStopLiveLocation : onRequestLiveLocation}
          className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold shadow-md cursor-pointer transition inline-flex items-center gap-1.5 ${
            isLiveGps
              ? "bg-[#202b24] text-white hover:bg-[#3a473f]"
              : "bg-[#617947] text-white hover:bg-[#4f6439]"
          }`}
        >
          <span>{isLiveGps ? "Stop Live" : "◎ Track Live"}</span>
        </button>
      </div>

      {/* Bottom-left Legend + Drop Pin Tip */}
      <div className="absolute z-[10] bottom-3.5 left-3.5 flex flex-col gap-1.5 items-start pointer-events-none">
        <div className="bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-[10.5px] font-medium text-[#536058] shadow-sm border border-[#e5e9e2]">
          Click map or drag blue pin to drop your location
        </div>
        <div className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[11px] text-[#6f7a72] shadow-md border border-[#e5e9e2] pointer-events-auto">
          <b className="text-[#617947]">● Veg</b> &nbsp;{" "}
          <span className="text-[#c75143] font-bold">● Non-Veg</span> &nbsp;{" "}
          <span className="text-[#bd8243] font-bold">● Both</span>
        </div>
      </div>
    </div>
  );
}
