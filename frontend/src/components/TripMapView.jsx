import React, { useEffect, useRef, useCallback } from 'react';
import L from '../utils/leafletPatch';
import 'leaflet/dist/leaflet.css';
import { Compass, RotateCcw, MapPin, ZoomIn, ZoomOut, ShieldCheck, Sparkles } from 'lucide-react';
import { isValidLatLng } from '../utils/geoUtils';

// Coordinates for all Indian and subcontinental trip destinations shown in map
export const TRIP_CITY_COORDINATES = {
  amritsar: [31.6340, 74.8723],
  kathmandu: [27.7172, 85.3240],
  manali: [32.2432, 77.1892],
  shimla: [31.1048, 77.1734],
  delhi: [28.6139, 77.2090],
  'new delhi': [28.6139, 77.2090],
  jaipur: [26.9124, 75.7873],
  udaipur: [24.5854, 73.7125],
  ahmedabad: [23.0225, 72.5714],
  surat: [21.1702, 72.8311],
  mumbai: [19.0760, 72.8777],
  pune: [18.5204, 73.8567],
  'pune city': [18.5204, 73.8567],
  goa: [15.2993, 74.1240],
  'south goa': [15.1500, 73.9800],
  'north goa': [15.5500, 73.7800],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  kochi: [9.9312, 76.2673],
  chennai: [13.0827, 80.2707],
  hyderabad: [17.3850, 78.4867],
  kolkata: [22.5726, 88.3639],
  varanasi: [25.3176, 82.9739],
  rishikesh: [30.0869, 78.2676],
  agra: [27.1767, 78.0081]
};

// Icons categorized by destination vibe (matching the uploaded reference style)
const getCityIconSvg = (cityName) => {
  const lower = (cityName || '').toLowerCase();
  
  // Beach & Coastal
  if (lower.includes('goa') || lower.includes('kochi') || lower.includes('mumbai') || lower.includes('chennai')) {
    return `
      <svg class="w-4 h-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1 12h8l1-12h-1z"/>
        <path d="M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3"/>
        <path d="M5.8 11.3 4.2 13"/>
        <path d="m8 10.5-.8 3.5"/>
        <path d="m14 13.5.8 3.5"/>
      </svg>
    `;
  }
  
  // Palace & Heritage
  if (lower.includes('jaipur') || lower.includes('udaipur') || lower.includes('ahmedabad') || lower.includes('varanasi') || lower.includes('agra')) {
    return `
      <svg class="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 21h18"/>
        <path d="M5 21V7l7-4 7 4v14"/>
        <path d="M9 10h6"/>
        <path d="M9 14h6"/>
        <path d="M10 21v-4h4v4"/>
      </svg>
    `;
  }

  // Spiritual & Northern
  if (lower.includes('amritsar') || lower.includes('kathmandu') || lower.includes('rishikesh')) {
    return `
      <svg class="w-4 h-4 text-[#8B63B5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3"/>
        <path d="M12 2v3"/>
        <path d="M12 19v3"/>
        <path d="m4.93 4.93 2.12 2.12"/>
        <path d="m16.95 16.95 2.12 2.12"/>
        <path d="M2 12h3"/>
        <path d="M19 12h3"/>
        <path d="m4.93 19.07 2.12-2.12"/>
        <path d="m16.95 7.05 2.12-2.12"/>
      </svg>
    `;
  }

  // Modern Metro & Tech
  if (lower.includes('bengaluru') || lower.includes('bangalore') || lower.includes('pune') || lower.includes('surat') || lower.includes('delhi') || lower.includes('hyderabad')) {
    return `
      <svg class="w-4 h-4 text-[#8B63B5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/>
        <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/>
        <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/>
        <path d="M10 6h4"/>
        <path d="M10 10h4"/>
        <path d="M10 14h4"/>
        <path d="M10 18h4"/>
      </svg>
    `;
  }

  // Default Travel / Mountain
  return `
    <svg class="w-4 h-4 text-[#8B63B5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="m8 3 4 8 5-5 5 15H2L8 3z"/>
    </svg>
  `;
};

const getCityBgColor = (cityName) => {
  const lower = (cityName || '').toLowerCase();
  if (lower.includes('goa') || lower.includes('kochi') || lower.includes('chennai')) return 'bg-emerald-50 border-emerald-200';
  if (lower.includes('jaipur') || lower.includes('udaipur') || lower.includes('agra')) return 'bg-amber-50 border-amber-200';
  if (lower.includes('amritsar') || lower.includes('kathmandu')) return 'bg-[#F4EFFA] border-[#E4D7F5]';
  if (lower.includes('bengaluru') || lower.includes('bangalore') || lower.includes('pune')) return 'bg-[#F4EFFA] border-[#E4D7F5]';
  return 'bg-slate-50 border-slate-200';
};

