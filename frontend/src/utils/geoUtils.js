import './leafletPatch';

/**
 * Geolocation & Distance Calculation Utilities
 * Handles user GPS detection, reverse geocoding, and distance calculations
 * for "Near Me" hotel search and discovery.
 */

export const CITY_COORDINATES = {
  ahmedabad: [23.0225, 72.5714],
  surat: [21.1702, 72.8311],
  vadodara: [22.3072, 73.1812],
  rajkot: [22.3039, 70.8022],
  gandhinagar: [23.2156, 72.6369],
  mumbai: [19.0760, 72.8777],
  pune: [18.5204, 73.8567],
  goa: [15.2993, 74.1240],
  jaipur: [26.9124, 75.7873],
  udaipur: [24.5854, 73.7125],
  jodhpur: [26.2389, 73.0243],
  delhi: [28.6139, 77.2090],
  'new delhi': [28.6139, 77.2090],
  bangalore: [12.9716, 77.5946],
  bengaluru: [12.9716, 77.5946],
  hyderabad: [17.3850, 78.4867],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  manali: [32.2432, 77.1892],
  shimla: [31.1048, 77.1734],
  agra: [27.1767, 78.0081],
  varanasi: [25.3176, 82.9739],
  rishikesh: [30.0869, 78.2676],
  kochi: [9.9312, 76.2673],
  chandigarh: [30.7333, 76.7794],
  amritsar: [31.6340, 74.8723]
};

/**
 * Calculate Haversine distance in kilometers between two GPS coordinates
 */
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const numLat1 = parseFloat(lat1);
  const numLon1 = parseFloat(lon1);
  const numLat2 = parseFloat(lat2);
  const numLon2 = parseFloat(lon2);
  if (isNaN(numLat1) || isNaN(numLon1) || isNaN(numLat2) || isNaN(numLon2)) return null;

  const R = 6371; // Earth's radius in kilometers
  const dLat = (numLat2 - numLat1) * (Math.PI / 180);
  const dLon = (numLon2 - numLon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(numLat1 * (Math.PI / 180)) *
    Math.cos(numLat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10; // Round to 1 decimal place
};

/**
 * Strict validator to check if coordinates are valid finite geographic numbers
 */
export const isValidLatLng = (coords) => {
  if (!coords) return false;
  let lat, lng;
  if (Array.isArray(coords)) {
    lat = coords[0];
    lng = coords[1];
  } else if (typeof coords === 'object') {
    lat = coords.lat ?? coords.latitude;
    lng = coords.lng ?? coords.longitude;
  }
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    !isNaN(nLat) &&
    !isNaN(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
};

/**
 * Get valid [lat, lng] for any hotel using coordinates or city fallback.
 * Returns an iterable Array [lat, lng] that also provides .lat and .lng properties
 * to ensure 100% compatibility across all calling components.
 * Guaranteed to NEVER return NaN.
 */
export const getHotelCoordinates = (hotel) => {
  const fallback = [19.0760, 72.8777];
  fallback.lat = 19.0760;
  fallback.lng = 72.8777;

  if (!hotel || typeof hotel !== 'object') {
    return fallback;
  }

  let lat = null;
  let lng = null;

  if (hotel.latitude != null && hotel.latitude !== '') {
    const parsed = parseFloat(hotel.latitude);
    if (Number.isFinite(parsed) && !isNaN(parsed)) lat = parsed;
  }
  if (hotel.longitude != null && hotel.longitude !== '') {
    const parsed = parseFloat(hotel.longitude);
    if (Number.isFinite(parsed) && !isNaN(parsed)) lng = parsed;
  }

  const cityKey = (hotel.city || '').trim().toLowerCase();
  const knownCity = CITY_COORDINATES[cityKey];

  if ((lat == null || lng == null || (lat === 19.076 && lng === 72.8777 && cityKey !== 'mumbai')) && knownCity) {
    lat = knownCity[0];
    lng = knownCity[1];
  } else if (lat == null || lng == null) {
    lat = 19.0760;
    lng = 72.8777;
  }

  // Ensure lat/lng are strictly finite numbers
  if (!Number.isFinite(lat) || isNaN(lat)) lat = 19.0760;
  if (!Number.isFinite(lng) || isNaN(lng)) lng = 72.8777;

  // Deterministic jitter based on hotel id so pins spread naturally around the neighborhood
  const idNum = typeof hotel.id === 'number' && Number.isFinite(hotel.id)
    ? hotel.id
    : (hotel.id ? String(hotel.id).charCodeAt(0) : 1);
  const jitterLat = (Math.sin(idNum * 12.9898) * 0.018);
  const jitterLng = (Math.cos(idNum * 78.233) * 0.018);

  const safeJitterLat = Number.isFinite(jitterLat) ? jitterLat : 0;
  const safeJitterLng = Number.isFinite(jitterLng) ? jitterLng : 0;

  const finalLat = lat + safeJitterLat;
  const finalLng = lng + safeJitterLng;

  const res = [finalLat, finalLng];
  res.lat = finalLat;
  res.lng = finalLng;
  return res;
};

/**
 * Find the closest known city name from coordinates
 */
export const findClosestCity = (lat, lng, availableCities = []) => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng) || isNaN(nLat) || isNaN(nLng)) return null;

  let closestCity = 'Ahmedabad';
  let minDistance = Infinity;

  // Search through available backend cities first if provided
  const cityPool = availableCities.length > 0
    ? availableCities
    : Object.keys(CITY_COORDINATES);

  cityPool.forEach((cName) => {
    const key = (cName || '').toLowerCase().trim();
    const coords = CITY_COORDINATES[key];
    if (coords) {
      const dist = calculateDistanceKm(nLat, nLng, coords[0], coords[1]);
      if (dist !== null && dist < minDistance) {
        minDistance = dist;
        closestCity = cName.charAt(0).toUpperCase() + cName.slice(1);
      }
    }
  });

  return { cityName: closestCity, distanceKm: minDistance };
};

