import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import L from '../utils/leafletPatch';
import 'leaflet/dist/leaflet.css';
import { Star, MapPin, Heart, X, ArrowRight, Navigation, Layers, Compass, RotateCcw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { isHotelActive } from '../utils/hotelFilter';
import { CITY_COORDINATES, getHotelCoordinates, isValidLatLng } from '../utils/geoUtils';

export { CITY_COORDINATES, getHotelCoordinates };

const HotelMapView = ({
  allHotels = [],
  hotels = [],
  checkIn,
  checkOut,
  rooms = 1,
  guests = 2,
  userWishlist = [],
  onToggleWishlist,
  activeCity = '',
  hoveredHotelId = null,
  selectedHotelId = null,
  onSelectHotel,
  onBoundsChange,
  focusedHotelCoords = null,
  className = "w-full h-full"
}) => {
  const { t } = useLanguage();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersMapRef = useRef(new Map());
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [autoSearchOnMove, setAutoSearchOnMove] = useState(true);
  const [hasMovedSinceLastSearch, setHasMovedSinceLastSearch] = useState(false);
  const boundsTimeoutRef = useRef(null);
  const isProgrammaticMoveRef = useRef(false);
  const lastActiveCityRef = useRef(activeCity);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const cityKey = String(typeof activeCity === 'string' ? activeCity : activeCity?.name || activeCity?.city || '').trim().toLowerCase();
      const initialCenter = isValidLatLng(CITY_COORDINATES[cityKey]) ? CITY_COORDINATES[cityKey] : [23.0225, 72.5714]; // Default Ahmedabad / India center
      const initialZoom = isValidLatLng(CITY_COORDINATES[cityKey]) ? 10 : 10;

      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: initialZoom,
        zoomControl: true,
        scrollWheelZoom: true,
        trackResize: false, // Prevent Leaflet internal unmeasured window onresize handler
      });

      // Sleek OpenStreetMap tiles
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);

      map.on('click', () => {
        setSelectedHotel(null);
        if (typeof onSelectHotel === 'function') {
          onSelectHotel(null);
        }
      });

      // Map drag and zoom change listener
      const handleMapMove = () => {
        if (isProgrammaticMoveRef.current) {
          isProgrammaticMoveRef.current = false;
          return;
        }

        if (boundsTimeoutRef.current) {
          clearTimeout(boundsTimeoutRef.current);
        }

        boundsTimeoutRef.current = setTimeout(() => {
          if (!mapInstanceRef.current) return;
          try {
            const b = mapInstanceRef.current.getBounds();
            const c = mapInstanceRef.current.getCenter();
            if (!b || !c || !isValidLatLng(c)) return;

            const boundsData = {
              north: b.getNorth(),
              south: b.getSouth(),
              east: b.getEast(),
              west: b.getWest(),
              center: [c.lat, c.lng],
              zoom: mapInstanceRef.current.getZoom()
            };

            if (autoSearchOnMove) {
              const size = mapInstanceRef.current.getSize();
              if (size && size.x > 0 && size.y > 0 && typeof onBoundsChange === 'function') {
                onBoundsChange(boundsData);
              }
              setHasMovedSinceLastSearch(false);
            } else {
              setHasMovedSinceLastSearch(true);
            }
          } catch (e) {
            // Guard against unmeasured map
          }
        }, 220);
      };

      map.on('moveend', handleMapMove);
      map.on('zoomend', handleMapMove);

      mapInstanceRef.current = map;

      // Initial bounds dispatch
      setTimeout(() => {
        if (mapInstanceRef.current && typeof onBoundsChange === 'function') {
          try {
            const b = mapInstanceRef.current.getBounds();
            const c = mapInstanceRef.current.getCenter();
            if (b && c && isValidLatLng(c)) {
              onBoundsChange({
                north: b.getNorth(),
                south: b.getSouth(),
                east: b.getEast(),
                west: b.getWest(),
                center: [c.lat, c.lng],
                zoom: mapInstanceRef.current.getZoom(),
                isProgrammatic: true
              });
            }
          } catch (e) {
            // Guard against unmeasured map
          }
        }
      }, 350);
    }

    const resizeObserver = new ResizeObserver(() => {
      const el = mapContainerRef.current;
      if (!el || !mapInstanceRef.current) return;
      // Do not invalidate size if container is hidden or collapsed during Inspect/responsive view
      if (!el.offsetWidth || !el.offsetHeight || el.clientWidth <= 10 || el.clientHeight <= 10) return;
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
      if (boundsTimeoutRef.current) clearTimeout(boundsTimeoutRef.current);
      resizeObserver.disconnect();
    };
  }, []);

  // Center on city when activeCity prop changes explicitly
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const cityKey = String(typeof activeCity === 'string' ? activeCity : activeCity?.name || activeCity?.city || '').trim().toLowerCase();

    if (cityKey && cityKey !== lastActiveCityRef.current) {
      lastActiveCityRef.current = cityKey;
      const targetCoords = CITY_COORDINATES[cityKey];
      if (isValidLatLng(targetCoords)) {
        isProgrammaticMoveRef.current = true;
        mapInstanceRef.current.flyTo(targetCoords, 12.5, {
          duration: 1.2
        });
      }
    }
  }, [activeCity]);

  // Pan to focused hotel coordinates when user clicks a card on the left
  useEffect(() => {
    if (!mapInstanceRef.current || !isValidLatLng(focusedHotelCoords)) return;
    isProgrammaticMoveRef.current = true;
    mapInstanceRef.current.panTo(focusedHotelCoords, {
      animate: true,
      duration: 0.6
    });
  }, [focusedHotelCoords]);

  // Render Markers on Map: Use allHotels (or hotels) to place Airbnb style price badge markers
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    // Remove existing markers
    markersMapRef.current.forEach((marker) => marker.remove());
    markersMapRef.current.clear();

    const pool = (allHotels && allHotels.length > 0 ? allHotels : hotels).filter(isHotelActive);

    pool.forEach((hotel) => {
      const coords = getHotelCoordinates(hotel);
      if (!isValidLatLng(coords)) return;

      const price = hotel.starting_price || 2499;
      const formattedPrice = `₹${Number(price).toLocaleString('en-IN')}`;
      const isSelected = (selectedHotelId && selectedHotelId === hotel.id) || (selectedHotel && selectedHotel.id === hotel.id);
      const isHovered = hoveredHotelId && hoveredHotelId === hotel.id;

      // Airbnb Style Price Badge Icon
      const customIcon = L.divIcon({
        className: 'airbnb-price-marker-wrapper',
        html: `
          <div class="airbnb-price-badge ${isSelected ? 'active' : ''} ${isHovered ? 'hovered' : ''}" id="marker-hotel-${hotel.id}">
            <span class="badge-price">${formattedPrice}</span>
          </div>
        `,
        iconSize: [76, 32],
        iconAnchor: [38, 16],
      });

      const marker = L.marker(coords, {
        icon: customIcon,
        zIndexOffset: isSelected || isHovered ? 1000 : 10
      }).addTo(map);

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedHotel(hotel);
        if (typeof onSelectHotel === 'function') {
          onSelectHotel(hotel);
        }
        isProgrammaticMoveRef.current = true;
        
        // Pan so the clicked pin stays visible above the bottom preview card
        try {
          const point = map.project(coords, map.getZoom());
          const targetPoint = point.add([0, 80]); // Shift center down so pin sits nicely above preview card
          const targetLatLng = map.unproject(targetPoint, map.getZoom());
          if (isValidLatLng(targetLatLng)) {
            map.panTo(targetLatLng, { animate: true, duration: 0.4 });
          } else if (isValidLatLng(coords)) {
            map.panTo(coords, { animate: true, duration: 0.4 });
          }
        } catch {
          if (isValidLatLng(coords)) {
            map.panTo(coords, { animate: true, duration: 0.4 });
          }
        }
      });

      marker.on('mouseover', () => {
        const el = document.getElementById(`marker-hotel-${hotel.id}`);
        if (el) el.classList.add('hovered');
      });

      marker.on('mouseout', () => {
        const el = document.getElementById(`marker-hotel-${hotel.id}`);
        if (el && !(hoveredHotelId === hotel.id)) el.classList.remove('hovered');
      });

      markersMapRef.current.set(hotel.id, marker);
    });

    // Invalidate size once to ensure perfect rendering
    setTimeout(() => {
      const el = mapContainerRef.current;
      if (mapInstanceRef.current && el && el.clientWidth > 10 && el.clientHeight > 10) {
        try {
          mapInstanceRef.current.invalidateSize({ debounceMoveend: true, pan: false });
        } catch (e) {}
      }
    }, 200);

  }, [allHotels, hotels]);

  // Synchronize hover state from left list to map markers
  useEffect(() => {
    markersMapRef.current.forEach((marker, id) => {
      const el = document.getElementById(`marker-hotel-${id}`);
      if (!el) return;

      const isCurrentHovered = hoveredHotelId === id;
      const isCurrentSelected = (selectedHotelId === id) || (selectedHotel && selectedHotel.id === id);

      if (isCurrentHovered) {
        el.classList.add('hovered');
        marker.setZIndexOffset(1000);
      } else {
        el.classList.remove('hovered');
      }

      if (isCurrentSelected) {
        el.classList.add('active');
        marker.setZIndexOffset(1000);
      } else {
        el.classList.remove('active');
        if (!isCurrentHovered) marker.setZIndexOffset(10);
      }
    });
  }, [hoveredHotelId, selectedHotelId, selectedHotel]);

  // Sync selectedHotel with external selectedHotelId
  useEffect(() => {
    if (selectedHotelId) {
      const pool = allHotels.length > 0 ? allHotels : hotels;
      const found = pool.find((h) => h.id === selectedHotelId);
      if (found) setSelectedHotel(found);
    }
  }, [selectedHotelId, allHotels, hotels]);

  // Manual trigger when "Search this area" is clicked
  const handleManualSearchThisArea = () => {
    if (!mapInstanceRef.current) return;
    try {
      const b = mapInstanceRef.current.getBounds();
      const c = mapInstanceRef.current.getCenter();
      if (!b || !c || !isValidLatLng(c)) return;
      if (typeof onBoundsChange === 'function') {
        onBoundsChange({
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest(),
          center: [c.lat, c.lng],
          zoom: mapInstanceRef.current.getZoom()
        });
      }
      setHasMovedSinceLastSearch(false);
    } catch (e) {
      // ignore
    }
  };

  return (
    <div className={`relative ${className} overflow-hidden bg-slate-100`}>
      
      {/* Interactive Map DOM */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Floating Map Controls & "Search as I move the map" Toggle */}
      <div className="absolute top-3 inset-x-0 mx-auto w-fit z-[400] flex items-center gap-2">
        {hasMovedSinceLastSearch && !autoSearchOnMove && (
          <button
            type="button"
            onClick={handleManualSearchThisArea}
            className="bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer animate-in fade-in zoom-in-95 duration-150"
          >
            <Compass className="w-3.5 h-3.5 animate-spin" />
            <span>Search this area</span>
          </button>
        )}

        <label className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-md border border-slate-200/90 flex items-center gap-2 text-[11px] font-extrabold text-slate-800 cursor-pointer select-none hover:bg-white transition-colors">
          <input
            type="checkbox"
            checked={autoSearchOnMove}
            onChange={(e) => setAutoSearchOnMove(e.target.checked)}
            className="rounded text-[#8B63B5] focus:ring-[#8B63B5] w-3.5 h-3.5 cursor-pointer accent-[#8B63B5]"
          />
          <span>Search as I move the map</span>
        </label>
      </div>

      {/* Floating Airbnb Style Hotel Preview Card (Pops up when badge is clicked) */}
      {selectedHotel && (
        <div className="absolute bottom-4 inset-x-0 mx-auto z-[450] w-[92%] max-w-[360px] sm:max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-up">
          
          {/* Close Button */}
          <button
            type="button"
            onClick={() => {
              setSelectedHotel(null);
              if (typeof onSelectHotel === 'function') onSelectHotel(null);
            }}
            className="absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-sm transition-all shadow-md cursor-pointer"
            title="Close preview"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="flex flex-col">
            {/* Thumbnail Image */}
            <div className="w-full h-36 relative bg-slate-200 shrink-0 overflow-hidden">
              <img
                src={selectedHotel.primary_image || selectedHotel.cover_image || (selectedHotel.images && selectedHotel.images[0]?.display_url) || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80'}
                alt={selectedHotel.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span>{selectedHotel.star_rating || 4}★</span>
                {selectedHotel.reviews_count > 0 && (
                  <span className="text-slate-300">({selectedHotel.reviews_count})</span>
                )}
              </div>

              {/* Wishlist Button */}
              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={(e) => onToggleWishlist(e, selectedHotel)}
                  className={`absolute top-2 left-2 p-1.5 rounded-full backdrop-blur-md shadow-md transition-all z-10 cursor-pointer ${
                    userWishlist.includes(selectedHotel.id)
                      ? 'bg-[#8B63B5] text-white hover:bg-[#764EA0] scale-105'
                      : 'bg-slate-900/60 text-white hover:bg-[#8B63B5]'
                  }`}
                  title={userWishlist.includes(selectedHotel.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
                >
                  <Heart className={`w-3 h-3 ${userWishlist.includes(selectedHotel.id) ? 'fill-current' : ''}`} />
                </button>
              )}
            </div>

            {/* Content Details */}
            <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
              <div>
                <div className="flex items-start justify-between gap-1">
                  <h4 className="text-xs font-black text-slate-900 line-clamp-1 hover:text-[#8B63B5] transition-colors">
                    {t(selectedHotel.name)}
                  </h4>
                  {selectedHotel.guest_rating ? (
                    <span className="flex items-center gap-0.5 text-[10px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md shrink-0 border border-emerald-200">
                      ★ {Number(selectedHotel.guest_rating).toFixed(1)}
                    </span>
                  ) : null}
                </div>

                <p className="text-[10.5px] font-bold text-slate-500 flex items-center gap-1 mt-0.5 line-clamp-1">
                  <MapPin className="w-3 h-3 text-[#8B63B5] shrink-0" />
                  {selectedHotel.city ? t(selectedHotel.city) : 'Prime Location'}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-sm font-black text-[#8B63B5]">
                      ₹{Number(selectedHotel.starting_price || 2499).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[9.5px] text-slate-500 font-bold">/ night</span>
                  </div>
                </div>

                <Link
                  to={`/hotels/${selectedHotel.id}?check_in=${checkIn}&check_out=${checkOut}&rooms=${rooms}&guests=${guests}`}
                  className="btn-rose py-1.5 px-3 text-[11px] font-black rounded-lg shadow-sm flex items-center gap-1 group shrink-0"
                >
                  <span>{t('view_details')}</span>
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Airbnb Price Marker & Map Global Styles */}
      <style>{`
        .airbnb-price-marker-wrapper {
          background: transparent !important;
          border: none !important;
        }
        .airbnb-price-badge {
          background-color: #ffffff;
          color: #0f172a;
          font-weight: 800;
          font-size: 11.5px;
          line-height: 1;
          padding: 6px 9px;
          border-radius: 9999px;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.18), 0 1px 3px rgba(0, 0, 0, 0.08);
          border: 1px solid rgba(203, 213, 225, 0.9);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          white-space: nowrap;
          cursor: pointer;
          transition: all 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
          transform-origin: center center;
          user-select: none;
        }
        .airbnb-price-badge:hover,
        .airbnb-price-badge.hovered {
          background-color: #0f172a !important; /* Dark Slate as in Airbnb screenshot */
          color: #ffffff !important;
          transform: scale(1.15) !important;
          box-shadow: 0 8px 22px rgba(15, 23, 42, 0.45) !important;
          border-color: #0f172a !important;
          z-index: 9999 !important;
        }
        .airbnb-price-badge.hovered .badge-price,
        .airbnb-price-badge:hover .badge-price {
          color: #ffffff !important;
        }
        .airbnb-price-badge.active {
          background-color: #0f172a !important;
          color: #ffffff !important;
          transform: scale(1.2) !important;
          box-shadow: 0 10px 26px rgba(15, 23, 42, 0.55) !important;
          border-color: #ffffff !important;
          z-index: 10000 !important;
        }
        .airbnb-price-badge.active .badge-price {
          color: #ffffff !important;
        }
        .leaflet-container {
          font-family: inherit;
          width: 100%;
          height: 100%;
        }
        .leaflet-control-zoom {
          border-radius: 14px !important;
          overflow: hidden !important;
          box-shadow: 0 4px 14px rgba(0,0,0,0.12) !important;
          border: 1px solid #e2e8f0 !important;
          margin-right: 14px !important;
          margin-bottom: 24px !important;
        }
        .leaflet-control-zoom a {
          background: #ffffff !important;
          color: #0f172a !important;
          font-weight: 900 !important;
          border-bottom: 1px solid #f1f5f9 !important;
        }
        .leaflet-control-zoom a:hover {
          background: #f8fafc !important;
          color: #8B63B5 !important;
        }
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-slide-up {
          animation: slideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

    </div>
  );
};

export default HotelMapView;
