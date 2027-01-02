const CITY_CENTERS = {
  Pune: { lat: 18.5204, lng: 73.8567 },
  Mumbai: { lat: 19.0178, lng: 72.8478 },
  Nashik: { lat: 20.0059, lng: 73.7611 },
  Kolhapur: { lat: 16.6956, lng: 74.2433 },
  Nagpur: { lat: 21.1418, lng: 79.0609 },
  Karad: { lat: 17.2852, lng: 74.1822 },
};

const AREA_CENTERS = [
  { keywords: ['lohegaon', 'lohgaon', 'porwal road', 'dhanori road'], label: 'Lohegaon, Pune', lat: 18.599, lng: 73.9248 },
  { keywords: ['dhanori', 'tingre nagar'], label: 'Dhanori, Pune', lat: 18.596, lng: 73.8965 },
  { keywords: ['viman nagar', 'datta mandir', 'symbiosis'], label: 'Viman Nagar, Pune', lat: 18.5679, lng: 73.9143 },
  { keywords: ['kalyani nagar', 'kalyani'], label: 'Kalyani Nagar, Pune', lat: 18.5463, lng: 73.9033 },
  { keywords: ['kharadi', 'eon it'], label: 'Kharadi, Pune', lat: 18.5515, lng: 73.9417 },
  { keywords: ['wagholi'], label: 'Wagholi, Pune', lat: 18.5808, lng: 73.9787 },
  { keywords: ['wadgaon sheri'], label: 'Wadgaon Sheri, Pune', lat: 18.5538, lng: 73.9261 },
  { keywords: ['vishrantwadi', 'yerwada'], label: 'Vishrantwadi, Pune', lat: 18.5736, lng: 73.8781 },
  { keywords: ['koregaon park'], label: 'Koregaon Park, Pune', lat: 18.5362, lng: 73.894 },
  { keywords: ['camp', 'mg road', 'east street'], label: 'Camp, Pune', lat: 18.5158, lng: 73.8791 },
  { keywords: ['railway station', 'pune station', 'pune junction', 'agarkar'], label: 'Pune Railway Station, Pune', lat: 18.5289, lng: 73.8744 },
  { keywords: ['hadapsar', 'magarpatta', 'mundhwa'], label: 'Hadapsar, Pune', lat: 18.5089, lng: 73.9259 },
  { keywords: ['kothrud', 'karve statue'], label: 'Kothrud, Pune', lat: 18.5074, lng: 73.8077 },
  { keywords: ['ideal colony', 'paud'], label: 'Ideal Colony, Pune', lat: 18.5112, lng: 73.8165 },
  { keywords: ['karve nagar', 'karvenagar'], label: 'Karve Nagar, Pune', lat: 18.4915, lng: 73.8184 },
  { keywords: ['warje'], label: 'Warje, Pune', lat: 18.4864, lng: 73.7966 },
  { keywords: ['bavdhan', 'chandani chowk'], label: 'Bavdhan, Pune', lat: 18.5138, lng: 73.7795 },
  { keywords: ['chinchwad', 'pimpri', 'pcmc', 'akurdi', 'nigdi', 'bhosari'], label: 'Pimpri-Chinchwad, Pune', lat: 18.6298, lng: 73.7997 },
  { keywords: ['hinjewadi', 'hinjawadi', 'hinjawadhi'], label: 'Hinjewadi, Pune', lat: 18.5913, lng: 73.7389 },
  { keywords: ['wakad', 'baner', 'aundh', 'balewadi', 'pashan'], label: 'Baner / Wakad, Pune', lat: 18.559, lng: 73.7868 },
  { keywords: ['shivajinagar', 'deccan', 'fc road', 'jm road', 'sadashiv peth', 'swargate'], label: 'Shivajinagar / Deccan, Pune', lat: 18.5308, lng: 73.8475 },
  { keywords: ['katraj', 'dhankawadi', 'bibwewadi'], label: 'Katraj, Pune', lat: 18.4529, lng: 73.8554 },
  { keywords: ['kondhwa', 'nibm', 'undri', 'wanowrie'], label: 'Kondhwa / NIBM, Pune', lat: 18.4695, lng: 73.889 },
  { keywords: ['dadar', 'mumbai', 'andheri', 'bandra'], label: 'Dadar West, Mumbai', lat: 19.0178, lng: 72.8478 },
  { keywords: ['upnagar, nashik', 'upnagar nashik', 'upnagar'], label: 'Upnagar, Nashik', lat: 19.9612, lng: 73.8165 },
  { keywords: ['nashik', 'college road'], label: 'College Road, Nashik', lat: 20.0059, lng: 73.7611 },
  { keywords: ['gadhinglaj', 'gadhingalaj', 'bhadgaon', 'bhadagaon'], label: 'Gadhinglaj, Kolhapur', lat: 16.2286, lng: 74.349 },
  { keywords: ['gandhi nagar, kolhapur', 'gandhinagar, kolhapur', 'gandhi nagar near', 'gandhinagar kolhapur', 'gandhi nagar kolhapur'], label: 'Gandhinagar, Kolhapur', lat: 16.6915, lng: 74.2861 },
  { keywords: ['kolhapur', 'rajarampuri'], label: 'Rajarampuri, Kolhapur', lat: 16.6956, lng: 74.2433 },
  { keywords: ['karad'], label: 'Karad, Satara', lat: 17.2852, lng: 74.1822 },
  { keywords: ['nagpur', 'dharampeth'], label: 'Dharampeth, Nagpur', lat: 21.1418, lng: 79.0609 },
];