/**
 * Reverse geocode coordinates to get user's city and state name.
 * Attempts Nominatim reverse geocoding with a 3s timeout,
 * with reliable fallback to closest city matching.
 */
export const reverseGeocode = async (lat, lng, availableCities = []) => {
  if (lat == null || lng == null) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
      {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'GoOnStay-Web/1.0'
        }
      }
    );
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const addr = data.address || {};
      const city =
        addr.city ||
        addr.town ||
        addr.village ||
        addr.suburb ||
        addr.municipality ||
        addr.county ||
        addr.state_district ||
        '';

      const state = addr.state || '';
      const country = addr.country || 'India';

      if (city) {
        return {
          cityName: city,
          stateName: state,
          displayName: state ? `${city}, ${state}` : city,
          lat,
          lng
        };
      }
    }
  } catch (err) {
    // Reverse geocoding network/timeout error, proceed to mathematical closest city
  }

  // Graceful fallback to nearest recognized city
  const closest = findClosestCity(lat, lng, availableCities);
  return {
    cityName: closest.cityName,
    stateName: '',
    displayName: closest.cityName,
    lat,
    lng,
    distanceToCenterKm: closest.distanceKm
  };
};

/**
 * Prompt browser geolocation permission and return user coordinates
 */
export const getUserCoordinates = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        });
      },
      (err) => {
        let msg = 'Could not access your location.';
        if (err.code === 1) {
          msg = 'Location permission was denied. Please allow location access in your browser.';
        } else if (err.code === 2) {
          msg = 'Location position is currently unavailable.';
        } else if (err.code === 3) {
          msg = 'Location request timed out. Please try again.';
        }
        reject(new Error(msg));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0 // Force fresh GPS coordinates without cache
      }
    );
  });
};
