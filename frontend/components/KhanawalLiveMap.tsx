"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  createHtmlMapOverlay,
  HtmlOverlayHandle,
  loadGoogleMaps,
  subscribeGoogleMapsAuthError,
} from "@/lib/googleMaps";
import { getShopOpenStatus } from "@/lib/shifts";
import { Khanawal } from "@/lib/types";

interface KhanawalLiveMapProps {
  khanawals: Khanawal[];
  centerLat: number;
  centerLng: number;
  userLat?: number | null;
  userLng?: number | null;
  radiusKm: number;
  fallbackApplied?: boolean;
  isRemoteBrowse?: boolean;
  isLiveGps: boolean;
  isPinnedLocation: boolean;
  locationLabel: string;
  userLocationLabel?: string | null;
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
  userLat = null,
  userLng = null,
  radiusKm,
  fallbackApplied = false,
  isRemoteBrowse = false,
  isLiveGps,
  isPinnedLocation,
  locationLabel,
  userLocationLabel = null,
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
    trafficAware?: boolean;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [showTraffic, setShowTraffic] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const gmapsRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const trafficLayerRef = useRef<any>(null);
  const routePolylineRef = useRef<any>(null);
  const userMarkerRef = useRef<HtmlOverlayHandle | null>(null);
  const kitchenMarkersRef = useRef<Map<string, HtmlOverlayHandle>>(new Map());
  const callbacksRef = useRef({ onHover, onSelectKhanawal, onDropLocation });
  const initialMapRef = useRef({ centerLat, centerLng, radiusKm });

  const selectedKitchen = khanawals.find((k) => k.id === selectedKitchenId) || null;

  useEffect(() => {
    callbacksRef.current = { onHover, onSelectKhanawal, onDropLocation };
  }, [onHover, onSelectKhanawal, onDropLocation]);