const INDIA_CENTER = [22.0, 78.9];
const INDIA_ZOOM = 5;

const TripMapView = ({
  destinations = [],
  selectedCity = 'ALL',
  onSelectCity,
  className = "w-full h-full"
}) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef(new Map());

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: INDIA_CENTER,
        zoom: INDIA_ZOOM,
        minZoom: 4,
        maxZoom: 16,
        zoomControl: false,
        attributionControl: false,
        trackResize: false, // Prevent Leaflet internal unmeasured window onresize handler
      });

      // Tile Layer: Support custom API Key if provided in .env, otherwise use reliable OpenStreetMap & Google Road tiles (No API key required)
      const mapTilerKey = import.meta.env.VITE_MAP_API_KEY || import.meta.env.VITE_MAPTILER_API_KEY || '';
      const googleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

      let tileLayer;
      if (mapTilerKey) {
        tileLayer = L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${mapTilerKey}`, {
          maxZoom: 19,
          attribution: '&copy; MapTiler &copy; OpenStreetMap'
        });
      } else if (googleMapsKey) {
        tileLayer = L.tileLayer(`https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&key=${googleMapsKey}`, {
          subdomains: ['0', '1', '2', '3'],
          maxZoom: 20,
          attribution: '&copy; Google Maps'
        });
      } else {
        // High-reliability clean OpenStreetMap tiles - 100% Free, NO API key required, zero watermark
        tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        });
      }

      tileLayer.addTo(map);

      mapInstanceRef.current = map;

      // Invalidate size once DOM paints if container has positive dimensions
      setTimeout(() => {
        const el = mapContainerRef.current;
        if (el && el.clientWidth > 10 && el.clientHeight > 10) {
          try {
            map.invalidateSize({ debounceMoveend: true, pan: false });
          } catch (e) {
            // ignore
          }
        }
      }, 250);
    }

    const resizeObserver = new ResizeObserver(() => {
      const el = mapContainerRef.current;
      if (!el || !mapInstanceRef.current) return;
      if (el.clientWidth <= 10 || el.clientHeight <= 10) return;
      try {
        mapInstanceRef.current.invalidateSize({ debounceMoveend: true, pan: false });
      } catch (err) {
        // Silently catch unmeasured resize during DevTools toggling
      }
    });

    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Update Markers whenever destinations or selectedCity changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear existing markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    destinations.forEach((dest) => {
      // Strictly only render map pins for destinations that actually have active, verified hotel stays
      if (!dest || !dest.count || dest.count <= 0) return;

      const cityKey = (dest.name || '').trim().toLowerCase();
      const coords = TRIP_CITY_COORDINATES[cityKey] || [dest.lat, dest.lng];

      if (!isValidLatLng(coords)) return;

      const isSelected = selectedCity && selectedCity.toLowerCase() === dest.name.toLowerCase();
      const iconSvg = getCityIconSvg(dest.name);
      const bgClass = getCityBgColor(dest.name);
      const count = dest.count || 0;

      // Custom HTML Marker matching the screenshot
      const markerHtml = `
        <div class="trip-map-marker-container ${isSelected ? 'is-selected' : ''}" id="trip-city-${cityKey}">
          <div class="trip-pin-card shadow-md ${isSelected ? 'ring-2 ring-[#8B63B5] shadow-xl scale-110' : ''}">
            <div class="trip-pin-icon-box ${bgClass}">
              ${iconSvg}
            </div>
            ${count > 0 ? `<span class="trip-pin-count-pill">${count}</span>` : ''}
          </div>
          <div class="trip-pin-pointer ${isSelected ? 'pointer-selected' : ''}"></div>
          <div class="trip-pin-label ${isSelected ? 'label-selected' : ''}">
            ${dest.name}
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'trip-leaflet-marker-wrapper',
        html: markerHtml,
        iconSize: [60, 60],
        iconAnchor: [30, 40]
      });

      const marker = L.marker(coords, {
        icon: customIcon,
        zIndexOffset: isSelected ? 1000 : (count > 0 ? 500 : 100)
      }).addTo(map);

      // Click to select city
      marker.on('click', () => {
        if (onSelectCity) {
          onSelectCity(dest.name);
        }
        if (isValidLatLng(coords)) {
          map.flyTo(coords, Math.max(map.getZoom(), 8), {
            duration: 1.0,
            easeLinearity: 0.25
          });
        }
      });

      markersRef.current.set(dest.name.toLowerCase(), marker);
    });
  }, [destinations, selectedCity, onSelectCity]);

  // Smoothly center/fly to selected city when selectedCity changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!selectedCity || selectedCity === 'ALL') {
      if (isValidLatLng(INDIA_CENTER)) {
        map.flyTo(INDIA_CENTER, INDIA_ZOOM, { duration: 1.2 });
      }
      return;
    }

    const cityKey = selectedCity.trim().toLowerCase();
    const coords = TRIP_CITY_COORDINATES[cityKey];
    if (isValidLatLng(coords)) {
      map.flyTo(coords, 9, { duration: 1.2, easeLinearity: 0.25 });
    }
  }, [selectedCity]);

  // Reset to All India Overview
  const handleResetToIndia = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (onSelectCity) {
      onSelectCity('ALL');
    }
    if (isValidLatLng(INDIA_CENTER)) {
      map.flyTo(INDIA_CENTER, INDIA_ZOOM, { duration: 1.0 });
    }
  }, [onSelectCity]);

  // Zoom controls
  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();

  return (
    <div className={`relative ${className} select-none overflow-hidden rounded-2xl bg-slate-100 border border-slate-200/90 shadow-sm`}>
      {/* Map DOM Canvas */}
      <div ref={mapContainerRef} className="w-full h-full z-10" />

      {/* Floating Map Controls - Top Right */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleResetToIndia}
          title="Reset to All India View"
          className="px-3 py-2 bg-white/95 hover:bg-white text-slate-800 hover:text-[#8B63B5] rounded-xl shadow-md border border-slate-200/80 text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer backdrop-blur-xs"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#8B63B5]" />
          <span className="hidden sm:inline">All India</span>
        </button>

        <div className="flex flex-col bg-white/95 rounded-xl shadow-md border border-slate-200/80 overflow-hidden backdrop-blur-xs">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom In"
            className="p-2 text-slate-700 hover:text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors border-b border-slate-100 flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom Out"
            className="p-2 text-slate-700 hover:text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Information Pill */}
      <div className="absolute bottom-4 left-4 z-20 pointer-events-none">
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/90 backdrop-blur-md rounded-full shadow-md border border-slate-200/80 text-[11px] font-black text-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Click any destination pin on map</span>
        </div>
      </div>

      {/* Embedded CSS for custom Leaflet marker styling */}
      <style>{`
        .trip-leaflet-marker-wrapper {
          background: transparent !important;
          border: none !important;
        }
        .trip-map-marker-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          cursor: pointer;
          transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .trip-map-marker-container:hover {
          transform: translateY(-4px) scale(1.08);
          z-index: 9999 !important;
        }
        .trip-map-marker-container.is-selected {
          transform: translateY(-6px) scale(1.15);
          z-index: 10000 !important;
        }
        .trip-pin-card {
          position: relative;
          background: #ffffff;
          border-radius: 12px;
          padding: 4px;
          border: 1px solid rgba(226, 232, 240, 0.95);
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s ease;
        }
        .trip-pin-icon-box {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid transparent;
        }
        .trip-pin-count-pill {
          position: absolute;
          top: -6px;
          right: -6px;
          background: #8B63B5;
          color: #ffffff;
          font-size: 9px;
          font-weight: 900;
          padding: 1px 5px;
          border-radius: 9999px;
          box-shadow: 0 2px 5px rgba(139, 99, 181, 0.4);
          border: 1.5px solid #ffffff;
        }
        .trip-pin-pointer {
          width: 0;
          height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 6px solid #ffffff;
          filter: drop-shadow(0 2px 1px rgba(0, 0, 0, 0.08));
          margin-top: -1px;
        }
        .trip-pin-pointer.pointer-selected {
          border-top-color: #8B63B5;
        }
        .trip-pin-label {
          margin-top: 2px;
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(4px);
          color: #1e293b;
          font-weight: 800;
          font-size: 10px;
          padding: 2px 6px;
          border-radius: 6px;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
          border: 1px solid rgba(226, 232, 240, 0.8);
          white-space: nowrap;
          letter-spacing: -0.01em;
          transition: all 0.2s ease;
        }
        .trip-map-marker-container:hover .trip-pin-label {
          color: #8B63B5;
          font-weight: 900;
          background: #ffffff;
          box-shadow: 0 4px 10px rgba(139, 99, 181, 0.2);
        }
        .trip-pin-label.label-selected {
          background: #8B63B5 !important;
          color: #ffffff !important;
          font-weight: 900 !important;
          border-color: #8B63B5 !important;
          box-shadow: 0 4px 12px rgba(139, 99, 181, 0.35) !important;
        }
      `}</style>
    </div>
  );
};

export default TripMapView;
