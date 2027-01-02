const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const { optionalAuth } = require('../middleware/auth');
const { decryptKhanawalFields } = require('../lib/crypto');
const {
  getLiveCatalogSnapshot,
  getKitchenDetailCached,
} = require('../lib/catalogCache');
const {
  haversineKm,
  computeRelativeMapPin,
  CITY_CENTERS,
  resolveLocalityCoords,
  reverseGeocodeCoords,
  computeGoogleRoute,
  resolveGoogleMapsUrlCoords,
  fetchGooglePlacesAutocomplete,
  fetchGooglePlaceDetails,
} = require('../lib/geo');

const router = express.Router();

function sortKhanawals(list, sort, type) {
  const sorted = [...list];
  if (sort === 'nearest') {
    sorted.sort((a, b) => a.distanceKm - b.distanceKm);
  } else if (sort === 'top_rated') {
    sorted.sort((a, b) => b.rating - a.rating);
  } else if (type === 'all') {
    sorted.sort((a, b) => {
      const aMix = a.kind === 'both' ? 0 : 1;
      const bMix = b.kind === 'both' ? 0 : 1;
      return aMix - bMix || a.distanceKm - b.distanceKm || b.rating - a.rating;
    });
  } else {
    sorted.sort((a, b) => a.distanceKm - b.distanceKm || b.rating - a.rating);
  }
  return sorted;
}