const geocodeCache = new Map();
const reverseGeocodeCache = new Map();

function getGoogleMapsApiKey() {
  return String(
    process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
  ).trim();
}

function pickGoogleAddressParts(result) {
  const comps = Array.isArray(result?.address_components)
    ? result.address_components
    : Array.isArray(result?.addressComponents)
    ? result.addressComponents
    : [];
  const findComp = (types) => {
    const match = comps.find(
      (c) => Array.isArray(c.types) && types.some((t) => c.types.includes(t))
    );
    return match?.longText || match?.long_name || '';
  };

  const area =
    findComp(['sublocality_level_1', 'sublocality_level_2', 'sublocality', 'neighborhood']) ||
    findComp(['route']) ||
    String(result?.displayName?.text || '').trim() ||
    findComp(['locality', 'administrative_area_level_3']);
  const city =
    findComp(['locality']) || findComp(['administrative_area_level_2', 'administrative_area_level_3']);
  const uniqueParts = [...new Set([area, city].filter(Boolean).map((s) => s.trim()))];
  const fallbackFormatted = result?.formattedAddress || result?.formatted_address || '';
  const label =
    uniqueParts.join(', ') ||
    (fallbackFormatted
      ? String(fallbackFormatted).split(',').slice(0, 2).join(', ').trim()
      : '');
  return { label, area: area || label, city: city || '' };
}

function decodeEncodedPolyline(encoded) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let b;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

