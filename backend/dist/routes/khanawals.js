const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const { optionalAuth } = require('../middleware/auth');
const { decryptKhanawalFields } = require('../lib/crypto');
const {
  haversineKm,
  computeRelativeMapPin,
  CITY_CENTERS,
  resolveLocalityCoords,
  reverseGeocodeCoords,
  computeGoogleRoute,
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
      gpsActive,
    } = req.query;

    const useExactGps = gpsActive === '1' || gpsActive === 'true';
    const queryLower = useExactGps ? '' : String(q).trim().toLowerCase();
    const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const hasExplicitGeo =
      userLat !== null &&
      userLng !== null &&
      Number.isFinite(userLat) &&
      Number.isFinite(userLng);

    // Fetch all LIVE kitchens and active Cities in parallel
    const [allLive, dbCities] = await Promise.all([
      prisma.orm.public.Khanawal
        .where({ status: 'LIVE' })
        .include('menuItems', (m) => m.where({ isAvailable: true }))
        .include('reviews', (r) =>
          r.where({ moderationStatus: 'APPROVED' }).orderBy((x) => x.createdAt.desc()).limit(5)
        )
        .all(),
      prisma.orm.public.City
        .where({ isActive: true })
        .orderBy((c) => c.sortOrder.asc())
        .all(),
    ]);

    dbCities.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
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
      return haystack.includes(queryLower);
    };

    // Match searched query against active Cities first, then localities — avoid hijacking direct kitchen/dish searches
    let searchedLocality = null;
    if (queryLower) {
      const citySearchMatch = dbCities.find(
        (c) =>
          c.name.toLowerCase() === queryLower ||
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

    // Searched locality overrides active GPS pin so searching "Gadhinglaj" or "Karad" centers on that place
    const refCoords = searchedLocality
      ? { lat: searchedLocality.lat, lng: searchedLocality.lng }
      : hasExplicitGeo
      ? { lat: userLat, lng: userLng }
      : null;

    const effectiveDistanceBase = refCoords || cityFallbackCoords;

    // When a specific City is selected without GPS/search override, scope to that city (case-insensitive)
    const scopedBase =
      city && city !== 'All' && !refCoords && !queryLower
        ? allLive.filter((k) => String(k.city || '').trim().toLowerCase() === String(city).trim().toLowerCase())
        : allLive;

    const withDistances = scopedBase.map((k) => {
      const hasValidCoords =
        Number.isFinite(Number(k.lat)) && Number.isFinite(Number(k.lng));
      const realDistFromCenter = hasValidCoords
        ? haversineKm(effectiveDistanceBase.lat, effectiveDistanceBase.lng, k.lat, k.lng)
        : k.distanceKm;
      const dist = refCoords ? realDistFromCenter : hasValidCoords ? realDistFromCenter : k.distanceKm;
      const travel = hasValidCoords ? Math.max(2, Math.round(dist * 4)) : k.travelTimeMin;
      const pin = refCoords
        ? computeRelativeMapPin(refCoords.lat, refCoords.lng, k.lat, k.lng)
        : { mapX: k.mapX, mapY: k.mapY };
      return {
        ...k,
        distanceKm: dist,
        travelTimeMin: travel,
        mapX: pin.mapX,
        mapY: pin.mapY,
        _geoSortDist: realDistFromCenter,
      };
    });

    const maxDist = parseFloat(maxDistance) || 15;
    const mealFiltered = withDistances.filter(
      (k) => type === 'all' || k.kind === type || k.kind === 'both'
    );

    // Candidate set for road-distance enrichment (top nearby kitchens by straight-line distance)
    const roadCandidates = [...mealFiltered]
      .sort((a, b) => a._geoSortDist - b._geoSortDist)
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
      if (queryLower) {
        // Match direct text (kitchen/dish/city) OR nearby within radius when query resolves to a locality!
        return matchesText(k) || (Boolean(searchedLocality) && k.distanceKm <= maxDist);
      }
      return k.distanceKm <= maxDist;
    });

    let fallbackApplied = false;
    let nearestFallback = [];

    if (items.length === 0 && enrichedMealFiltered.length > 0) {
      fallbackApplied = true;
      nearestFallback = [...enrichedMealFiltered]
        .sort((a, b) => a._geoSortDist - b._geoSortDist || b.rating - a.rating)
        .slice(0, 6)
        .map(({ _geoSortDist, ...rest }) => ({
          ...rest,
          distanceKm: _geoSortDist,
          travelTimeMin: rest.travelTimeMin || Math.max(2, Math.round(_geoSortDist * 4)),
        }));
    }

    items = sortKhanawals(items, sort, type).map(({ _geoSortDist, ...rest }) => rest);

    const allActiveAds = await prisma.orm.public.AdCampaign
      .where({ isActive: true })
      .include('khanawal', (k) => k.select('id', 'slug', 'name', 'area', 'city', 'coverImage', 'typeLabel'))
      .orderBy((a) => a.sortOrder.asc())
      .all();

    const ads = allActiveAds
      .filter((ad) => {
        if (!city || city === 'All' || refCoords || queryLower) return true;
        return ad.city === 'All' || ad.city.toLowerCase() === String(city).toLowerCase();
      })
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

    const centerCoords = refCoords || cityFallbackCoords;

    res.json({
      khanawals: items.map((k) => decryptKhanawalFields(k, { includeKyc: false })),
      nearestFallback: nearestFallback.map((k) => decryptKhanawalFields(k, { includeKyc: false })),
      fallbackApplied,
      searchedLocalityLabel: searchedLocality ? searchedLocality.label : null,
      ads,
      cities: dbCities,
      userCoords: hasExplicitGeo && !searchedLocality ? { lat: userLat, lng: userLng } : null,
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
    const cities = await prisma.orm.public.City
      .where({ isActive: true })
      .orderBy((c) => c.sortOrder.asc())
      .all();
    cities.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
    res.json({ cities });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/khanawals/:idOrSlug
router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  try {
    const key = req.params.idOrSlug;
    const khanawal = await prisma.orm.public.Khanawal
      .where((k) => or(k.id.eq(key), k.slug.eq(key)))
      .include('menuItems')
      .include('reviews', (r) =>
        r.where({ moderationStatus: 'APPROVED' }).orderBy((x) => x.createdAt.desc())
      )
      .first();

    if (!khanawal) {
      return res.status(404).json({ error: 'Khanaval not found.' });
    }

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
    res.json({
      khanawal: {
        ...safeShop,
        emojiCounts,
        starCounts,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