// GET /api/khanawals?city=Pune&type=all&q=&maxDistance=5&sort=recommended&lat=...&lng=...
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      city = 'Pune',
      type = 'all',
      q = '',
      maxDistance = '15',
      sort = 'recommended',
      lat,
      lng,
      searchLat,
      searchLng,
      browseCity,
      gpsActive,
    } = req.query;

    const useExactGps = gpsActive === '1' || gpsActive === 'true';
    const isExplicitCityBrowse = browseCity === '1' || browseCity === 'true';
    const queryLower = useExactGps ? '' : String(q).trim().toLowerCase();
    const queryPrimaryToken = queryLower.split(',')[0].trim();
    const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const hasExplicitGeo =
      userLat !== null &&
      userLng !== null &&
      Number.isFinite(userLat) &&
      Number.isFinite(userLng);

    const sLat = searchLat !== undefined && searchLat !== '' ? Number(searchLat) : null;
    const sLng = searchLng !== undefined && searchLng !== '' ? Number(searchLng) : null;
    const hasSearchCoords =
      sLat !== null && sLng !== null && Number.isFinite(sLat) && Number.isFinite(sLng);

    // Fetch cached LIVE catalog snapshot (single-flight 30s cache across concurrent users)
    const { allLive, dbCities, allActiveAds } = await getLiveCatalogSnapshot(prisma);
    const matchedDbCity = dbCities.find(
      (c) => c.name.toLowerCase() === String(city || '').trim().toLowerCase()
    );
    const cityFallbackCoords = matchedDbCity
      ? { lat: matchedDbCity.lat, lng: matchedDbCity.lng }
      : CITY_CENTERS[String(city || 'Pune')] || CITY_CENTERS.Pune;

    const matchesKitchenNameOrDish = (k) => {
      if (!queryLower) return false;
      const menuText = (k.menuItems || []).map((m) => m.name).join(' ');
      const haystack = `${k.name} ${k.typeLabel} ${k.todaysSpecial || ''} ${menuText}`.toLowerCase();
      return haystack.includes(queryLower);
    };

    const matchesText = (k) => {
      if (!queryLower) return false;
      const menuText = (k.menuItems || []).map((m) => m.name).join(' ');
      const haystack =
        `${k.name} ${k.area} ${k.city} ${k.address} ${k.typeLabel} ${k.todaysSpecial || ''} ${menuText}`.toLowerCase();
      if (haystack.includes(queryLower)) return true;
      return Boolean(queryPrimaryToken && queryPrimaryToken.length >= 2 && haystack.includes(queryPrimaryToken));
    };

    // Match searched query against explicit searchCoords, active Cities, or localities — avoid hijacking direct kitchen/dish searches
    let searchedLocality = null;
    if (hasSearchCoords) {
      searchedLocality = {
        label: String(q).trim() || 'Selected area',
        lat: sLat,
        lng: sLng,
      };
    } else if (queryLower) {
      const citySearchMatch = dbCities.find(
        (c) =>
          c.name.toLowerCase() === queryLower ||
          (queryPrimaryToken && c.name.toLowerCase() === queryPrimaryToken) ||
          (c.defaultArea && c.defaultArea.toLowerCase().includes(queryLower))
      );
      if (citySearchMatch) {
        searchedLocality = {
          label: citySearchMatch.defaultArea || citySearchMatch.name,
          lat: citySearchMatch.lat,
          lng: citySearchMatch.lng,
        };
      } else {
        const directKitchenMatch = allLive.some(matchesKitchenNameOrDish);
        if (!directKitchenMatch) {
          searchedLocality = await resolveLocalityCoords(queryLower, String(city));
        }
      }
    }

    // Separate "where the map is browsing" (viewCoords) from "where the user actually is" (distanceOrigin)
    const viewCoords = searchedLocality
      ? { lat: searchedLocality.lat, lng: searchedLocality.lng }
      : isExplicitCityBrowse
      ? cityFallbackCoords
      : hasExplicitGeo
      ? { lat: userLat, lng: userLng }
      : cityFallbackCoords;

    const effectiveDistanceBase = hasExplicitGeo
      ? { lat: userLat, lng: userLng }
      : viewCoords;

    const isRemoteBrowse =
      hasExplicitGeo &&
      haversineKm(userLat, userLng, viewCoords.lat, viewCoords.lng) > 25;

    // When a city is selected (without text search or same-city GPS override), scope to that city (case-insensitive)
    const scopedBase =
      city &&
      city !== 'All' &&
      !searchedLocality &&
      !queryLower &&
      (isExplicitCityBrowse || !hasExplicitGeo)
        ? allLive.filter((k) => String(k.city || '').trim().toLowerCase() === String(city).trim().toLowerCase())
        : allLive;

    const withDistances = scopedBase.map((k) => {
      const hasValidCoords =
        Number.isFinite(Number(k.lat)) && Number.isFinite(Number(k.lng));
      const realDistFromUser = hasValidCoords
        ? haversineKm(effectiveDistanceBase.lat, effectiveDistanceBase.lng, k.lat, k.lng)
        : k.distanceKm;
      const distFromView = hasValidCoords
        ? haversineKm(viewCoords.lat, viewCoords.lng, k.lat, k.lng)
        : k.distanceKm;
      const travel = hasValidCoords ? Math.max(2, Math.round(realDistFromUser * 4)) : k.travelTimeMin;
      const pin = computeRelativeMapPin(viewCoords.lat, viewCoords.lng, k.lat, k.lng);
      return {
        ...k,
        distanceKm: realDistFromUser,
        travelTimeMin: travel,
        mapX: pin.mapX,
        mapY: pin.mapY,
        _geoSortDist: realDistFromUser,
        _viewDist: distFromView,
      };
    });

    const isWholeCityScope = String(maxDistance).toLowerCase() === 'city';
    const maxDist = isWholeCityScope ? 50 : parseFloat(maxDistance) || 15;
    const mealFiltered = withDistances.filter(
      (k) => type === 'all' || k.kind === type || k.kind === 'both'
    );

    // Candidate set for road-distance enrichment (top nearby kitchens by distance from view / user)
    const roadCandidates = [...mealFiltered]
      .sort((a, b) => (isRemoteBrowse ? a._viewDist - b._viewDist : a._geoSortDist - b._geoSortDist))
      .slice(0, 12);

    const roadMetricsById = new Map();
    await Promise.all(
      roadCandidates.map(async (k) => {
        if (!Number.isFinite(Number(k.lat)) || !Number.isFinite(Number(k.lng))) return;
        const route = await computeGoogleRoute({
          originLat: effectiveDistanceBase.lat,
          originLng: effectiveDistanceBase.lng,
          destLat: k.lat,
          destLng: k.lng,
          mode: 'driving',
          includePolyline: false,
          preferOsrmForBulk: false,
          forBulkList: true,
        });
        if (route) {
          roadMetricsById.set(k.id, route);
        }
      })
    );

    const enrichedMealFiltered = mealFiltered.map((k) => {
      const road = roadMetricsById.get(k.id);
      if (!road) return k;
      return {
        ...k,
        distanceKm: road.distanceKm,
        travelTimeMin: road.durationMin,
        _geoSortDist: road.distanceKm,
      };
    });

    let items = enrichedMealFiltered.filter((k) => {
      if (isWholeCityScope) {
        if (queryLower) {
          return matchesText(k) || (Boolean(searchedLocality) && k._viewDist <= 50);
        }
        const targetCity = city && city !== 'All' ? String(city).trim().toLowerCase() : '';
        return targetCity
          ? String(k.city || '').trim().toLowerCase() === targetCity || k._viewDist <= 45
          : k._viewDist <= 50;
      }
      if (queryLower) {
        // Match direct text (kitchen/dish/city) OR nearby searched locality (wider span when browsing a remote city/state)
        const searchAreaRadius = isRemoteBrowse ? Math.max(maxDist, 25) : maxDist;
        return matchesText(k) || (Boolean(searchedLocality) && k._viewDist <= searchAreaRadius);
      }
      if (isRemoteBrowse) {
        // User is in City A (e.g. Pune) browsing City B (e.g. Nashik): show kitchens in/near City B!
        return k._viewDist <= maxDist || isExplicitCityBrowse;
      }
      return k.distanceKm <= maxDist;
    });

    const fallbackApplied = false;
    const nearestFallback = [];

    items = sortKhanawals(items, sort, type).map(({ _geoSortDist, _viewDist, ...rest }) => {
      void _geoSortDist;
      void _viewDist;
      return rest;
    });

    const ads = allActiveAds
      .filter((ad) => {
        if (!city || city === 'All' || !isExplicitCityBrowse || queryLower) return true;
        return ad.city === 'All' || ad.city.toLowerCase() === String(city).toLowerCase();
      })
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

    const centerCoords = viewCoords;

    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    res.json({
      khanawals: items,
      nearestFallback,
      fallbackApplied,
      isRemoteBrowse,
      searchedLocalityLabel: searchedLocality ? searchedLocality.label : null,
      ads,
      cities: dbCities,
      userCoords: hasExplicitGeo ? { lat: userLat, lng: userLng } : null,
      centerCoords,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/reverse-geocode?lat=...&lng=... -> Resolve GPS coords to readable locality + city
router.get('/reverse-geocode', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    }
    const geo = await reverseGeocodeCoords(lat, lng);
    res.json(geo || { label: `GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`, area: '', city: '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/khanawals/route -> Google Routes API v2 (traffic-aware DRIVE or WALK route)
router.post('/route', async (req, res) => {
  try {
    const { originLat, originLng, destLat, destLng, mode = 'driving' } = req.body || {};
    if (
      ![originLat, originLng, destLat, destLng].every((v) => v !== undefined && Number.isFinite(Number(v)))
    ) {
      return res.status(400).json({ error: 'Valid origin and destination coordinates are required.' });
    }
    const route = await computeGoogleRoute({
      originLat: Number(originLat),
      originLng: Number(originLng),
      destLat: Number(destLat),
      destLng: Number(destLng),
      mode,
    });
    if (!route) {
      return res.json({ fallback: true });
    }
    res.json(route);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/cities -> Public active cities ordered by sortOrder
router.get('/cities', async (_req, res) => {
  try {
    const { dbCities } = await getLiveCatalogSnapshot(prisma);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({ cities: dbCities });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/resolve-gmb?url=... -> Expand GMB short links & extract exact lat/lng
router.get('/resolve-gmb', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ error: 'Google Maps URL is required.' });
    }
    const resolved = await resolveGoogleMapsUrlCoords(rawUrl);
    if (!resolved) {
      return res.status(422).json({
        error: 'Could not resolve coordinates from this Google Maps link. Try pasting the full place URL or picking your shop on the map.',
      });
    }
    res.json(resolved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/places-autocomplete?input=...&lat=...&lng=... -> Places API (New) autocomplete
router.get('/places-autocomplete', async (req, res) => {
  try {
    const input = String(req.query.input || '').trim();
    if (input.length < 2) {
      return res.json({ predictions: [] });
    }
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : undefined;
    const predictions = await fetchGooglePlacesAutocomplete({ input, lat, lng });
    res.json({ predictions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/place-details?placeId=... -> Places API (New) exact coordinates lookup
router.get('/place-details', async (req, res) => {
  try {
    const placeId = String(req.query.placeId || '').trim();
    if (!placeId) {
      return res.status(400).json({ error: 'placeId is required.' });
    }
    const place = await fetchGooglePlaceDetails(placeId);
    if (!place) {
      return res.status(404).json({ error: 'Place coordinates not found.' });
    }
    res.json({ place });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/:idOrSlug
router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  try {
    const key = req.params.idOrSlug;
    const payload = await getKitchenDetailCached(key, async () => {
      const khanawal = await prisma.orm.public.Khanawal
        .where((k) => or(k.id.eq(key), k.slug.eq(key)))
        .include('menuItems')
        .include('reviews', (r) =>
          r.where({ moderationStatus: 'APPROVED' }).orderBy((x) => x.createdAt.desc())
        )
        .first();

      if (!khanawal) return null;

      const emojiCounts = { BAD: 0, GOOD: 0, VERY_GOOD: 0 };
      const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const r of khanawal.reviews) {
        if (emojiCounts[r.emojiSentiment] !== undefined) {
          emojiCounts[r.emojiSentiment] += 1;
        }
        const s = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
        starCounts[s] += 1;
      }

      const safeShop = decryptKhanawalFields(khanawal, { includeKyc: false });
      return {
        ...safeShop,
        emojiCounts,
        starCounts,
      };
    });

    if (!payload) {
      return res.status(404).json({ error: 'Khanaval not found.' });
    }

    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    res.json({ khanawal: payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
