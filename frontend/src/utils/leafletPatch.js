/**
 * Leaflet Resilience & Zero-Crash Patch
 * 
 * Prevents Leaflet from crashing with "Invalid LatLng object: (NaN, NaN)"
 * when Chrome DevTools / Inspect Element is opened, when the browser is resized,
 * or when the map container has zero dimensions (e.g. hidden on mobile breakpoints).
 */

import L from 'leaflet';

if (typeof window !== 'undefined' && L && !L.__goonstay_resilience_installed) {
  L.__goonstay_resilience_installed = true;

  const DEFAULT_FALLBACK_LAT = 23.0225; // Ahmedabad / India Center
  const DEFAULT_FALLBACK_LNG = 72.5714;

  const isSafeNum = (val) => Number.isFinite(Number(val)) && !isNaN(Number(val));

  // 1. Patch SphericalMercator Projection unproject
  if (L.Projection && L.Projection.SphericalMercator) {
    const origUnproject = L.Projection.SphericalMercator.unproject.bind(L.Projection.SphericalMercator);
    L.Projection.SphericalMercator.unproject = function (point) {
      if (!point || !isSafeNum(point.x) || !isSafeNum(point.y)) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
      try {
        const res = origUnproject(point);
        if (!res || !isSafeNum(res.lat) || !isSafeNum(res.lng)) {
          return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
        }
        return res;
      } catch (e) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
    };
  }

  // 2. Patch EPSG3857 CRS pointToLatLng
  if (L.CRS && L.CRS.EPSG3857) {
    const origPointToLatLng = L.CRS.EPSG3857.pointToLatLng.bind(L.CRS.EPSG3857);
    L.CRS.EPSG3857.pointToLatLng = function (point, zoom) {
      if (!point || !isSafeNum(point.x) || !isSafeNum(point.y)) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
      try {
        const res = origPointToLatLng(point, zoom);
        if (!res || !isSafeNum(res.lat) || !isSafeNum(res.lng)) {
          return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
        }
        return res;
      } catch (e) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
    };
  }

  // 3. Patch Map prototype containerPointToLatLng and layerPointToLatLng
  if (L.Map && L.Map.prototype) {
    const origContainerPointToLatLng = L.Map.prototype.containerPointToLatLng;
    L.Map.prototype.containerPointToLatLng = function (point) {
      if (!point || !isSafeNum(point.x) || !isSafeNum(point.y)) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
      try {
        const res = origContainerPointToLatLng.call(this, point);
        if (!res || !isSafeNum(res.lat) || !isSafeNum(res.lng)) {
          return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
        }
        return res;
      } catch (e) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
    };

    const origLayerPointToLatLng = L.Map.prototype.layerPointToLatLng;
    L.Map.prototype.layerPointToLatLng = function (point) {
      if (!point || !isSafeNum(point.x) || !isSafeNum(point.y)) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
      try {
        const res = origLayerPointToLatLng.call(this, point);
        if (!res || !isSafeNum(res.lat) || !isSafeNum(res.lng)) {
          return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
        }
        return res;
      } catch (e) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
    };

    // 4. Guard panTo and flyTo on Map prototype
    const origPanTo = L.Map.prototype.panTo;
    L.Map.prototype.panTo = function (latlng, options) {
      if (!latlng) return this;
      let sLat, sLng;
      if (Array.isArray(latlng)) {
        sLat = latlng[0];
        sLng = latlng[1];
      } else if (typeof latlng === 'object') {
        sLat = latlng.lat;
        sLng = latlng.lng;
      }
      if (!isSafeNum(sLat) || !isSafeNum(sLng)) {
        return this; // Drop invalid move safely
      }
      try {
        return origPanTo.call(this, latlng, options);
      } catch (e) {
        return this;
      }
    };

    const origFlyTo = L.Map.prototype.flyTo;
    L.Map.prototype.flyTo = function (latlng, zoom, options) {
      if (!latlng) return this;
      let sLat, sLng;
      if (Array.isArray(latlng)) {
        sLat = latlng[0];
        sLng = latlng[1];
      } else if (typeof latlng === 'object') {
        sLat = latlng.lat;
        sLng = latlng.lng;
      }
      if (!isSafeNum(sLat) || !isSafeNum(sLng)) {
        return this; // Drop invalid move safely
      }
      try {
        return origFlyTo.call(this, latlng, zoom, options);
      } catch (e) {
        return this;
      }
    };

    // 5. Guard getCenter on Map prototype
    const origGetCenter = L.Map.prototype.getCenter;
    L.Map.prototype.getCenter = function () {
      try {
        const center = origGetCenter.call(this);
        if (!center || !isSafeNum(center.lat) || !isSafeNum(center.lng)) {
          return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
        }
        return center;
      } catch (e) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
    };
  }

  // 6. Guard L.latLng wrapper function
  const origLatLngFn = L.latLng;
  L.latLng = function (a, b, c) {
    if (!a && a !== 0) {
      return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
    }
    try {
      const res = origLatLngFn(a, b, c);
      if (!res || !isSafeNum(res.lat) || !isSafeNum(res.lng)) {
        return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
      }
      return res;
    } catch (e) {
      return new L.LatLng(DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG);
    }
  };

  // 7. Guard L.marker factory function
  const origMarker = L.marker;
  L.marker = function (latlng, options) {
    let safeLatLng = latlng;
    let sLat, sLng;
    if (Array.isArray(latlng)) {
      sLat = latlng[0];
      sLng = latlng[1];
    } else if (typeof latlng === 'object' && latlng) {
      sLat = latlng.lat;
      sLng = latlng.lng;
    }
    if (!isSafeNum(sLat) || !isSafeNum(sLng)) {
      safeLatLng = [DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG];
    }
    try {
      return origMarker.call(L, safeLatLng, options);
    } catch (e) {
      return origMarker.call(L, [DEFAULT_FALLBACK_LAT, DEFAULT_FALLBACK_LNG], options);
    }
  };
}

export default L;
