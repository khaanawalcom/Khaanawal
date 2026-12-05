const CITY_CENTERS = {
  Pune: { lat: 18.5074, lng: 73.8077 },
  Mumbai: { lat: 19.0178, lng: 72.8478 },
  Nashik: { lat: 20.0059, lng: 73.7611 },
  Kolhapur: { lat: 16.6956, lng: 74.2433 },
  Nagpur: { lat: 21.1418, lng: 79.0609 },
};

const AREA_CENTERS = [
  { keywords: ['lohegaon', 'lohgaon', 'porwal road', 'dhanori road'], label: 'Lohegaon, Pune', lat: 18.599, lng: 73.9248 },
  { keywords: ['dhanori', 'tingre nagar'], label: 'Dhanori, Pune', lat: 18.596, lng: 73.8965 },
  { keywords: ['viman nagar', 'datta mandir', 'symbiosis'], label: 'Viman Nagar, Pune', lat: 18.5679, lng: 73.9143 },
  { keywords: ['kharadi', 'eon it'], label: 'Kharadi, Pune', lat: 18.5515, lng: 73.9417 },
  { keywords: ['wagholi'], label: 'Wagholi, Pune', lat: 18.5808, lng: 73.9787 },
  { keywords: ['wadgaon sheri'], label: 'Wadgaon Sheri, Pune', lat: 18.5538, lng: 73.9261 },
  { keywords: ['vishrantwadi', 'yerwada'], label: 'Vishrantwadi, Pune', lat: 18.5736, lng: 73.8781 },
  { keywords: ['koregaon park', 'kalyani nagar'], label: 'Koregaon Park, Pune', lat: 18.5362, lng: 73.894 },
  { keywords: ['camp', 'mg road', 'east street'], label: 'Camp, Pune', lat: 18.5158, lng: 73.8791 },
  { keywords: ['railway station', 'pune station', 'pune junction', 'agarkar'], label: 'Pune Railway Station, Pune', lat: 18.5289, lng: 73.8744 },
  { keywords: ['hadapsar', 'magarpatta', 'mundhwa'], label: 'Hadapsar, Pune', lat: 18.5089, lng: 73.9259 },
  { keywords: ['kothrud', 'karve statue'], label: 'Kothrud, Pune', lat: 18.5074, lng: 73.8077 },
  { keywords: ['ideal colony', 'paud'], label: 'Ideal Colony, Pune', lat: 18.5112, lng: 73.8165 },
  { keywords: ['karve nagar'], label: 'Karve Nagar, Pune', lat: 18.4915, lng: 73.8184 },
  { keywords: ['warje'], label: 'Warje, Pune', lat: 18.4864, lng: 73.7966 },
  { keywords: ['bavdhan', 'chandani chowk'], label: 'Bavdhan, Pune', lat: 18.5138, lng: 73.7795 },
  { keywords: ['chinchwad', 'pimpri', 'pcmc', 'akurdi', 'nigdi', 'bhosari'], label: 'Pimpri-Chinchwad, Pune', lat: 18.6298, lng: 73.7997 },
  { keywords: ['hinjewadi', 'wakad', 'baner', 'aundh', 'balewadi', 'pashan'], label: 'Baner / Wakad, Pune', lat: 18.559, lng: 73.7868 },
  { keywords: ['shivajinagar', 'deccan', 'fc road', 'jm road', 'sadashiv peth', 'swargate'], label: 'Shivajinagar / Deccan, Pune', lat: 18.5308, lng: 73.8475 },
  { keywords: ['katraj', 'dhankawadi', 'bibwewadi'], label: 'Katraj, Pune', lat: 18.4529, lng: 73.8554 },
  { keywords: ['kondhwa', 'nibm', 'undri', 'wanowrie'], label: 'Kondhwa / NIBM, Pune', lat: 18.4695, lng: 73.889 },
  { keywords: ['dadar', 'mumbai', 'andheri', 'bandra'], label: 'Dadar West, Mumbai', lat: 19.0178, lng: 72.8478 },
  { keywords: ['nashik', 'college road'], label: 'College Road, Nashik', lat: 20.0059, lng: 73.7611 },
  { keywords: ['kolhapur', 'rajarampuri'], label: 'Rajarampuri, Kolhapur', lat: 16.6956, lng: 74.2433 },
  { keywords: ['nagpur', 'dharampeth'], label: 'Dharampeth, Nagpur', lat: 21.1418, lng: 79.0609 },
];

const geocodeCache = new Map();

function findSearchedLocality(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  return (
    AREA_CENTERS.find((entry) => entry.keywords.some((kw) => q.includes(kw) || (q.length >= 3 && kw.includes(q)))) ||
    null
  );
}

/** Resolve locality coordinates using built-in Pune/MH index first, then Nominatim OSM geocoding. */
async function resolveLocalityCoords(query, cityHint = 'Pune') {
  const clean = String(query || '').trim();
  if (clean.length < 3) return null;

  const builtIn = findSearchedLocality(clean);
  if (builtIn) return builtIn;

  const cacheKey = `${clean.toLowerCase()}::${String(cityHint || '').toLowerCase()}`;
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

  try {
    const searchStr =
      cityHint && !clean.toLowerCase().includes(cityHint.toLowerCase())
        ? `${clean}, ${cityHint}, India`
        : `${clean}, India`;
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
      searchStr
    )}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'KhanawalApp/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      geocodeCache.set(cacheKey, null);
      return null;
    }
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      geocodeCache.set(cacheKey, null);
      return null;
    }
    const first = rows[0];
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const shortName = String(first.display_name || clean).split(',').slice(0, 2).join(', ').trim();
    const result = { label: shortName || clean, lat, lng };
    geocodeCache.set(cacheKey, result);
    return result;
  } catch {
    return null;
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
  const text = String(url);
  const match = text.match(/(?:@|[?&](?:q|ll)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/** Project shop coordinates around the centered user pin (53%, 49%) for the map view. */
function computeRelativeMapPin(refLat, refLng, shopLat, shopLng) {
  const mapX = Math.round(clamp(53 + (shopLng - refLng) * 1400, 10, 86));
  const mapY = Math.round(clamp(49 - (shopLat - refLat) * 1400, 14, 82));
  return { mapX, mapY };
}

module.exports = {
  CITY_CENTERS,
  AREA_CENTERS,
  findSearchedLocality,
  resolveLocalityCoords,
  clamp,
  haversineKm,
  extractCoordsFromGoogleMapsUrl,
  computeRelativeMapPin,
};