function findSearchedLocality(query) {
  const q = String(query || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return null;

  // Prefer specific/fuller matches (e.g. "Gadhingalaj, Kolhapur" matches Gadhingalaj before Kolhapur)
  let best = null;
  let bestScore = -1;
  for (const entry of AREA_CENTERS) {
    for (const kw of entry.keywords) {
      let score = -1;
      if (q === kw) score = 1000 + kw.length;
      else if (q.includes(kw)) score = 500 + kw.length;
      else if (q.length >= 3 && kw.includes(q)) score = 100 + q.length;
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }
  }
  return best;
}

/** Resolve locality or street address coordinates via Google Geocoding/Places API first, with built-in area fallback. */
async function resolveLocalityCoords(query, cityHint = '') {
  const clean = String(query || '').trim();
  if (clean.length < 3) return null;

  const cacheKey = `${clean.toLowerCase()}::${String(cityHint || '').toLowerCase()}`;
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return findSearchedLocality(clean);
  }

  const tryGoogleGeocode = async (addressText) => {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        addressText
      )}&region=in&components=country:IN&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      if (res.ok) {
        const data = await res.json();
        if (data?.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
          const first = data.results[0];
          const lat = Number(first?.geometry?.location?.lat);
          const lng = Number(first?.geometry?.location?.lng);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const parts = pickGoogleAddressParts(first);
            return { label: parts.label || clean, lat, lng };
          }
        }
      }
    } catch {
      // Fall through to Places API (New)
    }

    // Places API (New) text search fallback (works on projects using new Places API without legacy Geocoding)
    try {
      const pRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.displayName,places.formattedAddress,places.addressComponents,places.location',
        },
        body: JSON.stringify({
          textQuery: addressText,
          regionCode: 'IN',
          maxResultCount: 1,
        }),
        signal: AbortSignal.timeout(3500),
      });
      if (pRes.ok) {
        const pData = await pRes.json();
        const firstPlace = Array.isArray(pData?.places) ? pData.places[0] : null;
        const lat = Number(firstPlace?.location?.latitude);
        const lng = Number(firstPlace?.location?.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          const parts = pickGoogleAddressParts(firstPlace);
          return { label: parts.label || firstPlace?.displayName?.text || clean, lat, lng };
        }
      }
    } catch {
      // Fall through to Nominatim
    }

    // OpenStreetMap Nominatim fallback if Google Geocoding/Places permissions are pending
    try {
      const nRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
          addressText
        )}`,
        {
          headers: { 'User-Agent': 'KhaanawalPlatform/1.0 (https://khaanawal.com)' },
          signal: AbortSignal.timeout(3500),
        }
      );
      if (!nRes.ok) return null;
      const nData = await nRes.json();
      const first = Array.isArray(nData) ? nData[0] : null;
      const lat = Number(first?.lat);
      const lng = Number(first?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const label = first?.display_name
        ? String(first.display_name).split(',').slice(0, 2).join(', ').trim()
        : clean;
      return { label, lat, lng };
    } catch {
      return null;
    }
  };

  try {
    let result = await tryGoogleGeocode(clean.toLowerCase().includes('india') ? clean : `${clean}, India`);
    if (!result && cityHint && !clean.toLowerCase().includes(cityHint.toLowerCase())) {
      result = await tryGoogleGeocode(`${clean}, ${cityHint}, India`);
    }
    if (!result) {
      result = findSearchedLocality(clean);
    }
    geocodeCache.set(cacheKey, result || null);
    return result || null;
  } catch {
    return findSearchedLocality(clean);
  }
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/** Great-circle distance in kilometers rounded to 1 decimal place. */
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.1, Math.round(R * c * 10) / 10);
}

/** Extract lat/lng coordinates from common Google Maps URL formats. */
function extractCoordsFromGoogleMapsUrl(url) {
  if (!url) return null;
  const text = String(url).trim();
  const match = text.match(/(?:@|[?&](?:q|ll|query)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (match) {
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }
  const pbMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pbMatch) {
    const lat = Number(pbMatch[1]);
    const lng = Number(pbMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }
  return null;
}

/**
 * Expand Google Maps / GMB short links (maps.app.goo.gl, goo.gl) and resolve exact coordinates
 * either from URL coordinates (@lat,lng, !3d!4d, ?q=) or from the expanded GMB Place name/address.
 */
async function resolveGoogleMapsUrlCoords(rawUrl) {
  const input = String(rawUrl || '').trim();
  if (!input) return null;

  const direct = extractCoordsFromGoogleMapsUrl(input);
  if (direct) {
    return { ...direct, resolvedUrl: input, label: null };
  }

  let finalUrl = input;
  const isShortOrHttp = /^https?:\/\//i.test(input);
  if (isShortOrHttp) {
    try {
      const res = await fetch(input, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 KhaanawalBot/1.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (res.url) finalUrl = res.url;
      const expandedDirect = extractCoordsFromGoogleMapsUrl(finalUrl);
      if (expandedDirect) {
        return { ...expandedDirect, resolvedUrl: finalUrl, label: null };
      }
      // Fallback: some Google Maps share responses embed !3d..!4d.. or @lat,lng in page HTML/meta
      const html = await res.text().catch(() => '');
      const htmlCoords = extractCoordsFromGoogleMapsUrl(html.slice(0, 20000));
      if (htmlCoords) {
        return { ...htmlCoords, resolvedUrl: finalUrl, label: null };
      }
    } catch {
      // Fall back to parsing place text below
    }
  }

  // Extract readable place/address query from /maps/place/<Place+Name+Address>/ or ?q=<text>
  let placeQuery = '';
  try {
    const parsed = new URL(finalUrl);
    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch && placeMatch[1]) {
      placeQuery = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    } else if (parsed.searchParams.get('q')) {
      placeQuery = String(parsed.searchParams.get('q')).trim();
    } else if (parsed.searchParams.get('query')) {
      placeQuery = String(parsed.searchParams.get('query')).trim();
    }
  } catch {
    // Non-URL text fallback
  }

  if (placeQuery && !/^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(placeQuery)) {
    const resolved = await resolveLocalityCoords(placeQuery, '').catch(() => null);
    if (resolved && Number.isFinite(resolved.lat) && Number.isFinite(resolved.lng)) {
      return {
        lat: Number(resolved.lat),
        lng: Number(resolved.lng),
        resolvedUrl: finalUrl,
        label: placeQuery,
      };
    }
  }

  return null;
}

/**
 * Strictly resolve a kitchen's coordinates following user-provided GMB link FIRST,
 * then explicit map pin coordinates, then filled address + area + city.
 */
async function resolveKhanawalCoordinates({
  googleMapsUrl,
  lat,
  lng,
  address,
  area,
  city,
  name,
  preferGmbOverPin = false,
}) {
  const cleanCity = String(city || '').trim();
  const cleanArea = String(area || '').trim();
  const cleanAddress = String(address || '').trim();
  const isDefaultPuneCoords = (testLat, testLng) =>
    Math.abs(testLat - 18.5074) < 0.0006 && Math.abs(testLng - 73.8077) < 0.0006;

  const explicitLat = lat !== undefined && lat !== '' && lat !== null ? Number(lat) : NaN;
  const explicitLng = lng !== undefined && lng !== '' && lng !== null ? Number(lng) : NaN;
  const hasExplicitValid =
    Number.isFinite(explicitLat) &&
    Number.isFinite(explicitLng) &&
    !(isDefaultPuneCoords(explicitLat, explicitLng) && cleanCity && cleanCity.toLowerCase() !== 'pune');

  const gmbStr = String(googleMapsUrl || '').trim();
  const isGmbDefaultPuneStub =
    Boolean(gmbStr) &&
    cleanCity &&
    cleanCity.toLowerCase() !== 'pune' &&
    Boolean(extractCoordsFromGoogleMapsUrl(gmbStr)) &&
    isDefaultPuneCoords(
      extractCoordsFromGoogleMapsUrl(gmbStr).lat,
      extractCoordsFromGoogleMapsUrl(gmbStr).lng
    );

  // 1. Strict GMB / Google Maps link priority when present (and not stale Pune stub for non-Pune city)
  if (gmbStr && !isGmbDefaultPuneStub) {
    const isRichGmbLink =
      !extractCoordsFromGoogleMapsUrl(gmbStr) ||
      /maps\.app\.goo\.gl|goo\.gl|\/maps\/place\//i.test(gmbStr) ||
      preferGmbOverPin;
    if (isRichGmbLink || !hasExplicitValid) {
      const gmbCoords = await resolveGoogleMapsUrlCoords(gmbStr).catch(() => null);
      if (gmbCoords) {
        return { lat: gmbCoords.lat, lng: gmbCoords.lng, source: 'gmb' };
      }
    }
  }

  // 2. Explicit custom pin filled on VendorMapPicker / form
  if (hasExplicitValid) {
    return { lat: explicitLat, lng: explicitLng, source: 'pin' };
  }

  // 3. Geocode exact address + area + city filled by the vendor/admin
  const queries = [
    [cleanAddress, cleanArea, cleanCity].filter(Boolean).join(', '),
    [cleanArea, cleanCity].filter(Boolean).join(', '),
    [name, cleanArea, cleanCity].filter(Boolean).join(', '),
    cleanCity,
  ].filter((q, idx, arr) => q && arr.indexOf(q) === idx);

  for (const q of queries) {
    const geo = await resolveLocalityCoords(q, cleanCity).catch(() => null);
    if (geo && Number.isFinite(geo.lat) && Number.isFinite(geo.lng)) {
      return { lat: Number(geo.lat), lng: Number(geo.lng), source: 'address' };
    }
  }

  const cityKey = Object.keys(CITY_CENTERS).find(
    (k) => k.toLowerCase() === cleanCity.toLowerCase()
  );
  if (cityKey) {
    return { ...CITY_CENTERS[cityKey], source: 'city_center' };
  }
  return { ...CITY_CENTERS.Pune, source: 'fallback' };
}

/** Project shop coordinates around the centered user pin (53%, 49%) for the map view. */
function computeRelativeMapPin(refLat, refLng, shopLat, shopLng) {
  const mapX = Math.round(clamp(53 + (shopLng - refLng) * 1400, 10, 86));
  const mapY = Math.round(clamp(49 - (shopLat - refLat) * 1400, 14, 82));
  return { mapX, mapY };
}

/** Reverse-geocode coordinates into a clean locality + city label (Google Geocoding API + built-in area fallback). */
async function reverseGeocodeCoords(lat, lng) {
  const cleanLat = Number(lat);
  const cleanLng = Number(lng);
  if (!Number.isFinite(cleanLat) || !Number.isFinite(cleanLng)) return null;

  const cacheKey = `${cleanLat.toFixed(3)},${cleanLng.toFixed(3)}`;
  if (reverseGeocodeCache.has(cacheKey)) return reverseGeocodeCache.get(cacheKey);

  // Nearest built-in fallback
  let nearestArea = null;
  let nearestDist = Infinity;
  for (const entry of AREA_CENTERS) {
    const d = haversineKm(cleanLat, cleanLng, entry.lat, entry.lng);
    if (d < nearestDist) {
      nearestDist = d;
      nearestArea = entry;
    }
  }

  const apiKey = getGoogleMapsApiKey();
  if (apiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
        `${cleanLat},${cleanLng}`
      )}&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      if (res.ok) {
        const data = await res.json();
        if (data?.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
          const parsed = pickGoogleAddressParts(data.results[0]);
          if (parsed.label) {
            reverseGeocodeCache.set(cacheKey, parsed);
            return parsed;
          }
        }
      }
    } catch {
      // Fall through to Places API (New)
    }

    // Places API (New) nearby lookup fallback for clean area + city label
    try {
      const pRes = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.addressComponents',
        },
        body: JSON.stringify({
          locationRestriction: {
            circle: {
              center: { latitude: cleanLat, longitude: cleanLng },
              radius: 1000,
            },
          },
          maxResultCount: 1,
        }),
        signal: AbortSignal.timeout(3500),
      });
      if (pRes.ok) {
        const pData = await pRes.json();
        const firstPlace = Array.isArray(pData?.places) ? pData.places[0] : null;
        if (firstPlace) {
          const parsed = pickGoogleAddressParts(firstPlace);
          if (parsed.label) {
            reverseGeocodeCache.set(cacheKey, parsed);
            return parsed;
          }
        }
      }
    } catch {
      // Fall through to Nominatim
    }
  }

  // OpenStreetMap Nominatim reverse-geocode fallback if Google Geocoding/Places is unavailable
  try {
    const nRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        cleanLat
      )}&lon=${encodeURIComponent(cleanLng)}`,
      {
        headers: { 'User-Agent': 'KhaanawalPlatform/1.0 (https://khaanawal.com)' },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (nRes.ok) {
      const nData = await nRes.json();
      const addr = nData?.address || {};
      const area =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.road ||
        addr.village ||
        addr.town ||
        '';
      const city = addr.city || addr.town || addr.state_district || addr.county || '';
      const parts = [...new Set([area, city].filter(Boolean).map((s) => String(s).trim()))];
      const label =
        parts.join(', ') ||
        (nData?.display_name
          ? String(nData.display_name).split(',').slice(0, 2).join(', ').trim()
          : '');
      if (label) {
        const parsed = { label, area: area || label, city };
        reverseGeocodeCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch {
    // Fall back to nearest built-in area below
  }

  if (nearestArea && nearestDist <= 25) {
    const parts = nearestArea.label.split(',').map((s) => s.trim());
    const result = {
      label: nearestArea.label,
      area: parts[0] || nearestArea.label,
      city: parts[1] || '',
    };
    reverseGeocodeCache.set(cacheKey, result);
    return result;
  }

  const fallback = {
    label: `GPS (${cleanLat.toFixed(3)}, ${cleanLng.toFixed(3)})`,
    area: 'Current Location',
    city: '',
  };
  return fallback;
}

const routeMetricsCache = new Map();
const routeInFlight = new Map();
const ROUTE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_ROUTE_CACHE_ENTRIES = 10000;
const MAX_CONCURRENT_GOOGLE_ROUTES = 24;
let activeGoogleRouteCount = 0;
let googleRoutesBlockedUntil = 0;

function setRouteCache(key, value) {
  if (routeMetricsCache.has(key)) {
    routeMetricsCache.delete(key);
  } else if (routeMetricsCache.size >= MAX_ROUTE_CACHE_ENTRIES) {
    // Evict oldest 5% entries cleanly instead of wiping the entire cache
    const evictCount = Math.max(1, Math.floor(MAX_ROUTE_CACHE_ENTRIES * 0.05));
    let removed = 0;
    for (const k of routeMetricsCache.keys()) {
      routeMetricsCache.delete(k);
      removed += 1;
      if (removed >= evictCount) break;
    }
  }
  routeMetricsCache.set(key, {
    expiresAt: Date.now() + ROUTE_CACHE_TTL_MS,
    value,
  });
}

/**
 * Real street/bridge routing via OSRM (used for quota-free list road distances and Google 429 fallback).
 */
async function computeOsrmRoute({
  originLat,
  originLng,
  destLat,
  destLng,
  mode = 'driving',
  includePolyline = true,
  cachePrecision = 4,
}) {
  const isWalk = mode === 'foot' || mode === 'WALK';
  const prec = Math.min(4, Math.max(2, Number(cachePrecision) || 3));
  const cacheKey = `${Number(originLat).toFixed(prec)},${Number(originLng).toFixed(prec)}->${Number(
    destLat
  ).toFixed(4)},${Number(destLng).toFixed(4)}:${isWalk ? 'foot' : 'drive'}`;

  if (!includePolyline) {
    const cached = routeMetricsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  try {
    const profile = isWalk ? 'foot' : 'driving';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${Number(
      originLng
    )},${Number(originLat)};${Number(destLng)},${Number(destLat)}?overview=${
      includePolyline ? 'full' : 'false'
    }&geometries=geojson`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return null;
    const data = await res.json();
    const route = Array.isArray(data?.routes) ? data.routes[0] : null;
    if (!route || (includePolyline && !Array.isArray(route?.geometry?.coordinates))) return null;

    const distanceKm = Math.max(0.1, Math.round((Number(route.distance || 0) / 1000) * 10) / 10);
    // Use realistic walking speed (~4.8 km/h) because public OSRM demo server often returns car speed for foot
    const durationMin = isWalk
      ? Math.max(2, Math.round((distanceKm / 4.8) * 60))
      : Math.max(2, Math.round((Number(route.duration || 0) * 1.35) / 60));
    const path = includePolyline
      ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
      : [];

    setRouteCache(cacheKey, { distanceKm, durationMin, mode: isWalk ? 'foot' : 'driving' });

    return { distanceKm, durationMin, path, mode: isWalk ? 'foot' : 'driving', provider: 'osrm' };
  } catch {
    return null;
  }
}

/**
 * Compute live road/walking route via Google Routes API v2 with single-flight deduplication,
 * concurrency protection under heavy load spikes, and OSRM real-street fallback.
 */
async function computeGoogleRoute({
  originLat,
  originLng,
  destLat,
  destLng,
  mode = 'driving',
  includePolyline = true,
  preferOsrmForBulk = false,
  cachePrecision = 4,
  forBulkList = false,
}) {
  if (preferOsrmForBulk) {
    return computeOsrmRoute({
      originLat,
      originLng,
      destLat,
      destLng,
      mode,
      includePolyline,
      cachePrecision,
    });
  }

  const isWalk = mode === 'foot' || mode === 'WALK';
  const prec = forBulkList ? 3 : Math.min(4, Math.max(2, Number(cachePrecision) || 4));
  const cacheKey = `${Number(originLat).toFixed(prec)},${Number(originLng).toFixed(prec)}->${Number(
    destLat
  ).toFixed(4)},${Number(destLng).toFixed(4)}:${isWalk ? 'foot' : 'drive'}`;

  if (!includePolyline) {
    const cached = routeMetricsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
    if (routeInFlight.has(cacheKey)) {
      return routeInFlight.get(cacheKey);
    }
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey || Date.now() < googleRoutesBlockedUntil) {
    if (forBulkList) return null; // Under bulk load without Google, fast haversine avoids OSRM bottleneck
    return computeOsrmRoute({ originLat, originLng, destLat, destLng, mode, includePolyline, cachePrecision: prec });
  }

  // Under heavy concurrent bursts (> 24 simultaneous live Google Routes calls), shed bulk list fan-out cleanly
  if (forBulkList && activeGoogleRouteCount >= MAX_CONCURRENT_GOOGLE_ROUTES) {
    return null;
  }

  const runFetch = async () => {
    activeGoogleRouteCount += 1;
    const body = {
      origin: { location: { latLng: { latitude: Number(originLat), longitude: Number(originLng) } } },
      destination: { location: { latLng: { latitude: Number(destLat), longitude: Number(destLng) } } },
      travelMode: isWalk ? 'WALK' : 'DRIVE',
      ...(isWalk ? {} : { routingPreference: 'TRAFFIC_AWARE' }),
      computeAlternativeRoutes: false,
      languageCode: 'en-IN',
      units: 'METRIC',
    };

    try {
      const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': includePolyline
            ? 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration,routes.legs.steps.endLocation'
            : 'routes.duration,routes.distanceMeters',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(forBulkList ? 1200 : 4500),
      });
      if (res.status === 429) {
        googleRoutesBlockedUntil = Date.now() + 15 * 60 * 1000;
        if (forBulkList) return null;
        return computeOsrmRoute({ originLat, originLng, destLat, destLng, mode, includePolyline, cachePrecision: prec });
      }
      if (!res.ok) {
        if (forBulkList) return null;
        return computeOsrmRoute({ originLat, originLng, destLat, destLng, mode, includePolyline, cachePrecision: prec });
      }
      const data = await res.json();
      const route = Array.isArray(data?.routes) ? data.routes[0] : null;
      if (!route || (includePolyline && !route?.polyline?.encodedPolyline)) {
        if (forBulkList) return null;
        return computeOsrmRoute({ originLat, originLng, destLat, destLng, mode, includePolyline, cachePrecision: prec });
      }

      const durationSec = parseInt(String(route.duration || '0').replace(/\D/g, ''), 10) || 0;
      const distanceMeters = Math.max(10, Number(route.distanceMeters || 0));
      const distanceKm = Math.max(0.1, Math.round((distanceMeters / 1000) * 10) / 10);
      const durationMin = Math.max(1, Math.round(durationSec / 60));
      const path = includePolyline ? decodeEncodedPolyline(route.polyline.encodedPolyline) : [];
      const rawSteps = includePolyline && Array.isArray(route?.legs?.[0]?.steps) ? route.legs[0].steps : [];
      const steps = rawSteps
        .map((s) => ({
          instruction: String(s?.navigationInstruction?.instructions || '').trim(),
          maneuver: String(s?.navigationInstruction?.maneuver || 'STRAIGHT'),
          distanceMeters: Number(s?.distanceMeters || 0),
          durationSec: parseInt(String(s?.staticDuration || '0').replace(/\D/g, ''), 10) || 0,
          endLat: s?.endLocation?.latLng?.latitude ?? null,
          endLng: s?.endLocation?.latLng?.longitude ?? null,
        }))
        .filter((s) => s.instruction || s.distanceMeters > 0);

      setRouteCache(cacheKey, { distanceKm, distanceMeters, durationMin, mode: isWalk ? 'foot' : 'driving' });

      return {
        distanceKm,
        distanceMeters,
        durationMin,
        path,
        steps,
        mode: isWalk ? 'foot' : 'driving',
        provider: 'google',
      };
    } catch {
      if (forBulkList) return null;
      return computeOsrmRoute({ originLat, originLng, destLat, destLng, mode, includePolyline, cachePrecision: prec });
    } finally {
      activeGoogleRouteCount = Math.max(0, activeGoogleRouteCount - 1);
    }
  };

  if (!includePolyline) {
    const p = runFetch().finally(() => routeInFlight.delete(cacheKey));
    routeInFlight.set(cacheKey, p);
    return p;
  }

  return runFetch();
}

const placesAutocompleteCache = new Map();
const placesDetailsCache = new Map();
const MAX_PLACES_CACHE = 800;

function setBoundedPlacesCache(map, key, value, ttlMs) {
  if (map.size >= MAX_PLACES_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, { expiresAt: Date.now() + ttlMs, value });
}

/**
 * Search Indian places/areas using Google Places API (New) — replaces legacy google.maps.places.Autocomplete.
 */
async function fetchGooglePlacesAutocomplete({ input, lat, lng }) {
  const cleanInput = String(input || '').trim();
  if (cleanInput.length < 2) return [];

  const hasBias = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
  const biasKey = hasBias ? `${Number(lat).toFixed(2)},${Number(lng).toFixed(2)}` : 'in';
  const cacheKey = `${cleanInput.toLowerCase()}::${biasKey}`;

  const cached = placesAutocompleteCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return [];

  const body = {
    input: cleanInput,
    includedRegionCodes: ['IN'],
    languageCode: 'en',
    ...(hasBias
      ? {
          locationBias: {
            circle: {
              center: { latitude: Number(lat), longitude: Number(lng) },
              radius: 40000,
            },
          },
        }
      : {}),
  };

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
    const predictions = suggestions
      .map((s) => s?.placePrediction)
      .filter((p) => p?.placeId && p?.text?.text)
      .slice(0, 6)
      .map((p) => ({
        placeId: String(p.placeId),
        mainText: String(p?.structuredFormat?.mainText?.text || p.text.text),
        secondaryText: String(p?.structuredFormat?.secondaryText?.text || ''),
        description: String(p.text.text),
      }));

    setBoundedPlacesCache(placesAutocompleteCache, cacheKey, predictions, 120 * 1000);
    return predictions;
  } catch {
    return [];
  }
}

/**
 * Fetch exact lat/lng and formatted label for a selected Google Place ID via Places API (New).
 */
async function fetchGooglePlaceDetails(placeId) {
  const cleanId = String(placeId || '').trim();
  if (!/^[A-Za-z0-9_-]{8,160}$/.test(cleanId)) return null;

  const cached = placesDetailsCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return null;

  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(cleanId)}`, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const lat = Number(data?.location?.latitude);
    const lng = Number(data?.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    const displayName = String(data?.displayName?.text || '').trim();
    const formattedAddress = String(data?.formattedAddress || '').trim();
    const label =
      displayName ||
      formattedAddress.split(',').slice(0, 2).join(', ').trim() ||
      `Selected Place (${lat.toFixed(3)}, ${lng.toFixed(3)})`;

    const details = {
      placeId: cleanId,
      label,
      formattedAddress,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
    setBoundedPlacesCache(placesDetailsCache, cleanId, details, 10 * 60 * 1000);
    return details;
  } catch {
    return null;
  }
}

module.exports = {
  CITY_CENTERS,
  AREA_CENTERS,
  findSearchedLocality,
  resolveLocalityCoords,
  reverseGeocodeCoords,
  computeGoogleRoute,
  fetchGooglePlacesAutocomplete,
  fetchGooglePlaceDetails,
  clamp,
  haversineKm,
  extractCoordsFromGoogleMapsUrl,
  resolveGoogleMapsUrlCoords,
  resolveKhanawalCoordinates,
  computeRelativeMapPin,
};
