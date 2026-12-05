"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CityItem } from "@/lib/types";

export const FALLBACK_CITIES: CityItem[] = [
  { id: "city-pune", name: "Pune", defaultArea: "Kothrud, Pune", lat: 18.5074, lng: 73.8077, sortOrder: 1, isActive: true },
  { id: "city-mumbai", name: "Mumbai", defaultArea: "Dadar West, Mumbai", lat: 19.0178, lng: 72.8478, sortOrder: 2, isActive: true },
  { id: "city-nashik", name: "Nashik", defaultArea: "College Road, Nashik", lat: 20.0059, lng: 73.7611, sortOrder: 3, isActive: true },
  { id: "city-kolhapur", name: "Kolhapur", defaultArea: "Rajarampuri, Kolhapur", lat: 16.6956, lng: 74.2433, sortOrder: 4, isActive: true },
  { id: "city-nagpur", name: "Nagpur", defaultArea: "Dharampeth, Nagpur", lat: 21.1418, lng: 79.0609, sortOrder: 5, isActive: true },
];

export function useCities() {
  const [cities, setCities] = useState<CityItem[]>(FALLBACK_CITIES);

  useEffect(() => {
    let active = true;
    apiFetch<{ cities?: CityItem[] }>("/api/khanawals/cities")
      .then((res) => {
        if (active && Array.isArray(res.cities) && res.cities.length > 0) {
          setCities(res.cities);
        }
      })
      .catch(() => {
        // Keep default fallback cities if backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  return { cities, setCities };
}