  const clearRoute = useCallback(() => {
    if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }
    setRouteStats(null);
  }, []);

  const drawPolyline = useCallback(
    (path: Array<{ lat: number; lng: number }>, isFallback = false) => {
      const gmaps = gmapsRef.current;
      const map = mapRef.current;
      if (!gmaps || !map || path.length < 2) return;

      if (routePolylineRef.current) {
        routePolylineRef.current.setMap(null);
      }

      routePolylineRef.current = new gmaps.Polyline({
        path,
        map,
        geodesic: true,
        strokeColor: isFallback ? "#4f6439" : "#2563eb",
        strokeOpacity: isFallback ? 0.85 : 0.92,
        strokeWeight: isFallback ? 4 : 5,
        ...(isFallback
          ? {
              icons: [
                {
                  icon: { path: "M 0,-1 0,1", strokeOpacity: 1, scale: 3 },
                  offset: "0",
                  repeat: "14px",
                },
              ],
              strokeOpacity: 0,
            }
          : {}),
      });

      const bounds = new gmaps.LatLngBounds();
      for (const pt of path) bounds.extend(pt);
      map.fitBounds(bounds, 56);
    },
    []
  );

  const handleShowDirections = useCallback(
    async (k: Khanawal, mode: "driving" | "foot" = routeMode) => {
      const gmaps = gmapsRef.current;
      const map = mapRef.current;
      if (!gmaps || !map) return;

      clearRoute();
      setRouteMode(mode);
      setRouteLoading(true);

      const hasUserOrigin =
        userLat !== null &&
        userLng !== null &&
        Number.isFinite(Number(userLat)) &&
        Number.isFinite(Number(userLng));
      const origin = hasUserOrigin
        ? { lat: Number(userLat), lng: Number(userLng) }
        : { lat: centerLat, lng: centerLng };
      const destination = { lat: k.lat, lng: k.lng };

      try {
        // 1. Primary: Backend Google Routes API v2 proxy (traffic-aware DRIVE & WALK routes)
        const backendRoute = await apiFetch<{
          fallback?: boolean;
          distanceKm?: number;
          durationMin?: number;
          path?: [number, number][];
          mode?: "driving" | "foot";
        }>("/api/khanawals/route", {
          method: "POST",
          body: JSON.stringify({
            originLat: centerLat,
            originLng: centerLng,
            destLat: k.lat,
            destLng: k.lng,
            mode,
          }),
        }).catch(() => null);

        if (backendRoute && !backendRoute.fallback && Array.isArray(backendRoute.path) && backendRoute.path.length > 1) {
          const path = backendRoute.path.map(([plat, plng]) => ({ lat: plat, lng: plng }));
          drawPolyline(path, false);
          setRouteStats({
            distanceKm: Number(backendRoute.distanceKm) || k.distanceKm,
            durationMin: Number(backendRoute.durationMin) || Math.max(3, Math.round(k.distanceKm * (mode === "foot" ? 12 : 3))),
            mode,
            isFallbackLine: false,
            trafficAware: mode === "driving",
          });
          setRouteLoading(false);
          return;
        }

        // 2. Fallback: Google Maps JS DirectionsService if enabled on project
        const dsResult: any = await new Promise((resolve) => {
          if (!gmaps.DirectionsService) {
            resolve(null);
            return;
          }
          const svc = new gmaps.DirectionsService();
          svc.route(
            {
              origin,
              destination,
              travelMode: mode === "foot" ? gmaps.TravelMode.WALKING : gmaps.TravelMode.DRIVING,
              ...(mode === "driving"
                ? {
                    drivingOptions: {
                      departureTime: new Date(),
                      trafficModel: gmaps.TrafficModel?.BEST_GUESS || "bestguess",
                    },
                  }
                : {}),
            },
            (res: any, status: string) => {
              if (status === "OK" && res?.routes?.[0]?.overview_path?.length) {
                resolve(res);
              } else {
                resolve(null);
              }
            }
          );
        });

        if (dsResult) {
          const leg = dsResult.routes[0].legs?.[0];
          const path = dsResult.routes[0].overview_path.map((pt: any) => ({
            lat: pt.lat(),
            lng: pt.lng(),
          }));
          const distMeters = Number(leg?.distance?.value || 0);
          const durSec = Number(leg?.duration_in_traffic?.value || leg?.duration?.value || 0);
          drawPolyline(path, false);
          setRouteStats({
            distanceKm: Math.max(0.1, Math.round((distMeters / 1000) * 10) / 10),
            durationMin: Math.max(1, Math.round(durSec / 60)),
            mode,
            isFallbackLine: false,
            trafficAware: Boolean(leg?.duration_in_traffic),
          });
          setRouteLoading(false);
          return;
        }
      } catch {
        // Fall through to dashed direct estimate below
      }

      // 3. Direct geodesic line fallback if Routes/Directions API quota/restriction applies
      drawPolyline([origin, destination], true);
      const speedKmPerHr = mode === "foot" ? 4.8 : 24;
      setRouteStats({
        distanceKm: k.distanceKm,
        durationMin: Math.max(2, Math.round((k.distanceKm / speedKmPerHr) * 60)),
        mode,
        isFallbackLine: true,
      });
      setRouteLoading(false);
    },
    [centerLat, centerLng, userLat, userLng, clearRoute, drawPolyline, routeMode]
  );

  const clearRouteRef = useRef(clearRoute);
  useEffect(() => {
    clearRouteRef.current = clearRoute;
  }, [clearRoute]);

  useEffect(() => {
    return subscribeGoogleMapsAuthError((errMsg) => {
      setMapError(errMsg);
      setMapReady(false);
    });
  }, []);

  // Initialize Google Map once client-side
  useEffect(() => {
    let active = true;
    let mapClickListener: any = null;
    const markersMap = kitchenMarkersRef.current;

    (async () => {
      try {
        const gmaps = await loadGoogleMaps();
        if (!active || !containerRef.current || mapRef.current) return;

        gmapsRef.current = gmaps;
        const init = initialMapRef.current;
        const center = { lat: init.centerLat, lng: init.centerLng };
        const map = new gmaps.Map(containerRef.current, {
          center,
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
          styles: [
            { featureType: "poi.business", stylers: [{ visibility: "off" }] },
          ],
        });

        const circle = new gmaps.Circle({
          map,
          center,
          radius: init.radiusKm * 1000,
          strokeColor: "#617947",
          strokeWeight: 1.5,
          strokeOpacity: 0.75,
          fillColor: "#617947",
          fillOpacity: 0.08,
          clickable: false,
        });

        const trafficLayer = new gmaps.TrafficLayer();
        trafficLayer.setMap(map);

        mapClickListener = map.addListener("click", (e: any) => {
          const pickedLat = Number(e?.latLng?.lat?.().toFixed(6));
          const pickedLng = Number(e?.latLng?.lng?.().toFixed(6));
          if (!Number.isFinite(pickedLat) || !Number.isFinite(pickedLng)) return;
          setSelectedKitchenId(null);
          clearRouteRef.current();
          callbacksRef.current.onDropLocation(pickedLat, pickedLng);
        });

        mapRef.current = map;
        circleRef.current = circle;
        trafficLayerRef.current = trafficLayer;
        setMapError(null);
        setMapReady(true);
      } catch (err: unknown) {
        if (!active) return;
        setMapError(
          err instanceof Error
            ? err.message
            : "Google Maps failed to initialize. Check NEXT_PUBLIC_GOOGLE_MAPS_API_KEY."
        );
      }
    })();

    return () => {
      active = false;
      if (mapClickListener && gmapsRef.current?.event) {
        gmapsRef.current.event.removeListener(mapClickListener);
      }
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
        trafficLayerRef.current = null;
      }
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
      if (routePolylineRef.current) {
        routePolylineRef.current.setMap(null);
        routePolylineRef.current = null;
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      for (const m of markersMap.values()) m.remove();
      markersMap.clear();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Toggle live Google Traffic layer
  useEffect(() => {
    const layer = trafficLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.setMap(showTraffic ? map : null);
  }, [showTraffic, mapReady]);

  // Fit bounds helper (fits nearest fallback pins automatically when radius has 0 matches)
  const fitMapToArea = useCallback(() => {
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    const circle = circleRef.current;
    if (!gmaps || !map) return;

    const hasValidUserPin =
      userLat !== null &&
      userLng !== null &&
      Number.isFinite(Number(userLat)) &&
      Number.isFinite(Number(userLng));

    if ((fallbackApplied || isRemoteBrowse) && khanawals.length > 0) {
      const bounds = new gmaps.LatLngBounds();
      bounds.extend({ lat: centerLat, lng: centerLng });
      for (const k of khanawals) {
        if (Number.isFinite(k.lat) && Number.isFinite(k.lng)) {
          bounds.extend({ lat: k.lat, lng: k.lng });
        }
      }
      map.fitBounds(bounds, 48);
      return;
    }

    if (!isRemoteBrowse && circle?.getBounds && circle.getMap()) {
      const bounds = circle.getBounds();
      if (bounds) {
        for (const k of khanawals) {
          if (Number.isFinite(k.lat) && Number.isFinite(k.lng)) {
            bounds.extend({ lat: k.lat, lng: k.lng });
          }
        }
        map.fitBounds(bounds, 36);
        return;
      }
    }

    if (hasValidUserPin && !isRemoteBrowse) {
      map.setCenter({ lat: Number(userLat), lng: Number(userLng) });
    } else {
      map.setCenter({ lat: centerLat, lng: centerLng });
    }
    map.setZoom(radiusKm <= 3 ? 14 : radiusKm <= 5 ? 13 : 12);
  }, [centerLat, centerLng, userLat, userLng, radiusKm, fallbackApplied, isRemoteBrowse, khanawals]);

  // Sync map view circle (hidden on remote city browse) and real user beacon (ONLY shown when user GPS/pin exists)
  useEffect(() => {
    if (!mapReady || !mapRef.current || !circleRef.current || !gmapsRef.current) return;
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    const center = { lat: centerLat, lng: centerLng };

    const hasValidUserPin =
      userLat !== null &&
      userLng !== null &&
      Number.isFinite(Number(userLat)) &&
      Number.isFinite(Number(userLng));

    if (hasValidUserPin) {
      const userPos = { lat: Number(userLat), lng: Number(userLng) };
      if (!userMarkerRef.current) {
        userMarkerRef.current = createHtmlMapOverlay(gmaps, map, userPos, createUserBeaconElement(), {
          zIndex: 50,
          centered: true,
        });
      } else {
        userMarkerRef.current.setPosition(userPos);
      }
    } else if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (isRemoteBrowse) {
      circleRef.current.setMap(null);
    } else {
      if (!circleRef.current.getMap()) circleRef.current.setMap(map);
      circleRef.current.setCenter(center);
      circleRef.current.setRadius(radiusKm * 1000);
    }

    fitMapToArea();
  }, [
    mapReady,
    centerLat,
    centerLng,
    userLat,
    userLng,
    radiusKm,
    fallbackApplied,
    isRemoteBrowse,
    khanawals.length,
    fitMapToArea,
  ]);

  // Sync kitchen pins (spiral offset when multiple kitchens share identical coordinates)
  useEffect(() => {
    if (!mapReady || !mapRef.current || !gmapsRef.current) return;
    const gmaps = gmapsRef.current;
    const map = mapRef.current;

    for (const overlay of kitchenMarkersRef.current.values()) {
      overlay.remove();
    }
    kitchenMarkersRef.current.clear();

    const coordSeen = new Map<string, number>();

    for (const k of khanawals) {
      const baseLat = Number(k.lat);
      const baseLng = Number(k.lng);
      const coordKey = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
      const dupIndex = coordSeen.get(coordKey) || 0;
      coordSeen.set(coordKey, dupIndex + 1);

      let displayLat = baseLat;
      let displayLng = baseLng;
      if (dupIndex > 0) {
        const angle = dupIndex * 2.2;
        const offsetDeg = 0.0014 * Math.ceil(dupIndex / 2);
        displayLat = baseLat + Math.sin(angle) * offsetDeg;
        displayLng = baseLng + Math.cos(angle) * offsetDeg;
      }

      const isActive = k.id === hoveredId || k.id === selectedKitchenId;
      const overlay = createHtmlMapOverlay(
        gmaps,
        map,
        { lat: displayLat, lng: displayLng },
        createPinElement(k, isActive),
        {
          zIndex: isActive ? 40 : 15,
          onMouseEnter: () => callbacksRef.current.onHover(k.id),
          onMouseLeave: () => callbacksRef.current.onHover(null),
          onClick: () => {
            setSelectedKitchenId(k.id);
            clearRoute();
            map.panTo({ lat: k.lat, lng: k.lng });
          },
        }
      );

      kitchenMarkersRef.current.set(k.id, overlay);
    }
  }, [mapReady, khanawals, hoveredId, selectedKitchenId, clearRoute]);

  // Smooth pan/zoom + open kitchen popup when clicking "Map" on a list card
  useEffect(() => {
    if (!focusRequest?.id || !mapRef.current) return;
    const match = khanawals.find((k) => k.id === focusRequest.id);
    if (!match) return;
    queueMicrotask(() => {
      setSelectedKitchenId(match.id);
      clearRoute();
    });
    const map = mapRef.current;
    map.panTo({ lat: match.lat, lng: match.lng });
    if ((map.getZoom?.() || 13) < 15) {
      map.setZoom(15);
    }
  }, [focusRequest, khanawals, clearRoute]);

  // Update hovered marker style in place
  useEffect(() => {
    for (const k of khanawals) {
      const overlay = kitchenMarkersRef.current.get(k.id);
      if (!overlay) continue;
      const isActive = k.id === hoveredId || k.id === selectedKitchenId;
      overlay.setContent(createPinElement(k, isActive));
      overlay.setZIndex(isActive ? 40 : 15);
    }
  }, [hoveredId, selectedKitchenId, khanawals]);

  const selectedShopStatus = selectedKitchen
    ? getShopOpenStatus(selectedKitchen.hours || "")
    : null;

  return (
    <div className="relative h-[340px] sm:h-[400px] min-[851px]:h-full w-full border-b min-[851px]:border-b-0 min-[851px]:border-r border-[#dfe5d9] overflow-hidden bg-[#edf0e8]">
      {mapError ? (
        <div className="relative w-full h-full khanawal-map overflow-hidden">
          <div className="khanawal-road" />
          <div className="khanawal-road r2" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-transparent to-white/75 pointer-events-none" />

          {/* Interactive Fallback Kitchen Pins (usable even when Google Maps Billing/Quota blocks tiles) */}
          {khanawals.map((k) => {
            const isActive = k.id === hoveredId || k.id === selectedKitchenId;
            return (
              <button
                key={k.id}
                type="button"
                onMouseEnter={() => onHover(k.id)}
                onMouseLeave={() => onHover(null)}
                onClick={() => setSelectedKitchenId(k.id)}
                style={{ left: `${k.mapX ?? 50}%`, top: `${k.mapY ?? 50}%` }}
                className={`absolute -translate-x-1/2 -translate-y-full z-[15] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold whitespace-nowrap shadow-md transition cursor-pointer ${
                  isActive
                    ? "bg-[#617947] text-white border border-[#617947] scale-105 z-[30]"
                    : "bg-white/95 text-[#202b24] border border-[#dfe5d9] hover:scale-105"
                }`}
              >
                <span
                  style={{
                    color: isActive
                      ? "#ffffff"
                      : k.kind === "nonveg"
                      ? "#c75143"
                      : k.kind === "both"
                      ? "#bd8243"
                      : "#617947",
                  }}
                >
                  ●
                </span>
                <span>
                  {k.name} · {k.distanceKm} km
                </span>
              </button>
            );
          })}

          {userLat !== null && userLng !== null && (
            <div
              style={{ left: "53%", top: "49%" }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-[20] w-4 h-4 rounded-full bg-[#3282db] border-2 border-white shadow-md"
              title={userLocationLabel || "Your location"}
            />
          )}

          <div className="absolute top-14 left-3 right-3 z-[350] max-w-md rounded-[12px] bg-[#fffaf0]/95 backdrop-blur-xs border border-[#f2cca8] px-3 py-2 text-[11px] text-[#7a5418] shadow-sm">
            <b>Google Maps Notice:</b> {mapError}
          </div>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full z-0" />
      )}

      {/* Top Left Status Pill */}
      <div className="absolute top-3 left-3 z-[400] max-w-[66%] pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-sm border border-[#dfe5d9] shadow-sm text-[11.5px] font-semibold text-[#202b24]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isLiveGps ? "bg-[#3282db] animate-pulse" : "bg-[#617947]"
            }`}
          />
          <span className="truncate">
            {isRemoteBrowse && userLat !== null && userLng !== null
              ? `Viewing ${locationLabel} · You: ${userLocationLabel || "Your location"}`
              : isLiveGps
              ? `Live GPS · ${userLocationLabel || locationLabel}`
              : isPinnedLocation
              ? `Pinned · ${userLocationLabel || locationLabel}`
              : `${locationLabel} · ${radiusKm} km`}
          </span>
        </div>
      </div>

      {/* Top Right Map Controls: Fit + Traffic + Live/Reset */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1.5">
        {!mapError && (
          <>
            <button
              type="button"
              onClick={fitMapToArea}
              title="Zoom to fit radius"
              className="px-2.5 py-1.5 rounded-full bg-white/95 hover:bg-white border border-[#dfe5d9] shadow-sm text-[11px] font-bold text-[#35423a] cursor-pointer"
            >
              Fit
            </button>
            <button
              type="button"
              onClick={() => setShowTraffic((prev) => !prev)}
              title="Toggle live Google Maps traffic"
              className={`px-2.5 py-1.5 rounded-full border shadow-sm text-[11px] font-bold cursor-pointer transition ${
                showTraffic
                  ? "bg-[#edf1e6] border-[#617947] text-[#4f6439]"
                  : "bg-white/95 border-[#dfe5d9] text-[#536058]"
              }`}
            >
              Traffic
            </button>
          </>
        )}

        {isLiveGps || isPinnedLocation ? (
          <button
            type="button"
            onClick={onStopLiveLocation}
            className="px-2.5 py-1.5 rounded-full bg-[#202b24] hover:bg-[#35423a] text-white shadow-sm text-[11px] font-bold cursor-pointer"
          >
            Reset Pin
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestLiveLocation}
            className="px-2.5 py-1.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white shadow-sm text-[11px] font-bold cursor-pointer"
          >
            Track Live
          </button>
        )}
      </div>

      {/* Selected Kitchen Floating Google Maps Card (with Live Traffic Route + Navigation) */}
      {selectedKitchen && (
        <div className="absolute bottom-9 left-3 right-3 sm:right-auto sm:w-[330px] z-[420] bg-white border border-[#c6d3b6] rounded-[16px] p-3.5 shadow-[0_16px_40px_rgba(20,40,26,0.22)] space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-[#202b24] truncate">
                {selectedKitchen.name}
              </div>
              <div className="text-[11px] text-[#536058]">
                {selectedShopStatus?.isOpen ? "Open Now" : "Closed"} ·{" "}
                {selectedKitchen.area} · {selectedKitchen.distanceKm} km
              </div>
              <div className="text-[11px] text-[#617947] font-semibold mt-0.5">
                ★ {selectedKitchen.rating} · {selectedKitchen.typeLabel} · {selectedKitchen.priceRange}
              </div>
              {selectedKitchen.todaysSpecial && (
                <div className="text-[10.5px] text-[#617947] font-semibold truncate mt-0.5">
                  Special: {selectedKitchen.todaysSpecial}
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => {
                setSelectedKitchenId(null);
                clearRoute();
              }}
              className="w-6 h-6 rounded-full bg-[#f1f3ed] hover:bg-[#e5e9df] text-[#536058] text-[14px] font-bold shrink-0 cursor-pointer"
            >
              ×
            </button>
          </div>

          {routeStats && (
            <div className="px-2.5 py-1.5 rounded-[10px] bg-[#edf1e6] border border-[#c6d3b6] text-[11px] font-semibold text-[#4f6439] flex items-center justify-between gap-2">
              <span>
                {routeStats.mode === "foot" ? "Walk" : "Drive"} · {routeStats.distanceKm} km · ~{routeStats.durationMin} min
                {routeStats.trafficAware ? " (live traffic)" : routeStats.isFallbackLine ? " (est.)" : ""}
              </span>
              <button
                type="button"
                onClick={clearRoute}
                className="text-[10.5px] font-bold underline cursor-pointer bg-transparent border-0 text-[#4f6439]"
              >
                Clear
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={routeLoading}
              onClick={() => handleShowDirections(selectedKitchen, "driving")}
              className="px-2.5 py-1.5 rounded-[9px] bg-[#edf1e6] hover:bg-[#e1e8d5] text-[#4f6439] border border-[#c6d3b6] text-[11px] font-bold cursor-pointer disabled:opacity-60"
            >
              {routeLoading ? "Routing..." : "Drive"}
            </button>
            <button
              type="button"
              disabled={routeLoading}
              onClick={() => handleShowDirections(selectedKitchen, "foot")}
              className="px-2.5 py-1.5 rounded-[9px] bg-[#f7f8f4] hover:bg-[#edf1e6] text-[#35423a] border border-[#dfe5d9] text-[11px] font-bold cursor-pointer disabled:opacity-60"
            >
              Walk
            </button>
            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${centerLat},${centerLng}&destination=${selectedKitchen.lat},${selectedKitchen.lng}&travelmode=${routeMode === "foot" ? "walking" : "driving"}`}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-[9px] bg-white border border-[#dfe5d9] hover:border-[#617947] text-[#35423a] text-[11px] font-semibold"
            >
              Google Maps ↗
            </a>
            <button
              type="button"
              onClick={() => callbacksRef.current.onSelectKhanawal(selectedKitchen.slug)}
              className="ml-auto px-3 py-1.5 rounded-[9px] bg-[#617947] hover:bg-[#4f6439] text-white text-[11px] font-bold cursor-pointer"
            >
              View Menu →
            </button>
          </div>
        </div>
      )}

      {/* Subtle Bottom Hint */}
      <div className="absolute bottom-2.5 left-3 z-[400] pointer-events-none">
        <div className="px-2.5 py-1 rounded-full bg-white/90 border border-[#e2e7dc] text-[10.5px] font-medium text-[#536058] shadow-sm">
          Click any kitchen pin for traffic route · Click map to move pin
        </div>
      </div>
    </div>
  );
}
