"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import AdCarousel from "@/components/AdCarousel";
import HowItWorksRoad from "@/components/HowItWorksRoad";
import KhanawalLiveMap from "@/components/KhanawalLiveMap";
import LoginModal, { AuthMode, AuthRole } from "@/components/LoginModal";
import { showToast } from "@/components/Toaster";
import { apiFetch, clearStoredAuth, getStoredToken } from "@/lib/api";
import { loadGoogleMaps } from "@/lib/googleMaps";
import { TRANSLATIONS, usePersistedLang } from "@/lib/i18n";
import { HOME_EXTRA_I18N, localizeKindLabel } from "@/lib/khanawalI18n";
import { getLocalizedOpenStatusText, getShopOpenStatus } from "@/lib/shifts";
import { useAutoTranslate } from "@/lib/useAutoTranslate";
import { AdCampaign, CityItem, Khanawal, User } from "@/lib/types";
import { FALLBACK_CITIES, useCities } from "@/lib/useCities";

function approxMetersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = (a.lat - b.lat) * 111320;
  const dLng = (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

export default function HomePage() {
  const router = useRouter();
  const [lang, setLang] = usePersistedLang("en");
  const [user, setUser] = useState<User | null>(null);
  const [mealFilter, setMealFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [city, setCity] = useState("Pune");
  const [searchQuery, setSearchQuery] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);
  const [withinCity, setWithinCity] = useState(false);
  const [liveCityName, setLiveCityName] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState("recommended");
  const [locationLabel, setLocationLabel] = useState("Pune");
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [userAccuracyMeters, setUserAccuracyMeters] = useState<number | null>(null);
  const [userHeadingDeg, setUserHeadingDeg] = useState<number | null>(null);
  const [userLocationLabel, setUserLocationLabel] = useState<string | null>(null);
  const [searchedCoords, setSearchedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [browsingCityExplicitly, setBrowsingCityExplicitly] = useState(false);
  const [isRemoteBrowse, setIsRemoteBrowse] = useState(false);
  const [locationMode, setLocationMode] = useState<"city" | "gps" | "pin">("city");
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsDisplayLabel, setGpsDisplayLabel] = useState<string | null>(null);
  const [gpsAccuracyNote, setGpsAccuracyNote] = useState<string | null>(null);
  const [locationGateOpen, setLocationGateOpen] = useState(true);
  const [locationGateRequesting, setLocationGateRequesting] = useState(false);
  const [locationGateError, setLocationGateError] = useState<string | null>(null);
  const { cities, setCities } = useCities();
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: FALLBACK_CITIES[0].lat,
    lng: FALLBACK_CITIES[0].lng,
  });
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number } | null>(null);
  const mapWorkspaceRef = useRef<HTMLElement | null>(null);
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const focusSeqRef = useRef(0);
  const watchIdRef = useRef<number | null>(null);
  const lastGpsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastGeocodedGpsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastHeadingRef = useRef<number | null>(null);
  const lastAccuracyRef = useRef<number | null>(null);
  const shouldScrollOnGpsRef = useRef(false);
  const fetchSeqRef = useRef(0);
  const manualLocationLockRef = useRef(false);
  const browseContextRef = useRef({
    browsingCityExplicitly: false,
    hasSearchedCoords: false,
    hasQuery: false,
  });
  useEffect(() => {
    browseContextRef.current = {
      browsingCityExplicitly,
      hasSearchedCoords: Boolean(searchedCoords),
      hasQuery: Boolean(debouncedQuery),
    };
  }, [browsingCityExplicitly, searchedCoords, debouncedQuery]);
  const citiesRef = useRef(cities);
  useEffect(() => {
    citiesRef.current = cities;
  }, [cities]);

  const [khanawals, setKhanawals] = useState<Khanawal[]>([]);
  const [nearestFallback, setNearestFallback] = useState<Khanawal[]>([]);
  const [fallbackApplied, setFallbackApplied] = useState(false);
  const [searchedAreaLabel, setSearchedAreaLabel] = useState<string | null>(null);
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nowClock, setNowClock] = useState<Date | null>(null);

  useEffect(() => {
    queueMicrotask(() => setNowClock(new Date()));
    const id = setInterval(() => setNowClock(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const [loginOpen, setLoginOpen] = useState(false);
  const [authRole, setAuthRole] = useState<AuthRole>("CUSTOMER");
  const [authMode, setAuthMode] = useState<AuthMode>("LOGIN");
  const [authLockRole, setAuthLockRole] = useState(true);
  const [authAllowedRoles, setAuthAllowedRoles] = useState<AuthRole[] | undefined>(undefined);

  function openAuth(
    role: AuthRole,
    mode: AuthMode,
    lock = true,
    allowed?: AuthRole[]
  ) {
    setAuthRole(role);
    setAuthMode(mode);
    setAuthLockRole(lock);
    setAuthAllowedRoles(allowed);
    setLoginOpen(true);
  }

  const t = TRANSLATIONS[lang];
  const h = HOME_EXTRA_I18N[lang];
  const tr = useAutoTranslate(lang, [
    ...cities.map((c) => c.name),
    locationLabel,
    ...(khanawals.length > 0 ? khanawals : nearestFallback).flatMap((k) => [
      k.name,
      k.area,
      k.badgeTag,
    ]),
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      // Do not overwrite GPS query bypass when search bar holds auto-filled GPS display text
      setDebouncedQuery(gpsDisplayLabel ? "" : searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, gpsDisplayLabel]);

  const loadKhanawals = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    await Promise.resolve();
    if (seq !== fetchSeqRef.current) return;
    setLoadingList(true);
    setLoadError(null);
    try {
      const effectiveQuery = gpsDisplayLabel ? "" : debouncedQuery;
      const params = new URLSearchParams({
        city,
        type: mealFilter,
        q: effectiveQuery,
        maxDistance: withinCity ? "city" : String(radiusKm),
        sort: sortBy,
      });
      if (userCoords) {
        params.set("lat", String(userCoords.lat));
        params.set("lng", String(userCoords.lng));
      }
      if (searchedCoords) {
        params.set("searchLat", String(searchedCoords.lat));
        params.set("searchLng", String(searchedCoords.lng));
      }
      if (browsingCityExplicitly) {
        params.set("browseCity", "1");
      }
      if (locationMode === "gps" && userCoords && !browsingCityExplicitly && !effectiveQuery && !searchedCoords) {
        params.set("gpsActive", "1");
      }
      const res = await apiFetch<{
        khanawals: Khanawal[];
        nearestFallback?: Khanawal[];
        fallbackApplied?: boolean;
        isRemoteBrowse?: boolean;
        searchedLocalityLabel?: string | null;
        centerCoords?: { lat: number; lng: number };
        cities?: CityItem[];
        ads: AdCampaign[];
      }>(`/api/khanawals?${params.toString()}`);
      if (seq !== fetchSeqRef.current) return;
      setKhanawals(res.khanawals);
      setNearestFallback(res.nearestFallback || []);
      setFallbackApplied(Boolean(res.fallbackApplied));
      setIsRemoteBrowse(Boolean(res.isRemoteBrowse));
      setSearchedAreaLabel(res.searchedLocalityLabel || null);
      if (Array.isArray(res.cities) && res.cities.length > 0) {
        setCities(res.cities);
      }
      if (res.centerCoords) {
        setMapCenter(res.centerCoords);
      }
      setAds(res.ads);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      setKhanawals([]);
      setNearestFallback([]);
      setFallbackApplied(false);
      setIsRemoteBrowse(false);
      setSearchedAreaLabel(null);
      setLoadError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to connect to the Khaanawal API server."
      );
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoadingList(false);
      }
    }
  }, [
    city,
    mealFilter,
    debouncedQuery,
    radiusKm,
    withinCity,
    sortBy,
    userCoords,
    searchedCoords,
    browsingCityExplicitly,
    locationMode,
    gpsDisplayLabel,
    setCities,
  ]);

  useEffect(() => {
    if (getStoredToken()) {
      apiFetch<{ user: User }>("/api/auth/me")
        .then((res) => {
          setUser(res.user);
        })
        .catch(() => {
          clearStoredAuth();
        });
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadKhanawals();
    });
  }, [loadKhanawals]);

  const stopLiveLocation = useCallback(
    (nextCity?: string) => {
      if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      manualLocationLockRef.current = true;
      lastGpsRef.current = null;
      shouldScrollOnGpsRef.current = false;
      setLocatingGps(false);
      setGpsDisplayLabel(null);
      setGpsAccuracyNote(null);
      setSearchQuery("");
      setDebouncedQuery("");
      setSearchedCoords(null);
      setBrowsingCityExplicitly(false);
      setIsRemoteBrowse(false);
      setUserCoords(null);
      setUserLocationLabel(null);
      setLiveCityName(null);
      setLocationMode("city");
      const targetCity = nextCity || city;
      const list = citiesRef.current;
      const cityMeta = list.find((c) => c.name === targetCity) || list[0] || FALLBACK_CITIES[0];
      setMapCenter({ lat: cityMeta.lat, lng: cityMeta.lng });
      setLocationLabel(cityMeta.defaultArea || targetCity);
    },
    [city]
  );

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  function handleCitySelect(nextCity: string) {
    // Clicking a city tab switches WHICH city's shops you browse without erasing your real Pune/GPS location
    setCity(nextCity);
    setSearchQuery("");
    setDebouncedQuery("");
    setGpsDisplayLabel(null);
    setSearchedCoords(null);
    setSearchedAreaLabel(null);
    setBrowsingCityExplicitly(true);
    const list = citiesRef.current;
    const cityMeta = list.find((c) => c.name === nextCity) || list[0] || FALLBACK_CITIES[0];
    setMapCenter({ lat: cityMeta.lat, lng: cityMeta.lng });
    setLocationLabel(cityMeta.defaultArea || nextCity);
  }

  function handleDropLocation(lat: number, lng: number) {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    manualLocationLockRef.current = true;
    lastGpsRef.current = { lat, lng };
    setLocatingGps(false);
    setGpsDisplayLabel(null);
    setGpsAccuracyNote(null);
    setSearchQuery("");
    setDebouncedQuery("");
    setSearchedCoords(null);
    setBrowsingCityExplicitly(false);
    setIsRemoteBrowse(false);
    setLocationMode("pin");
    setUserCoords({ lat, lng });
    const pinText = `Dropped pin (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
    setUserLocationLabel(pinText);
    setMapCenter({ lat, lng });
    setLocationLabel(pinText);
  }

  const scrollToMapAndResults = useCallback(() => {
    const target = resultsSectionRef.current || mapWorkspaceRef.current;
    if (!target) return;
    const headerOffset = 72;
    const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, []);

  // Attach Google Places Autocomplete to the hero search input when SDK key is available
  useEffect(() => {
    let active = true;
    let listener: unknown = null;
    let gmapsInstance: { event?: { removeListener: (l: unknown) => void } } | null = null;

    loadGoogleMaps()
      .then((gmaps) => {
        if (!active || !searchInputRef.current || !gmaps?.places?.Autocomplete) return;
        gmapsInstance = gmaps;
        const ac = new gmaps.places.Autocomplete(searchInputRef.current, {
          componentRestrictions: { country: "in" },
          fields: ["geometry", "name", "formatted_address", "address_components"],
        });
        listener = ac.addListener("place_changed", () => {
          const place = ac.getPlace();
          const loc = place?.geometry?.location;
          if (!loc) return;
          const pLat = Number(loc.lat().toFixed(6));
          const pLng = Number(loc.lng().toFixed(6));
          const label =
            String(place?.name || "").trim() ||
            String(place?.formatted_address || "").split(",").slice(0, 2).join(", ").trim() ||
            `Selected Place (${pLat.toFixed(3)}, ${pLng.toFixed(3)})`;

          // Selecting a place in search browses kitchens there without overwriting user's real GPS/pin
          setGpsDisplayLabel(null);
          setSearchedCoords({ lat: pLat, lng: pLng });
          setBrowsingCityExplicitly(false);
          setMapCenter({ lat: pLat, lng: pLng });
          setLocationLabel(label);
          setSearchQuery(label);
          setDebouncedQuery(label);
          scrollToMapAndResults();
        });
      })
      .catch(() => {
        // If browser Google Maps key isn't set yet, normal search still works via backend
      });

    return () => {
      active = false;
      if (listener && gmapsInstance?.event) {
        gmapsInstance.event.removeListener(listener);
      }
    };
  }, [scrollToMapAndResults]);

  const applyResolvedCoordinates = useCallback(
    async (
      lat: number,
      lng: number,
      shouldScroll: boolean,
      accuracyMeters?: number,
      headingDeg?: number | null,
      isMovementTick = false
    ) => {
      if (manualLocationLockRef.current) return;
      const next = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      lastGpsRef.current = next;
      if (typeof accuracyMeters === "number" && Number.isFinite(accuracyMeters)) {
        lastAccuracyRef.current = accuracyMeters;
      }
      const validHeading =
        headingDeg !== null && headingDeg !== undefined && Number.isFinite(headingDeg)
          ? headingDeg
          : null;
      lastHeadingRef.current = validHeading;
      setUserAccuracyMeters(
        typeof accuracyMeters === "number" && Number.isFinite(accuracyMeters) ? accuracyMeters : null
      );
      setUserHeadingDeg(validHeading);
      setLocationMode("gps");
      setUserCoords(next);
      setLocatingGps(false);

      const isBrowsingElsewhere =
        browseContextRef.current.browsingCityExplicitly ||
        browseContextRef.current.hasSearchedCoords ||
        browseContextRef.current.hasQuery;

      if (!isMovementTick || !isBrowsingElsewhere) {
        setMapCenter(next);
      }
      if (typeof accuracyMeters === "number" && accuracyMeters > 5000) {
        setGpsAccuracyNote(
          `Approximate network location (±${Math.round(accuracyMeters / 1000)} km). Click map or search your area for exact distance.`
        );
      } else {
        setGpsAccuracyNote(null);
      }

      if (shouldScroll) {
        shouldScrollOnGpsRef.current = false;
        scrollToMapAndResults();
      }

      // Skip reverse-geocode spam on small walking steps (< 100m) during live tracking
      if (
        isMovementTick &&
        lastGeocodedGpsRef.current &&
        approxMetersBetween(lastGeocodedGpsRef.current, next) < 100
      ) {
        return;
      }

      let readable = "";
      let resolvedCity = "";

      try {
        const geo = await apiFetch<{ label: string; area: string; city: string }>(
          `/api/khanawals/reverse-geocode?lat=${next.lat}&lng=${next.lng}`
        );
        if (geo?.label) readable = geo.label;
        if (geo?.city) resolvedCity = geo.city;
      } catch {
        // Fallback to browser Google Geocoder if configured
      }

      if (manualLocationLockRef.current) return;

      if (!readable) {
        try {
          const gmaps = await loadGoogleMaps();
          if (gmaps?.Geocoder) {
            const geocoder = new gmaps.Geocoder();
            const gRes = await geocoder.geocode({ location: { lat: next.lat, lng: next.lng } });
            const first = gRes?.results?.[0];
            if (first) {
              const comps = Array.isArray(first.address_components) ? first.address_components : [];
              const findComp = (types: string[]) =>
                comps.find((c: { types?: string[]; long_name?: string }) =>
                  Array.isArray(c.types) && types.some((t) => c.types?.includes(t))
                )?.long_name || "";
              const areaPart = findComp(["sublocality_level_1", "sublocality", "neighborhood"]);
              const cityPart = findComp(["locality", "administrative_area_level_2"]);
              const parts = [
                ...new Set([areaPart, cityPart].filter(Boolean).map((s: string) => s.trim())),
              ];
              readable =
                parts.join(", ") ||
                (first.formatted_address
                  ? String(first.formatted_address).split(",").slice(0, 2).join(", ").trim()
                  : "");
              if (cityPart) resolvedCity = cityPart;
            }
          }
        } catch {
          // Google Maps browser key optional — fallback label handled below
        }
      }

      if (manualLocationLockRef.current) return;

      if (!readable) {
        readable = `GPS (${next.lat.toFixed(3)}, ${next.lng.toFixed(3)})`;
      }
      lastGeocodedGpsRef.current = next;
      setUserLocationLabel(readable);

      // On background live-tracking steps while user is browsing Nashik/other areas, keep their view untouched
      if (isMovementTick && isBrowsingElsewhere) {
        return;
      }

      setLocationLabel(readable);
      setGpsDisplayLabel(readable);
      setSearchedCoords(null);
      setBrowsingCityExplicitly(false);
      setIsRemoteBrowse(false);
      setSearchQuery(readable);
      setDebouncedQuery("");

      let matchedCity = resolvedCity
        ? citiesRef.current.find(
            (c) =>
              c.name.toLowerCase() === resolvedCity.toLowerCase() ||
              resolvedCity.toLowerCase().includes(c.name.toLowerCase())
          )
        : undefined;

      if (!matchedCity && citiesRef.current.length > 0) {
        let bestDist = Infinity;
        for (const c of citiesRef.current) {
          const d = approxMetersBetween(next, { lat: c.lat, lng: c.lng });
          if (d < bestDist && d <= 55_000) {
            bestDist = d;
            matchedCity = c;
          }
        }
      }
      if (matchedCity) {
        setCity(matchedCity.name);
        setLiveCityName(matchedCity.name);
      } else if (resolvedCity) {
        setLiveCityName(resolvedCity.trim());
      }
    },
    [scrollToMapAndResults]
  );

  const requestLiveLocation = useCallback(
    (options?: { scrollToResults?: boolean; fromGate?: boolean; silentToast?: boolean }) => {
      const scrollToResults = options?.scrollToResults ?? true;
      const fromGate = options?.fromGate ?? false;
      const silentToast = options?.silentToast ?? false;

      if (typeof navigator === "undefined" || !navigator.geolocation) {
        const msg = "Geolocation is not supported in your browser.";
        if (fromGate) {
          setLocationGateRequesting(false);
          setLocationGateError(msg);
        } else {
          showToast.error(msg, "Location unavailable");
        }
        return;
      }

      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }

      manualLocationLockRef.current = false;
      shouldScrollOnGpsRef.current = scrollToResults;
      setLocatingGps(true);
      if (fromGate) {
        setLocationGateRequesting(true);
        setLocationGateError(null);
      }
      setLocationMode("gps");
      setSearchedCoords(null);
      setBrowsingCityExplicitly(false);
      setIsRemoteBrowse(false);
      setLocationLabel("Live GPS tracking");
      setUserLocationLabel("Live GPS tracking");
      setGpsDisplayLabel("Live GPS tracking");
      setSearchQuery("Detecting your location...");
      setDebouncedQuery("");
      setSortBy("nearest");

      const startWatch = () => {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (watchPos) => {
            const next = {
              lat: Number(watchPos.coords.latitude.toFixed(6)),
              lng: Number(watchPos.coords.longitude.toFixed(6)),
            };
            const movedEnough =
              !lastGpsRef.current || approxMetersBetween(lastGpsRef.current, next) >= 5;
            const accuracyImproved =
              typeof watchPos.coords.accuracy === "number" &&
              Number.isFinite(watchPos.coords.accuracy) &&
              (lastAccuracyRef.current === null ||
                watchPos.coords.accuracy < lastAccuracyRef.current * 0.75);
            const headingChanged =
              watchPos.coords.heading !== null &&
              Number.isFinite(watchPos.coords.heading) &&
              (lastHeadingRef.current === null ||
                Math.abs(watchPos.coords.heading - lastHeadingRef.current) >= 15);
            if (movedEnough || accuracyImproved || headingChanged) {
              applyResolvedCoordinates(
                watchPos.coords.latitude,
                watchPos.coords.longitude,
                false,
                watchPos.coords.accuracy,
                watchPos.coords.heading,
                true
              );
            }
          },
          () => {
            // Keep current fix if background watch times out
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
        );
      };

      const onGpsSuccess = (pos: GeolocationPosition) => {
        if (fromGate) {
          setLocationGateRequesting(false);
          setLocationGateError(null);
          setLocationGateOpen(false);
        }
        applyResolvedCoordinates(
          pos.coords.latitude,
          pos.coords.longitude,
          shouldScrollOnGpsRef.current,
          pos.coords.accuracy,
          pos.coords.heading,
          false
        );
        startWatch();
        if (!silentToast) {
          showToast.success(
            "Live Google-style location tracking is active on the map.",
            "Live Location Enabled"
          );
        }
      };

      const handleFinalFailure = (message: string) => {
        setLocatingGps(false);
        shouldScrollOnGpsRef.current = false;
        setSearchQuery("");
        stopLiveLocation(city);
        if (fromGate) {
          setLocationGateRequesting(false);
          setLocationGateError(message);
          setLocationGateOpen(true);
        } else {
          showToast.error(message, "Location Access");
        }
      };

      // High accuracy first so desktop/mobile don't jump to coarse ISP tower cities (like Nashik)
      navigator.geolocation.getCurrentPosition(
        onGpsSuccess,
        (err) => {
          if (err?.code === 1) {
            handleFinalFailure(
              "Location permission was denied. Please allow location access in your browser bar (lock/location icon) and click Allow Live Location."
            );
            return;
          }
          // Retry once without high-accuracy timeout; avoid unreliable IP geolocation hubs
          navigator.geolocation.getCurrentPosition(
            onGpsSuccess,
            () => {
              handleFinalFailure(
                "Unable to read device GPS right now. Please tap Allow Live Location again or continue with city selection."
              );
            },
            { enableHighAccuracy: false, maximumAge: 0, timeout: 8000 }
          );
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
      );
    },
    [applyResolvedCoordinates, city, stopLiveLocation]
  );

  function handleUseLocation() {
    requestLiveLocation({ scrollToResults: true, fromGate: false });
  }

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((perm) => {
          if (perm.state === "granted") {
            setLocationGateOpen(false);
            requestLiveLocation({ scrollToResults: false, fromGate: true, silentToast: true });
          } else if (perm.state === "prompt") {
            // Immediately trigger browser's native Allow Location popup on entry behind the gate
            setLocationGateOpen(true);
            requestLiveLocation({ scrollToResults: false, fromGate: true });
          } else {
            setLocationGateOpen(true);
            setLocationGateError(
              "Location access is blocked in your browser. Allow Location in your browser settings and tap Try Again, or continue with city selection."
            );
          }
        })
        .catch(() => {
          setLocationGateOpen(true);
          requestLiveLocation({ scrollToResults: false, fromGate: true });
        });
    } else {
      queueMicrotask(() => {
        setLocationGateOpen(true);
        requestLiveLocation({ scrollToResults: false, fromGate: true });
      });
    }
    // Run once on initial page entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLogout() {
    clearStoredAuth();
    setUser(null);
  }

  return (
    <div className="min-h-screen bg-white text-[#202b24]">
      <Header
        lang={lang}
        onChangeLang={setLang}
        user={user}
        onOpenLogin={() => openAuth("CUSTOMER", "LOGIN", true)}
        onLogout={handleLogout}
      />

      {/* STEP 1: Modern Animated Advertisement Carousel */}
      <AdCarousel
        ads={ads}
        city={city}
        lang={lang}
        mealFilter={mealFilter}
        loading={loadingList}
        onSelectKhanawal={(slug) => router.push(`/khanawal/${slug}`)}
        onExploreKitchens={() =>
          resultsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
        onOpenEnroll={() => openAuth("VENDOR", "SIGNUP", false, ["VENDOR", "ADMIN"])}
      />

      <main className="w-full px-3 sm:px-5">
        {/* STEP 2 & STEP 3: Modern Floating Discovery Dock (Cities + Location Search) */}
        <section
          aria-label="Cities and Location Search"
          className="mt-3 sm:mt-4 mb-5 sm:mb-7 rounded-[20px] sm:rounded-[24px] border border-[#e3e9de] bg-white p-3 sm:p-5 shadow-[0_14px_40px_-14px_rgba(32,43,36,0.09)] space-y-2.5 sm:space-y-4"
        >
          {/* STEP 2: Cities (Icon + Dropdown on Mobile, Pills on Desktop) */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            {/* Mobile City Dropdown */}
            <div className="flex sm:hidden items-center gap-2 w-full">
              <span
                className="w-9 h-9 rounded-[11px] bg-[#f4f7ef] text-[#617947] grid place-items-center shrink-0"
                aria-hidden="true"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[16px] h-[16px]"
                >
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              <div className="relative flex-1">
                <select
                  id="mobile-city-select"
                  aria-label={t.popularCities}
                  value={city}
                  onChange={(e) => handleCitySelect(e.target.value)}
                  className="w-full appearance-none rounded-[12px] border border-[#617947]/35 bg-[#f4f7ef] text-[#617947] font-bold text-[13px] px-3.5 py-2 pr-8 outline-none focus:border-[#617947]"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.name}>
                      {tr(c.name)}
                    </option>
                  ))}
                </select>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4 text-[#617947] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </div>

            {/* Desktop City Pills */}
            <div className="hidden sm:flex gap-2 items-center overflow-auto">
              <span className="text-[12px] font-bold uppercase tracking-[1.2px] text-[#738078] whitespace-nowrap mr-1">
                {t.popularCities}
              </span>
              {cities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCitySelect(c.name)}
                  className={`rounded-full px-4 py-2 text-[13px] whitespace-nowrap font-semibold cursor-pointer transition ${city === c.name
                    ? "bg-[#617947] text-white shadow-[0_6px_16px_rgba(97,121,71,0.24)]"
                    : "border border-[#e4e9df] bg-[#fafbf8] text-[#536058] hover:border-[#c6d3b6] hover:bg-white"
                    }`}
                >
                  {tr(c.name)}
                </button>
              ))}
            </div>
          </div>

          {/* STEP 3: Location Search & Radius */}
          <div className="flex flex-row gap-2 sm:gap-3 items-stretch">
            <label className="flex-1 min-w-0 h-[44px] sm:h-[54px] border border-[#dde3d7] rounded-[13px] sm:rounded-[15px] flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 bg-[#f9fbf7] transition focus-within:bg-white focus-within:border-[#617947] focus-within:ring-4 focus-within:ring-[#617947]/10 cursor-text">
              <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-[9px] sm:rounded-[10px] bg-[#edf1e6] text-[#617947] grid place-items-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[15px] h-[15px] sm:w-[17px] sm:h-[17px]"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  // Keep userCoords intact so searching another city still shows true distance from user's location
                  setGpsDisplayLabel(null);
                  setSearchedCoords(null);
                  setBrowsingCityExplicitly(false);
                  setSearchQuery(val);
                  if (!val.trim()) {
                    const list = citiesRef.current;
                    const cityMeta =
                      list.find((c) => c.name === city) || list[0] || FALLBACK_CITIES[0];
                    setLocationLabel(userCoords && userLocationLabel ? userLocationLabel : cityMeta.defaultArea || city);
                  } else {
                    setLocationLabel(val.trim());
                  }
                }}
                placeholder={t.searchPlaceholder}
                className="border-0 outline-0 w-full min-w-0 bg-transparent text-[13px] sm:text-[15px] text-[#202b24] placeholder:text-[#8f9991]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={(e) => {
                    e.preventDefault();
                    setSearchQuery("");
                    setDebouncedQuery("");
                    setGpsDisplayLabel(null);
                    setSearchedCoords(null);
                    setSearchedAreaLabel(null);
                    setBrowsingCityExplicitly(false);
                    if (userCoords && userLocationLabel) {
                      setLocationLabel(userLocationLabel);
                      setMapCenter(userCoords);
                    } else {
                      const list = citiesRef.current;
                      const cityMeta =
                        list.find((c) => c.name === city) || list[0] || FALLBACK_CITIES[0];
                      setMapCenter({ lat: cityMeta.lat, lng: cityMeta.lng });
                      setLocationLabel(cityMeta.defaultArea || city);
                    }
                  }}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#eaeee5] hover:bg-[#dce3d5] text-[#55645a] grid place-items-center text-[14px] sm:text-[15px] font-bold shrink-0 cursor-pointer transition"
                >
                  ×
                </button>
              )}
            </label>

            <button
              type="button"
              disabled={locatingGps}
              onClick={handleUseLocation}
              aria-label={t.useLocation.replace(/^◎\s*/, "")}
              title={t.useLocation.replace(/^◎\s*/, "")}
              className={`w-[44px] sm:w-auto h-[44px] sm:h-[54px] shrink-0 text-white rounded-[13px] sm:rounded-[15px] sm:px-5 font-semibold text-[13.5px] cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2 shadow-sm transition ${
                locatingGps
                  ? "bg-[#617947] animate-pulse"
                  : locationMode === "gps" && userCoords
                  ? "bg-[#617947] hover:bg-[#4f6439]"
                  : "bg-[#202b24] hover:bg-[#617947]"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-[18px] h-[18px] shrink-0"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3" />
                <path d="M12 19v3" />
                <path d="M2 12h3" />
                <path d="M19 12h3" />
                <circle cx="12" cy="12" r="7" />
              </svg>
              <span className="hidden sm:inline">{t.useLocation.replace(/^◎\s*/, "")}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 pt-1 text-[11.5px] sm:text-[13px] text-[#536058]">
            <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-7 gap-y-2">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto">
                <span className="text-[#738078] font-medium whitespace-nowrap">
                  <span className="sm:hidden">{h.radiusShort}</span>
                  <span className="hidden sm:inline">{h.searchRadiusPrefix} {tr(city)}:</span>
                </span>
                {[3, 5, 8].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setWithinCity(false);
                      setRadiusKm(r);
                    }}
                    className={`px-2.5 sm:px-3 py-1 rounded-full border text-[11px] sm:text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${!withinCity && radiusKm === r
                      ? "border-[#617947] bg-[#edf1e6] text-[#617947]"
                      : "border-[#e4e9df] bg-[#fafbf8] text-[#536058] hover:border-[#c6d3b6]"
                      }`}
                  >
                    {r} {h.kmUnit}
                  </button>
                ))}
                {(() => {
                  const activeCityVar =
                    searchedAreaLabel && !browsingCityExplicitly
                      ? searchedAreaLabel.split(",")[0].trim()
                      : browsingCityExplicitly || !userCoords
                      ? city
                      : liveCityName || city;
                  return (
                    <button
                      type="button"
                      onClick={() => setWithinCity(true)}
                      className={`px-2.5 sm:px-3 py-1 rounded-full border text-[11px] sm:text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${withinCity
                        ? "border-[#617947] bg-[#edf1e6] text-[#617947]"
                        : "border-[#e4e9df] bg-[#fafbf8] text-[#536058] hover:border-[#c6d3b6]"
                        }`}
                    >
                      {h.within} {tr(activeCityVar)}
                    </button>
                  );
                })()}
              </div>

              <span className="hidden sm:block h-5 w-px bg-[#dfe5d9]" aria-hidden="true" />

              <div
                className="inline-flex max-w-full overflow-x-auto gap-1 bg-[#e8ede3] p-1 rounded-full"
                role="group"
                aria-label={t.selectMealType}
              >
                {(
                  [
                    { value: "all", label: t.allMeals },
                    { value: "veg", label: t.veg },
                    { value: "nonveg", label: t.nonVeg },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setMealFilter(option.value)}
                    className={`rounded-full px-2.5 sm:px-3.5 py-1 text-[11.5px] sm:text-[13px] font-semibold whitespace-nowrap cursor-pointer transition ${mealFilter === option.value
                      ? "bg-white text-[#617947] shadow-sm"
                      : "bg-transparent text-[#55645a] hover:text-[#202b24]"
                      }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <span className="text-[12px] text-[#738078] whitespace-nowrap truncate flex items-center gap-2">
              <span>
                {isRemoteBrowse && userCoords ? "Your location:" : h.activeAreaPrefix}{" "}
                <b className="text-[#202b24]">
                  {isRemoteBrowse && userLocationLabel
                    ? userLocationLabel
                    : searchedAreaLabel
                    ? searchedAreaLabel
                    : locationLabel === "Live GPS tracking"
                    ? h.liveGpsTracking
                    : tr(locationLabel)}
                </b>
              </span>
              {userCoords && (
                <button
                  type="button"
                  onClick={() => stopLiveLocation(city)}
                  className="text-[#617947] font-semibold underline cursor-pointer"
                >
                  {h.reset}
                </button>
              )}
            </span>
          </div>
          {gpsAccuracyNote && (
            <div className="text-[11.5px] text-[#9a4d17] bg-[#fff7ed] border border-[#f2cca8] rounded-[10px] px-3 py-1.5">
              {gpsAccuracyNote}
            </div>
          )}
        </section>

        {/* STEP 5: Map & List Showing Places */}
        <div
          ref={resultsSectionRef}
          className="flex justify-between items-end pt-[4px] pb-[14px] max-[520px]:items-center max-[520px]:gap-[10px]"
        >
          <div className="min-w-0">
            <h2 className="font-playfair font-bold text-[28px] max-[520px]:text-[22px] m-0">
              {t.resultsHeading}
            </h2>
            <p className="text-[#738078] mt-[4px] mb-0 text-[13px] sm:text-[14px]">
              {isRemoteBrowse && userCoords
                ? `Showing Khaanawals in ${tr(searchedAreaLabel || locationLabel)} · Distance from ${
                    userLocationLabel || "your location"
                  }`
                : `${h.showingNearPrefix} ${
                    locationLabel === "Live GPS tracking" ? h.liveGpsTracking : tr(locationLabel)
                  } · ${
                    withinCity
                      ? `${h.within} ${tr(liveCityName && !browsingCityExplicitly && userCoords ? liveCityName : city)}`
                      : `${h.within} ${radiusKm} ${h.kmUnit}`
                  }`}
            </p>
          </div>
          <select
            aria-label="Sort results"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="shrink-0 border border-[#dfe5d9] rounded-full px-3 sm:px-4 py-1.5 sm:py-2 bg-white text-[#536058] text-[12px] sm:text-[13px] font-semibold shadow-xs cursor-pointer"
          >
            <option value="recommended">{h.recommended}</option>
            <option value="nearest">{h.nearestFirst}</option>
            <option value="top_rated">{h.topRated}</option>
          </select>
        </div>

        {/* Workspace: Illustrative Map + Scrollable List */}
        <section
          ref={mapWorkspaceRef}
          className="grid grid-cols-1 min-[851px]:grid-cols-2 min-[851px]:h-[560px] border border-[#dfe5d9] rounded-[24px] max-[520px]:rounded-[18px] overflow-hidden shadow-[0_20px_55px_-16px_rgba(32,43,36,0.12)] mb-[40px]"
        >
          {/* Live Interactive Street Map (Google Maps JS API + Live Traffic) */}
          <KhanawalLiveMap
            khanawals={khanawals.length > 0 ? khanawals : nearestFallback}
            centerLat={mapCenter.lat}
            centerLng={mapCenter.lng}
            userLat={userCoords ? userCoords.lat : null}
            userLng={userCoords ? userCoords.lng : null}
            userAccuracy={userAccuracyMeters}
            userHeading={userHeadingDeg}
            radiusKm={radiusKm}
            withinCity={withinCity}
            fallbackApplied={fallbackApplied}
            isRemoteBrowse={isRemoteBrowse}
            isLiveGps={locationMode === "gps" && Boolean(userCoords) && !isRemoteBrowse}
            isPinnedLocation={locationMode === "pin" && Boolean(userCoords) && !isRemoteBrowse}
            locationLabel={searchedAreaLabel || locationLabel}
            userLocationLabel={userLocationLabel}
            hoveredId={hoveredId}
            focusRequest={focusRequest}
            onHover={setHoveredId}
            onSelectKhanawal={(slug) => router.push(`/khanawal/${slug}`)}
            onDropLocation={handleDropLocation}
            onRequestLiveLocation={handleUseLocation}
            onStopLiveLocation={() => stopLiveLocation(city)}
          />

          {/* List */}
          <div className="overflow-auto p-[18px] max-[520px]:p-[12px] max-[850px]:max-h-[630px] bg-[#fafbf8]">
            <div className="flex justify-between items-center mb-3.5 px-1">
              <strong className="text-[15px]">
                {loadingList
                  ? h.loadingKitchens
                  : fallbackApplied
                    ? `0 ${h.within} ${radiusKm} ${h.kmUnit} · ${nearestFallback.length}`
                    : `${khanawals.length} ${h.khanawalsNearby}`}
              </strong>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#edf1e6] text-[#617947]">
                {h.liveVerified}
              </span>
            </div>

            {!loadingList && !loadError && fallbackApplied && nearestFallback.length > 0 && (
              <div className="mb-3 rounded-[14px] border border-[#e5d9be] bg-[#fff9ec] px-3.5 py-2.5 text-[12px] text-[#7a5418] flex flex-wrap items-center justify-between gap-2">
                <span>
                  No kitchens within <b>{radiusKm} {h.kmUnit}</b> of{" "}
                  <b>{searchedAreaLabel || (locationLabel === "Live GPS tracking" ? h.liveGpsTracking : tr(locationLabel))}</b> — showing {nearestFallback.length} nearest kitchens
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {radiusKm < 8 && (
                    <button
                      type="button"
                      onClick={() => setRadiusKm(8)}
                      className="px-2.5 py-1 rounded-full bg-white border border-[#dcc89c] font-bold text-[11px] cursor-pointer"
                    >
                      Expand 8 {h.kmUnit}
                    </button>
                  )}
                  {userCoords && (
                    <button
                      type="button"
                      onClick={() => stopLiveLocation(city)}
                      className="px-2.5 py-1 rounded-full bg-[#617947] text-white font-bold text-[11px] cursor-pointer"
                    >
                      {h.resetToCityPrefix} {tr(city)}
                    </button>
                  )}
                </div>
              </div>
            )}

            {!loadingList && loadError ? (
              <div className="rounded-[16px] border border-[#f2c4bf] bg-[#fff5f4] p-4 text-[13.5px] text-[#7c2f27] space-y-2.5">
                <div className="font-bold">Could not load kitchens</div>
                <p className="m-0 text-[#5e3a36]">
                  {loadError} Make sure the backend server is running on port 4000.
                </p>
                <button
                  type="button"
                  onClick={loadKhanawals}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white px-4 py-1.5 text-[12.5px] font-semibold cursor-pointer transition"
                >
                  Retry
                </button>
              </div>
            ) : !loadingList && khanawals.length === 0 && nearestFallback.length === 0 ? (
              <div className="rounded-[16px] border border-[#dfe5d9] bg-white p-5 text-center space-y-3 my-2">
                <div className="text-[14px] font-bold text-[#202b24]">
                  No Khaanawals found within {radiusKm} {h.kmUnit}
                </div>
                <p className="text-[12.5px] text-[#738078] m-0">
                  {mealFilter !== "all"
                    ? h.noFilterMatches
                    : `No kitchens are currently inside ${radiusKm} ${h.kmUnit} of ${
                        searchedAreaLabel ||
                        (locationLabel === "Live GPS tracking" ? h.liveGpsTracking : tr(locationLabel))
                      }.`}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {!withinCity && radiusKm < 8 && (
                    <button
                      type="button"
                      onClick={() => {
                        setWithinCity(false);
                        setRadiusKm(8);
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#edf1e6] hover:bg-[#dfe8d3] border border-[#c6d3b6] text-[#4f6439] font-bold text-[12px] cursor-pointer"
                    >
                      Expand to 8 {h.kmUnit}
                    </button>
                  )}
                  {!withinCity && (
                    <button
                      type="button"
                      onClick={() => setWithinCity(true)}
                      className="px-3.5 py-1.5 rounded-full bg-[#edf1e6] hover:bg-[#dfe8d3] border border-[#c6d3b6] text-[#4f6439] font-bold text-[12px] cursor-pointer"
                    >
                      {h.within} {tr(liveCityName && !browsingCityExplicitly && userCoords ? liveCityName : city)}
                    </button>
                  )}
                  {mealFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setMealFilter("all")}
                      className="px-3.5 py-1.5 rounded-full bg-white border border-[#dfe5d9] text-[#35423a] font-semibold text-[12px] cursor-pointer"
                    >
                      Show All Meals
                    </button>
                  )}
                  {userCoords && (
                    <button
                      type="button"
                      onClick={() => stopLiveLocation(city)}
                      className="px-3.5 py-1.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[12px] cursor-pointer"
                    >
                      {h.resetToCityPrefix} {tr(city)}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              (khanawals.length > 0 ? khanawals : nearestFallback).map((v) => {
                const openStatus = nowClock ? getShopOpenStatus(v.hours, nowClock) : null;
                const openLabel = openStatus ? getLocalizedOpenStatusText(openStatus, lang) : null;
                return (
                <article
                  key={v.id}
                  onMouseEnter={() => setHoveredId(v.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => router.push(`/khanawal/${v.slug}`)}
                  className={`grid grid-cols-[142px_1fr] max-[850px]:grid-cols-[120px_1fr] max-[520px]:grid-cols-[92px_1fr] gap-[14px] max-[520px]:gap-[10px] p-3 max-[520px]:p-2.5 rounded-[18px] sm:rounded-[20px] mb-3 transition cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-10px_rgba(97,121,71,0.14)] ${hoveredId === v.id
                    ? "bg-[#f4f7ef] border border-[#617947] shadow-[0_14px_30px_-10px_rgba(97,121,71,0.18)]"
                    : "bg-white border border-[#e5eae0] hover:border-[#b3c4a0]"
                    }`}
                >
                  <div className="h-[148px] max-[850px]:h-[135px] max-[520px]:h-[112px] rounded-[12px] sm:rounded-[14px] overflow-hidden relative">
                    <img
                      src={v.coverImage}
                      alt={`Home style food at ${v.name}`}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-2 left-2 rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-1 text-[10px] font-bold shadow-xs ${v.kind === "nonveg"
                        ? "text-[#b9493f]"
                        : v.kind === "both"
                          ? "text-[#9c6318]"
                          : "text-[#617947]"
                        }`}
                    >
                      {localizeKindLabel(v.kind, lang, v.typeLabel)}
                    </span>
                  </div>

                  <div className="min-w-0 flex flex-col">
                    <div className="flex justify-between gap-1 items-start">
                      <div className="min-w-0">
                        <h3 className="mt-[1px] mb-1 text-[16px] max-[520px]:text-[13.5px] font-bold tracking-[-0.25px]">
                          {tr(v.name)}
                        </h3>
                        <p className="text-[#738078] text-[12px] max-[520px]:text-[11px] mt-0 mb-1">
                          {tr(v.area)}
                        </p>
                      </div>
                      <span className="text-[#617947] bg-[#f4f7ef] px-2 py-0.5 rounded-full text-[12px] max-[520px]:text-[11px] font-bold whitespace-nowrap">
                        ★ {v.rating}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      {openStatus && openLabel && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full text-[10.5px] max-[520px]:text-[9.5px] px-2 py-0.5 font-bold border ${
                            openStatus.isOpen
                              ? "bg-[#edf1e6] text-[#617947] border-[#c6d3b6]"
                              : "bg-[#fdf1ef] text-[#a73c31] border-[#efc4be]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              openStatus.isOpen ? "bg-[#20a153]" : "bg-[#d9483b]"
                            }`}
                          />
                          {openLabel.statusWord} · {openLabel.timingNote}
                        </span>
                      )}
                      <span className="self-start bg-[#f4f7ef] text-[#5d6f49] rounded-full text-[10px] max-[520px]:text-[9px] px-2.5 py-1 font-bold">
                        ✦ {tr(v.badgeTag)}
                      </span>
                      {mealFilter === "all" && v.kind === "both" && (
                        <span className="self-start bg-[#fcf3df] text-[#9c6318] rounded-full text-[10px] max-[520px]:text-[9px] px-2.5 py-1 font-bold">
                          ★ {h.mixKitchenPick}
                        </span>
                      )}
                    </div>

                    {v.hours && (
                      <div className="text-[11px] max-[520px]:text-[10px] text-[#6d7a72] mt-1.5 truncate">
                        🕒 {v.hours}
                      </div>
                    )}

                    <div className="flex justify-between items-end mt-auto pt-2 gap-2">
                      <span className="text-[12px] max-[520px]:text-[11px] text-[#58645d]">
                        {v.distanceKm} {h.kmUnit} · {v.travelTimeMin} {h.minUnit}
                        <br />
                        <b className="text-[#202b24]">{v.priceRange}</b>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          title="Locate on map & show directions"
                          onClick={(e) => {
                            e.stopPropagation();
                            focusSeqRef.current += 1;
                            setFocusRequest({ id: v.id, seq: focusSeqRef.current });
                            mapWorkspaceRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "nearest",
                            });
                          }}
                          className="border border-[#c6d3b6] bg-[#f4f7ef] hover:bg-[#edf1e6] text-[#617947] rounded-full px-2.5 py-2 max-[520px]:px-2 max-[520px]:py-1.5 text-[11.5px] max-[520px]:text-[10.5px] font-semibold cursor-pointer transition"
                        >
                          📍 {h.mapBtn}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/khanawal/${v.slug}`);
                          }}
                          className="bg-[#617947] hover:bg-[#4f6439] text-white rounded-full px-3.5 py-2 max-[520px]:px-2.5 max-[520px]:py-1.5 text-[12px] max-[520px]:text-[11px] font-semibold cursor-pointer transition"
                        >
                          {h.viewMenu}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
                );
              })
            )}
          </div>
        </section>

        {/* How It Works — Wavy Road Illustrated Steps */}
        <HowItWorksRoad
          howTitle={t.howTitle}
          howSub={t.howSub}
          step1Title={t.step1Title}
          step1Desc={t.step1Desc}
          step2Title={t.step2Title}
          step2Desc={t.step2Desc}
          step3Title={t.step3Title}
          step3Desc={t.step3Desc}
        />
      </main>

      {/* Footer */}
      <footer className="bg-[#f5f6f0] border-t border-[#e7e9e2] text-[#536058] text-[13px]">
        <div className="w-full px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr] gap-7 items-start">
          {/* Brand */}
          <div className="space-y-2.5">
            <img
              src={lang === "en" ? "/images/logo-en.jpg" : "/images/logo-mr.jpg"}
              alt={lang === "en" ? "Khaanawal.com" : "खानावळ.कॉम"}
              className={`${
                lang === "en"
                  ? "h-[62px] max-[520px]:h-[48px]"
                  : "h-[72px] max-[520px]:h-[56px]"
              } w-auto object-contain brightness-[1.035] mix-blend-multiply`}
            />
            <p className="text-[13px] text-[#6d7a72] m-0 max-w-[340px] leading-relaxed">
              Find the comfort of home · Homely tiffin &amp; dining kitchens near you. No Hotels &amp; No Restaurants.
            </p>
          </div>

          {/* Quick Links & Support */}
          <div className="space-y-2.5">
            <div className="text-[11.5px] font-bold uppercase tracking-[1.1px] text-[#202b24]">
              Quick Links
            </div>
            <ul className="m-0 p-0 list-none space-y-2 text-[13px]">
              <li>
                <Link href="/vendor" className="text-[#536058] font-medium hover:text-[#617947] transition">
                  {t.vendorDashboard}
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-[#536058] font-medium hover:text-[#617947] transition">
                  {t.adminPanel}
                </Link>
              </li>
              <li className="pt-0.5">
                <a
                  href="tel:+918793159153"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white px-3.5 py-1.5 text-[12.5px] font-bold transition"
                >
                  📞 {t.contactUs} · +91 87931 59153
                </a>
              </li>
            </ul>
          </div>

          {/* Social Media Links with Original Brand Logos */}
          <div className="space-y-3">
            <div className="text-[11.5px] font-bold uppercase tracking-[1.1px] text-[#202b24]">
              Follow Us
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {/* Instagram */}
              <a
                href="https://www.instagram.com/khaanawal.com27?lqvp=eW5zdmczODU0d2F1"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Khaanawal on Instagram"
                title="Instagram"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-[#e3e7dc] hover:border-[#d62976] shadow-xs transition group"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <defs>
                    <linearGradient id="ig-brand-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#feda75" />
                      <stop offset="25%" stopColor="#fa7e1e" />
                      <stop offset="55%" stopColor="#d62976" />
                      <stop offset="80%" stopColor="#962fbf" />
                      <stop offset="100%" stopColor="#4f5bd5" />
                    </linearGradient>
                  </defs>
                  <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#ig-brand-grad)" />
                  <circle cx="12" cy="12" r="4.2" fill="none" stroke="#ffffff" strokeWidth="2" />
                  <circle cx="17.2" cy="6.8" r="1.3" fill="#ffffff" />
                </svg>
                <span className="text-[12.5px] font-semibold text-[#202b24] group-hover:text-[#d62976]">
                  Instagram
                </span>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/share/1dpFjSYQEZ/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Khaanawal on Facebook"
                title="Facebook"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-[#e3e7dc] hover:border-[#1877F2] shadow-xs transition group"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <circle cx="12" cy="12" r="10.5" fill="#1877F2" />
                  <path
                    d="M13.5 19v-6.2h2.1l.35-2.4H13.5V8.85c0-.7.2-1.18 1.2-1.18h1.3V5.55c-.22-.03-1-.1-1.9-.1-1.88 0-3.17 1.15-3.17 3.25v1.7H8.8v2.4h2.13V19h2.57Z"
                    fill="#ffffff"
                  />
                </svg>
                <span className="text-[12.5px] font-semibold text-[#202b24] group-hover:text-[#1877F2]">
                  Facebook
                </span>
              </a>

              {/* YouTube */}
              <a
                href="https://youtube.com/@avinash_hodage?si=vJ4Dmxev_TLndlIh"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Watch Khaanawal on YouTube"
                title="YouTube"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white border border-[#e3e7dc] hover:border-[#FF0000] shadow-xs transition group"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <path
                    d="M22.54 7.42a2.78 2.78 0 0 0-1.95-1.96C18.88 5 12 5 12 5s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 7.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 4.58 2.78 2.78 0 0 0 1.95 1.96C5.12 19 12 19 12 19s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-4.58Z"
                    fill="#FF0000"
                  />
                  <polygon points="9.75,15.02 15.5,12 9.75,8.98" fill="#ffffff" />
                </svg>
                <span className="text-[12.5px] font-semibold text-[#202b24] group-hover:text-[#FF0000]">
                  YouTube
                </span>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-[#e4e7de] px-4 sm:px-6 py-4 text-[12px] text-[#788279] flex flex-wrap items-center justify-between gap-2">
          <span>© {nowClock ? nowClock.getFullYear() : 2026} Khaanawal.com · All rights reserved.</span>
          <span>Homely food around you</span>
        </div>
      </footer>

      {/* Full-Screen Entry Location Gate — must resolve/allow live location before viewing website UI */}
      {locationGateOpen && (
        <div
          className="fixed inset-0 z-[1300] bg-[#f7f9f4]/98 backdrop-blur-md grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-gate-title"
        >
          <div className="w-full max-w-[440px] rounded-[26px] bg-white border border-[#dfe5d9] p-6 sm:p-7 shadow-[0_24px_70px_rgba(20,28,23,0.18)] space-y-5 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-[#edf1e6] text-[#4285F4] grid place-items-center relative">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-8 h-8"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" fill="currentColor" />
                <circle cx="12" cy="12" r="7" />
                <path d="M12 2v3" />
                <path d="M12 19v3" />
                <path d="M2 12h3" />
                <path d="M19 12h3" />
              </svg>
            </div>

            <div className="space-y-2">
              <span className="inline-block rounded-full bg-[#edf1e6] text-[#4f6439] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.8px]">
                Khaanawal.com · Live Location
              </span>
              <h2
                id="location-gate-title"
                className="font-playfair font-bold text-[24px] text-[#202b24] m-0"
              >
                Allow Live Location to Enter
              </h2>
              <p className="text-[13.5px] leading-relaxed text-[#58645d] m-0">
                Please allow live location access when prompted by your browser so Khaanawal can track your live position on Google Maps and calculate real routes from where you are — even when exploring shops in other cities.
              </p>
            </div>

            {locationGateError && (
              <div className="rounded-[12px] border border-[#e7b9b2] bg-[#fdf2f0] px-3.5 py-2.5 text-[12px] text-[#8d2e25] text-left">
                {locationGateError}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={locationGateRequesting}
                onClick={() => requestLiveLocation({ scrollToResults: false, fromGate: true })}
                className="w-full rounded-full bg-[#617947] hover:bg-[#4f6439] text-white py-3.5 px-5 text-[14.5px] font-bold shadow-[0_8px_22px_rgba(97,121,71,0.3)] cursor-pointer transition disabled:opacity-65"
              >
                {locationGateRequesting
                  ? "Waiting for Live Location Permission..."
                  : "Allow Live Location & Enter"}
              </button>

              {locationGateError && (
                <button
                  type="button"
                  disabled={locationGateRequesting}
                  onClick={() => setLocationGateOpen(false)}
                  className="w-full rounded-full border border-[#dfe5d9] bg-[#fafbf8] hover:bg-[#f1f4ed] text-[#536058] py-2.5 px-4 text-[12.5px] font-semibold cursor-pointer transition"
                >
                  Continue with City Selection
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <LoginModal
        open={loginOpen}
        lang={lang}
        defaultRole={authRole}
        defaultMode={authMode}
        lockRole={authLockRole}
        allowedRoles={authAllowedRoles}
        onClose={() => setLoginOpen(false)}
        onVerified={(verifiedUser) => {
          setUser(verifiedUser);
          setLoginOpen(false);
        }}
      />
    </div>
  );
}
