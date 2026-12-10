import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../utils/urlManager';
import {
  Search, MapPin, Calendar, Users, Star, Filter, ArrowUpDown,
  SlidersHorizontal, CheckCircle2, Hotel, ShieldCheck, Heart, Sparkles, Tag,
  Utensils, X, RotateCcw, Building2, Waves, Palmtree, Landmark, Compass,
  LayoutGrid, Map as MapIcon, Navigation, ArrowRight, Eye
} from 'lucide-react';
import api from '../services/api';
import { hotelService, wishlistService } from '../services';
import { filterActiveHotels, isHotelActive } from '../utils/hotelFilter';
import { calculateDistanceKm, getHotelCoordinates, findClosestCity, isValidLatLng, CITY_COORDINATES } from '../utils/geoUtils';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import VoiceSearchButton from '../components/VoiceSearchButton';
import HotelMapView from '../components/HotelMapView';
import CategoryTabs from '../components/CategoryTabs';
import Pagination from '../components/Pagination';
import GoOnStayLoader from '../components/GoOnStayLoader';

const defaultAmenities = [
  'Free High-Speed Wi-Fi',
  'Swimming Pool',
  'Complimentary Breakfast',
  'Free Parking',
  'Spa & Wellness Center',
  'Air Conditioning',
  'Fitness Center & Gym'
];

const getRatingLabel = (rating) => {
  const num = parseFloat(rating);
  if (isNaN(num)) return 'Newly Listed';
  if (num >= 4.7) return 'Exceptional';
  if (num >= 4.5) return 'Superb';
  if (num >= 4.0) return 'Very Good';
  if (num >= 3.5) return 'Good';
  return 'Rated';
};

// Common speech recognition variations, phonetics, and travel synonyms
const RELATED_SYNONYMS = {
  radison: ['radisson'],
  radisson: ['radison'],
  hyaat: ['hyatt'],
  hyat: ['hyatt'],
  hyatt: ['hyaat', 'hyat'],
  merriot: ['marriott'],
  mariott: ['marriott'],
  marriot: ['marriott'],
  marriott: ['merriot', 'mariott'],
  lila: ['leela'],
  leela: ['lila'],
  obroy: ['oberoi'],
  oberoy: ['oberoi'],
  oberoi: ['obroy', 'oberoy'],
  taaj: ['taj'],
  taj: ['taaj'],
  mahel: ['mahal'],
  mahal: ['mahel'],
  palace: ['heritage', 'royal', 'fort', 'haveli', 'mahal', 'lake', 'udaipur', 'jaipur'],
  resort: ['villas', 'spa', 'retreat', 'beach', 'goa', 'pool'],
  beach: ['sea', 'ocean', 'coast', 'waterfront', 'goa', 'beachfront'],
  sea: ['beach', 'ocean', 'waterfront', 'coast'],
  pool: ['swimming pool', 'water'],
  luxury: ['5-star', '5 star', 'premium', 'grand', 'palace'],
  budget: ['cheap', 'affordable', 'economy'],
};

const STOP_WORDS_SET = new Set([
  'hotel', 'hotels', 'in', 'at', 'the', 'a', 'an', 'near', 'me', 'pe', 'ke',
  'ka', 'ki', 'se', 'room', 'rooms', 'stay', 'stays', 'show', 'find', 'book',
  'best', 'good', 'mujhe', 'chahiye', 'karo', 'dikhao', 'dikhana', 'batao',
  'and', 'or', 'for', 'of', 'to', 'city'
]);

// Extract meaningful tokens
const extractQueryTokens = (query) => {
  if (!query) return [];
  const words = query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const meaningful = words.filter(w => !STOP_WORDS_SET.has(w) && w.length > 1);
  return meaningful.length > 0 ? meaningful : words.filter(w => w.length > 1);
};

// Calculate match score for hotel against voice/text query
const calculateHotelMatchScore = (hotel, query) => {
  if (!query) return 100;
  const cleanQ = query.trim().toLowerCase();
  if (!cleanQ) return 100;

  const hName = (hotel.name || '').toLowerCase();
  const hCity = (hotel.city || '').toLowerCase();
  const hState = (hotel.state || '').toLowerCase();
  const hAddress = (hotel.address || '').toLowerCase();
  const hDesc = (hotel.description || '').toLowerCase();
  const hPropType = (hotel.property_type || '').toLowerCase();
  const hAmenities = (hotel.amenities || []).map(a => (a.name || '').toLowerCase()).join(' ');

  const allHotelText = `${hName} ${hCity} ${hState} ${hAddress} ${hPropType} ${hDesc} ${hAmenities}`;

  if (allHotelText.includes(cleanQ)) {
    return 100 + (hName.includes(cleanQ) ? 50 : 0);
  }

  const tokens = extractQueryTokens(cleanQ);
  if (tokens.length === 0) return 50;

  let score = 0;
  let matchedTokens = 0;

  tokens.forEach((token) => {
    if (hName.includes(token)) {
      score += 40;
      matchedTokens += 1;
    } else if (hCity.includes(token) || hState.includes(token)) {
      score += 30;
      matchedTokens += 1;
    } else if (hPropType.includes(token) || hDesc.includes(token) || hAmenities.includes(token)) {
      score += 15;
      matchedTokens += 1;
    }
  });

  return matchedTokens > 0 ? score : 0;
};

// Module-level caching for instantaneous rendering
let cachedCities = null;
let cachedAmenities = null;
let cachedAllHotels = null;
let cachedAllHotelsTimestamp = 0;

const HotelSearch = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, showToast } = useAuth();
  const { t } = useLanguage();

  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getTomorrowStr = (baseDateStr) => {
    let d;
    if (baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)) {
      const [y, m, day] = baseDateStr.split('-').map(Number);
      d = new Date(y, m - 1, day);
    } else {
      d = new Date();
    }
    d.setDate(d.getDate() + 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Dynamic Cities & Amenities from API
  const [activeCities, setActiveCities] = useState([]);
  const [backendAmenities, setBackendAmenities] = useState([]);

  useEffect(() => {
    fetchCities();
    fetchAmenities();
  }, []);

  const fetchCities = async () => {
    if (cachedCities) {
      setActiveCities(cachedCities);
      return;
    }
    try {
      const data = await hotelService.getCities();
      const list = Array.isArray(data) ? data : (data?.results || []);
      cachedCities = list;
      setActiveCities(list);
    } catch (e) {
      setActiveCities([]);
    }
  };

  const fetchAmenities = async () => {
    if (cachedAmenities) {
      setBackendAmenities(cachedAmenities);
      return;
    }
    try {
      const data = await hotelService.getAmenities();
      const list = Array.isArray(data) ? data : (data?.results || []);
      const names = list.map((item) => (typeof item === 'string' ? item : item.name)).filter(Boolean);
      cachedAmenities = names;
      setBackendAmenities(names);
    } catch (e) {
      setBackendAmenities([]);
    }
  };

  const availableAmenities = useMemo(() => {
    if (backendAmenities && backendAmenities.length > 0) {
      const combined = [...new Set([...backendAmenities, ...defaultAmenities])];
      return combined;
    }
    return defaultAmenities;
  }, [backendAmenities]);

  const quickCities = useMemo(() => {
    const defaultList = [
      { name: 'All Destinations', value: '' },
      { name: 'Ahmedabad', value: 'Ahmedabad' },
      { name: 'Surat', value: 'Surat' },
      { name: 'Mumbai', value: 'Mumbai' },
      { name: 'Goa', value: 'Goa' },
      { name: 'Jaipur', value: 'Jaipur' },
      { name: 'Udaipur', value: 'Udaipur' }
    ];
    if (!activeCities || activeCities.length === 0) return defaultList;

    const dynamicItems = activeCities.map((city) => ({
      name: city,
      value: city
    }));
    return [{ name: 'All Destinations', value: '' }, ...dynamicItems];
  }, [activeCities]);

  // Extract temporary search state: prefers in-memory router state, falls back to legacy query params once, and cleans URL immediately
  const incomingState = location.state || {};
  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());

  const initialCity = incomingState.city || incomingState.destination || incomingState.cityName || extractedUrlParams.city || '';
  const initialSearch = incomingState.search || incomingState.query || extractedUrlParams.search || extractedUrlParams.query || '';
  const initialPropType = incomingState.propertyType || incomingState.property_type || extractedUrlParams.property_type || '';
  const defaultCategory = (initialPropType || '').toUpperCase().includes('VILLA') ? 'VILLAS' : 'HOTELS';

  const [currentCategory, setCurrentCategory] = useState(defaultCategory);

  const initialCheckIn = incomingState.checkIn || incomingState.check_in || extractedUrlParams.check_in || getTodayStr();
  const initialCheckOut = incomingState.checkOut || incomingState.check_out || extractedUrlParams.check_out || getTomorrowStr(initialCheckIn);
  const initialRooms = parseInt(incomingState.rooms || extractedUrlParams.rooms || '1', 10);
  const initialGuests = parseInt(incomingState.guests || extractedUrlParams.guests || '2', 10);

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [rooms, setRooms] = useState(initialRooms);
  const [guests, setGuests] = useState(initialGuests);

  const isNearMe = incomingState.nearMe || incomingState.near_me || extractedUrlParams.near_me === 'true';
  const rawLat = incomingState.lat ?? incomingState.userCoords?.lat ?? parseFloat(extractedUrlParams.lat);
  const rawLng = incomingState.lng ?? incomingState.userCoords?.lng ?? parseFloat(extractedUrlParams.lng);
  const paramLat = Number.isFinite(rawLat) ? rawLat : null;
  const paramLng = Number.isFinite(rawLng) ? rawLng : null;

  // Local state
  const [searchCityInput, setSearchCityInput] = useState(initialCity || initialSearch);
  const qCityParam = searchCityInput;
  const qSearchParam = '';
  const [priceMax, setPriceMax] = useState(15000);
  const [selectedStars, setSelectedStars] = useState([]);
  const [freeCancellation, setFreeCancellation] = useState(false);
  const [breakfastIncluded, setBreakfastIncluded] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [sortBy, setSortBy] = useState('recommended');

  // Hotels Data Pool (contains all hotels across all cities for instant bounds filtering)
  const [allHotelsPool, setAllHotelsPool] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalHotelsCount, setTotalHotelsCount] = useState(0);

  // Map Synchronization State
  const [mapBounds, setMapBounds] = useState(null);
  const [currentMapCity, setCurrentMapCity] = useState(initialCity || '');
  const [hasUserMovedMap, setHasUserMovedMap] = useState(false);
  const [hoveredHotelId, setHoveredHotelId] = useState(null);
  const [selectedHotelId, setSelectedHotelId] = useState(null);
  const [focusedHotelCoords, setFocusedHotelCoords] = useState(null);
  const [mobileViewMode, setMobileViewMode] = useState('list'); // 'list' | 'map' on mobile

  // State for Filter Drawer Modal
  const [showFilterModal, setShowFilterModal] = useState(false);

  // Wishlist State & Handlers
  const [userWishlist, setUserWishlist] = useState([]);

  useEffect(() => {
    if (user?.id) {
      fetchWishlist();
    } else {
      setUserWishlist([]);
    }
  }, [user?.id]);

  const fetchWishlist = async () => {
    try {
      const data = await wishlistService.getWishlist();
      const rawList = data?.results || (Array.isArray(data) ? data : []);
      const ids = rawList.map((item) => (typeof item === 'object' && item !== null ? item.hotel : item)).filter(Boolean);
      setUserWishlist(ids);
    } catch (e) {
      console.warn('Failed to load wishlist:', e);
    }
  };

  const handleToggleWishlist = async (e, hotel) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast('Please sign in as a Customer to save hotels to your wishlist.', 'info');
      navigate('/login');
      return;
    }
    try {
      const data = await wishlistService.toggleWishlist(hotel.id);
      if (data.is_favorited) {
        setUserWishlist((prev) => [...prev, hotel.id]);
        showToast(`Saved "${hotel.name}" to your wishlist! ❤️`);
      } else {
        setUserWishlist((prev) => prev.filter((id) => id !== hotel.id));
        showToast(`Removed "${hotel.name}" from your wishlist.`);
      }
    } catch (err) {
      showToast('Failed to update wishlist.', 'error');
    }
  };

  const isFirstLocationSyncRef = useRef(true);

  // Sync search input when router state changes (skip initial mount)
  useEffect(() => {
    if (isFirstLocationSyncRef.current) {
      isFirstLocationSyncRef.current = false;
      return;
    }
    if (incomingState.city || incomingState.destination) {
      const newCity = incomingState.city || incomingState.destination;
      setSearchCityInput(newCity);
      setCurrentMapCity(newCity);
      setHasUserMovedMap(false);
    }
  }, [location.state]);

  // Fetch hotels whenever category, selected city, or page changes
  useEffect(() => {
    fetchHotels(currentPage);
  }, [currentCategory, currentMapCity, searchCityInput, currentPage]);

  const fetchHotels = async (page = currentPage) => {
    setLoading(true);
    try {
      const params = {
        page: page || 1,
        page_size: 10,
      };
      if (currentCategory === 'VILLAS') {
        params.property_type = 'VILLA,HOMESTAY';
      } else {
        params.property_type = 'HOTEL,RESORT';
      }

      // Pass selected city directly to backend API query parameters (skip strict city filter when Near Me is active so nearby hotels always load and sort by distance)
      const rawCity = (qCityParam || qSearchParam || '').trim();
      const activeCity = rawCity.split(',')[0].trim();
      if (!isNearMe && activeCity && activeCity.toLowerCase() !== 'all destinations' && activeCity.toLowerCase() !== 'all cities') {
        params.city = activeCity;
        params.search = activeCity;
      }

      const resData = await hotelService.getHotels(params);
      const rawList = resData?.results || (Array.isArray(resData) ? resData : []);
      const activeData = filterActiveHotels(rawList);
      setAllHotelsPool(activeData);
      setTotalHotelsCount(resData?.count ?? activeData.length);
    } catch (err) {
      console.error('Failed to load hotels:', err);
      showToast('Failed to load hotels. Please check network connection.', 'error');
      setAllHotelsPool([]);
    } finally {
      setLoading(false);
    }
  };

  // Callback when Leaflet Map bounds change (dragged, panned, zoomed)
  const handleMapBoundsChange = useCallback((boundsData) => {
    if (!boundsData || !boundsData.center || !isValidLatLng(boundsData.center)) return;
    if (boundsData.isProgrammatic) return;
    setMapBounds(boundsData);
    setHasUserMovedMap(true);

    if (!allHotelsPool.length) return;

    // Detect hotels strictly within new visible map boundaries
    const inViewHotels = allHotelsPool.filter((hotel) => {
      const coords = getHotelCoordinates(hotel);
      if (!coords) return false;
      const lat = Array.isArray(coords) ? coords[0] : coords.lat;
      const lng = Array.isArray(coords) ? coords[1] : coords.lng;
      if (lat == null || lng == null) return false;
      return (
        lat >= boundsData.south &&
        lat <= boundsData.north &&
        lng >= boundsData.west &&
        lng <= boundsData.east
      );
    });

    // Detect the primary city from visible hotels
    const cityCountMap = {};
    inViewHotels.forEach((h) => {
      if (h.city) {
        cityCountMap[h.city] = (cityCountMap[h.city] || 0) + 1;
      }
    });

    let bestCity = '';
    let maxCount = 0;
    Object.entries(cityCountMap).forEach(([cityName, count]) => {
      if (count > maxCount) {
        maxCount = count;
        bestCity = cityName;
      }
    });

    // If no hotels visible, find mathematically closest recognized city to map center
    if (!bestCity && boundsData.center) {
      const closest = findClosestCity(boundsData.center[0], boundsData.center[1], activeCities);
      bestCity = closest?.cityName || '';
    }

    if (bestCity) {
      setCurrentMapCity(bestCity);
    }
  }, [allHotelsPool, activeCities]);

  // Handle City Search Form Submit
  const handleCitySearchSubmit = (e) => {
    if (e) e.preventDefault();
    const clean = searchCityInput.trim();
    setCurrentMapCity(clean);
    setHasUserMovedMap(false);
  };

  const handleQuickCitySelect = (cityName) => {
    setSearchCityInput(cityName);
    setCurrentMapCity(cityName);
    setHasUserMovedMap(false);
  };

  const handleCardClick = (hotel) => {
    const coords = getHotelCoordinates(hotel);
    if (isValidLatLng(coords)) {
      setFocusedHotelCoords(coords);
    }
    setSelectedHotelId(hotel.id);
  };

  const handleMarkerSelect = (hotel) => {
    if (!hotel) {
      setSelectedHotelId(null);
      return;
    }
    setSelectedHotelId(hotel.id);
    const el = document.getElementById(`hotel-card-${hotel.id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // Filter Hotels based on Map Bounds, Filters, and Search Query
  const displayedHotels = useMemo(() => {
    if (!allHotelsPool || allHotelsPool.length === 0) return [];

    let list = allHotelsPool;

    // 1. Geographical Map Bounds Filtering (or initial city filter before first map drag)
    if (hasUserMovedMap && mapBounds) {
      list = list.filter((hotel) => {
        const coords = getHotelCoordinates(hotel);
        if (!coords) return false;
        const lat = Array.isArray(coords) ? coords[0] : coords.lat;
        const lng = Array.isArray(coords) ? coords[1] : coords.lng;
        if (lat == null || lng == null) return false;
        return (
          lat >= mapBounds.south &&
          lat <= mapBounds.north &&
          lng >= mapBounds.west &&
          lng <= mapBounds.east
        );
      });
    } else if (!(isNearMe && paramLat != null && paramLng != null)) {
      // Initial Search / City Filter (when Near Me with GPS is active, keep all hotels and sort by distance)
      const activeFilter = (qCityParam || searchCityInput || '').trim();
      if (activeFilter && activeFilter.toLowerCase() !== 'all destinations' && activeFilter.toLowerCase() !== 'all cities') {
        const clean = activeFilter.toLowerCase().split(',')[0].trim();
        list = list.filter((hotel) => {
          const name = (hotel.name || '').toLowerCase();
          const city = (hotel.city || '').toLowerCase();
          const state = (hotel.state || '').toLowerCase();
          const address = (hotel.address || '').toLowerCase();
          return name.includes(clean) || city.includes(clean) || clean.includes(city) || state.includes(clean) || address.includes(clean);
        });
      }
    }

    // 2. Add distance calculations if coordinates available
    if (paramLat != null && paramLng != null) {
      list = list.map((hotel) => {
        const coords = getHotelCoordinates(hotel);
        const lat = Array.isArray(coords) ? coords[0] : coords?.lat;
        const lng = Array.isArray(coords) ? coords[1] : coords?.lng;
        const dist = (lat != null && lng != null) ? calculateDistanceKm(paramLat, paramLng, lat, lng) : null;
        return { ...hotel, distanceKm: dist };
      });
    }

    // 3. Price Filter
    if (priceMax < 15000) {
      list = list.filter((h) => (h.starting_price || 0) <= priceMax);
    }

    // 4. Star Rating Filter
    if (selectedStars.length > 0) {
      list = list.filter((h) => selectedStars.includes(Number(h.star_rating)));
    }

    // 5. Booking Options Filtering
    if (freeCancellation) {
      list = list.filter((h) => h.rooms?.some((r) => r.free_cancellation) || h.free_cancellation);
    }
    if (breakfastIncluded) {
      list = list.filter((h) => h.rooms?.some((r) => r.breakfast_included) || h.breakfast_included);
    }

    // 6. Amenities Filter
    if (selectedAmenities.length > 0) {
      list = list.filter((h) => {
        const hotelAmenities = (h.amenities || []).map((a) => (typeof a === 'string' ? a : a.name || '').toLowerCase());
        return selectedAmenities.every((reqAm) => hotelAmenities.some((ha) => ha.includes(reqAm.toLowerCase())));
      });
    }

    // 7. Sorting
    list.sort((a, b) => {
      if (isNearMe && (a.distanceKm != null || b.distanceKm != null)) {
        if (a.distanceKm != null && b.distanceKm != null) {
          if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
        } else if (a.distanceKm != null) return -1;
        else if (b.distanceKm != null) return 1;
      }

      if (sortBy === 'price_low') return (a.starting_price || 0) - (b.starting_price || 0);
      if (sortBy === 'price_high') return (b.starting_price || 0) - (a.starting_price || 0);

      const ratingA = a.guest_rating !== null && a.guest_rating !== undefined ? parseFloat(a.guest_rating) : (a.star_rating || 0);
      const ratingB = b.guest_rating !== null && b.guest_rating !== undefined ? parseFloat(b.guest_rating) : (b.star_rating || 0);
      if (ratingB !== ratingA) return ratingB - ratingA;

      const countA = a.reviews_count || 0;
      const countB = b.reviews_count || 0;
      if (countB !== countA) return countB - countA;

      return (b.star_rating || 0) - (a.star_rating || 0);
    });

    return list;
  }, [allHotelsPool, hasUserMovedMap, mapBounds, qCityParam, searchCityInput, priceMax, selectedStars, freeCancellation, breakfastIncluded, selectedAmenities, sortBy, isNearMe, paramLat, paramLng]);

  const activeFiltersCount =
    (selectedStars.length > 0 ? 1 : 0) +
    (priceMax < 15000 ? 1 : 0) +
    (freeCancellation ? 1 : 0) +
    (breakfastIncluded ? 1 : 0) +
    selectedAmenities.length;

  const displayCityName = currentMapCity || qCityParam || searchCityInput || 'All Cities';

  const handleStarToggle = (star) => {
    if (selectedStars.includes(star)) {
      setSelectedStars(selectedStars.filter((s) => s !== star));
    } else {
      setSelectedStars([...selectedStars, star]);
    }
  };

  const handleAmenityToggle = (amenity) => {
    if (selectedAmenities.includes(amenity)) {
      setSelectedAmenities(selectedAmenities.filter((a) => a !== amenity));
    } else {
      setSelectedAmenities([...selectedAmenities, amenity]);
    }
  };

  const handleResetFilters = () => {
    setPriceMax(15000);
    setSelectedStars([]);
    setFreeCancellation(false);
    setBreakfastIncluded(false);
    setSelectedAmenities([]);
    setSearchCityInput('');
    setCurrentMapCity('');
    setHasUserMovedMap(false);
  };

  return (
    <div className="bg-[#f8fafc] text-slate-900 flex flex-col lg:h-[calc(100vh-80px)] overflow-hidden">

      {/* TOP COMPACT FILTER & CATEGORY HEADER */}
      <div className="shrink-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-3">

          {/* LEFT 60% SECTION: "Hotels" & "Villas" centered right in the middle of the hotel section! */}
          <div className="w-full lg:w-[60%] xl:w-[62%] flex items-center justify-center">
            <CategoryTabs
              selectedCategory={currentCategory}
              onSelectCategory={(cat) => {
                setCurrentCategory(cat);
              }}
              className="mb-0 border-b-0 py-0"
            />
          </div>

          {/* RIGHT 40% SECTION: Filter Buttons & Sort aligned over the map section */}
          <div className="w-full lg:w-[40%] xl:w-[38%] flex items-center justify-center lg:justify-end gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
            {/* Filter Drawer Button */}
            <button
              type="button"
              onClick={() => setShowFilterModal(true)}
              className="py-1.5 px-3 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 transition-all font-extrabold text-xs flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#8B63B5]" />
              <span>{t('filters')}</span>
              {activeFiltersCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#8B63B5] text-white text-[9.5px] font-black flex items-center justify-center">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1 text-xs font-extrabold shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-full font-extrabold text-xs text-slate-900 focus:border-[#8B63B5] outline-none cursor-pointer"
              >
                <option value="recommended">{t('sort_recommended')}</option>
                <option value="price_low">{t('sort_price_low_high')}</option>
                <option value="price_high">{t('sort_price_high_low')}</option>
                <option value="rating">{t('sort_rating_high_low')}</option>
              </select>
            </div>
          </div>

        </div>
      </div>

      {/* MAIN 60:40 SPLIT LAYOUT - Independent Left Scroll, 100% Fixed Right Map */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">

        {/* LEFT 60% COLUMN: HOTEL LISTING SECTION (Independently Scrollable) */}
        <div className={`w-full ${mobileViewMode === 'map' ? 'hidden lg:flex' : 'flex'} flex-col lg:w-[60%] xl:w-[62%] h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4`}>
          
          {/* Search Summary Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 shrink-0">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>
                  {displayedHotels.length} {displayedHotels.length === 1 ? 'stay' : 'stays'} in {t(displayCityName)}
                </span>
                {hasUserMovedMap && (
                  <span className="text-[10px] font-black uppercase text-[#8B63B5] bg-[#F4EFFA] border border-[#E4D7F5] px-2 py-0.5 rounded-full">
                    Map Area
                  </span>
                )}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 font-semibold mt-0.5">
                Available for {checkIn} → {checkOut} • {guests} {guests === 1 ? 'Guest' : 'Guests'}, {rooms} {rooms === 1 ? 'Room' : 'Rooms'}
              </p>
            </div>

            {/* Price Note pill */}
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full border border-slate-200 shrink-0">
              <Tag className="w-3.5 h-3.5 text-[#8B63B5]" />
              <span>Prices include all fees</span>
            </div>
          </div>

          {/* Hotel Cards Grid - Compact & Responsive */}
          {loading ? (
            <div className="text-center py-16 card-white border border-slate-200 rounded-2xl">
              <GoOnStayLoader variant="inline" size="md" />
            </div>
          ) : displayedHotels.length === 0 ? (
            <div className="card-white p-8 text-center space-y-3.5 border border-slate-200 rounded-2xl">
              <Compass className="w-10 h-10 text-[#8B63B5] mx-auto opacity-40 animate-spin" />
              <h3 className="text-base font-black text-slate-900">
                {qCityParam ? 'No hotels available in this destination yet.' : 'No Stays Found in this Area'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed font-medium">
                {qCityParam
                  ? `We couldn't find any available properties matching your filters in ${qCityParam}. Explore verified stays in other popular trip destinations:`
                  : "We couldn't find any available properties matching your filters in this map section. Try zooming out, dragging the map, or jump directly to one of these popular cities:"}
              </p>
              <div className="pt-1 flex flex-wrap justify-center gap-2">
                {['Ahmedabad', 'Surat', 'Mumbai', 'Goa', 'Jaipur', 'Udaipur'].map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => handleQuickCitySelect(city)}
                    className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#F4EFFA] text-sky-800 hover:bg-[#F4EFFA] border border-[#E4D7F5] transition-all cursor-pointer"
                  >
                    {city}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-rose px-3.5 py-1 text-xs font-bold rounded-full cursor-pointer ml-1"
                >
                  Reset All Filters
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              {displayedHotels.map((hotel) => {
                const isHovered = hoveredHotelId === hotel.id;
                const isSelected = selectedHotelId === hotel.id;
                const price = hotel.starting_price || 2499;
                const originalPrice = Math.round(price * 1.25);
                const isGuestFavourite = Number(hotel.guest_rating) >= 4.7;

                return (
                  <div
                    key={hotel.id}
                    id={`hotel-card-${hotel.id}`}
                    onMouseEnter={() => setHoveredHotelId(hotel.id)}
                    onMouseLeave={() => setHoveredHotelId(null)}
                    onClick={() => handleCardClick(hotel)}
                    className={`group bg-white rounded-2xl overflow-hidden border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#8B63B5] ring-2 ring-sky-500/30 shadow-lg'
                        : isHovered
                        ? 'border-slate-300 shadow-md -translate-y-0.5'
                        : 'border-slate-200 hover:border-slate-300 hover:shadow-xs'
                    }`}
                  >
                    {/* Compact Image Thumbnail */}
                    <div className="relative h-44 sm:h-48 w-full bg-slate-100 overflow-hidden">
                      <img
                        src={hotel.primary_image || hotel.cover_image || (hotel.images && hotel.images[0]?.display_url) || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80'}
                        alt={hotel.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />

                      {/* Top Left Badge: Guest Favourite or Star Rating */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        {isGuestFavourite ? (
                          <span className="bg-white/95 backdrop-blur-xs text-slate-900 font-extrabold text-[10px] px-2 py-0.5 rounded-full shadow-sm border border-slate-200/80">
                            Guest favourite
                          </span>
                        ) : hotel.star_rating ? (
                          <span className="bg-slate-900/80 backdrop-blur-xs text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1 border border-white/20">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                            <span>{hotel.star_rating}★ Hotel</span>
                          </span>
                        ) : null}
                      </div>

                      {/* Top Right Wishlist Button */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleWishlist(e, hotel)}
                        className={`absolute top-2.5 right-2.5 p-1.5 rounded-full backdrop-blur-md shadow-sm transition-all z-10 cursor-pointer ${
                          userWishlist.includes(hotel.id)
                            ? 'bg-[#8B63B5] text-white hover:bg-[#764EA0] scale-105'
                            : 'bg-slate-900/50 text-white hover:bg-[#8B63B5]'
                        }`}
                        title={userWishlist.includes(hotel.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
                      >
                        <Heart className={`w-3.5 h-3.5 ${userWishlist.includes(hotel.id) ? 'fill-current' : ''}`} />
                      </button>

                      {/* Bottom Left City Tag */}
                      <div className="absolute bottom-2 left-2 bg-slate-900/75 backdrop-blur-xs text-white text-[9.5px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-[#A47FD0]" />
                        <span>{t(hotel.city || 'Prime Location')}</span>
                      </div>

                      {/* Bottom Right Distance Tag */}
                      {hotel.distanceKm != null && (
                        <div className="absolute bottom-2 right-2 bg-[#8B63B5]/90 backdrop-blur-xs text-white text-[9.5px] font-black px-1.5 py-0.5 rounded flex items-center gap-1">
                          <Navigation className="w-2.5 h-2.5 fill-current" />
                          <span>{hotel.distanceKm} km</span>
                        </div>
                      )}
                    </div>

                    {/* Compact Card Content Details */}
                    <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                      <div>
                        {/* Title & Star Rating Line */}
                        <div className="flex items-start justify-between gap-1">
                          <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 group-hover:text-[#8B63B5] transition-colors line-clamp-1">
                            {t(hotel.name)}
                          </h3>
                          <div className="flex items-center gap-0.5 shrink-0 text-xs font-black text-slate-800">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                            <span>{hotel.guest_rating ? Number(hotel.guest_rating).toFixed(1) : (hotel.star_rating || 4.5)}</span>
                            {hotel.reviews_count > 0 && (
                              <span className="text-slate-400 text-[10px] font-medium">({hotel.reviews_count})</span>
                            )}
                          </div>
                        </div>

                        {/* Locality & Amenities info */}
                        <p className="text-[11px] text-slate-500 font-medium line-clamp-1 mt-0.5">
                          {hotel.address ? t(hotel.address) : (hotel.city ? `${t(hotel.city)}, India` : 'Verified Stay')}
                        </p>
                        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                          {hotel.amenities && hotel.amenities.length > 0
                            ? hotel.amenities.slice(0, 3).map(a => typeof a === 'string' ? a : a.name).join(' • ')
                            : 'High-speed Wi-Fi • AC • Room Service'}
                        </p>
                      </div>

                      {/* Price & Book Button */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-1">
                            {originalPrice > price && (
                              <span className="text-[10.5px] text-slate-400 line-through font-semibold">
                                ₹{originalPrice.toLocaleString('en-IN')}
                              </span>
                            )}
                            <span className="text-sm sm:text-base font-black text-slate-900">
                              ₹{price.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] text-slate-500 font-medium">/ night</span>
                          </div>
                        </div>

                        <Link
                          to={`/hotels/${hotel.id}`}
                          state={{ checkIn, checkOut, rooms, guests }}
                          onClick={(e) => e.stopPropagation()}
                          className="bg-[#8B63B5] hover:bg-[#764EA0] text-white text-[10.5px] font-black py-1.5 px-3 rounded-xl transition-all shadow-2xs hover:shadow-sm cursor-pointer shrink-0"
                        >
                          {t('view_details')}
                        </Link>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {totalHotelsCount > 10 && (
            <div className="pt-2 pb-6">
              <Pagination
                currentPage={currentPage}
                totalPages={Math.ceil(totalHotelsCount / 10)}
                totalItems={totalHotelsCount}
                itemsPerPage={10}
                onPageChange={(p) => {
                  setCurrentPage(p);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}

        </div>

        {/* RIGHT 40% COLUMN: 100% FIXED INTERACTIVE MAP (Completely Stationary, Zero Reflexion) */}
        <div className={`w-full ${mobileViewMode === 'list' ? 'hidden lg:block' : 'block'} lg:w-[40%] xl:w-[38%] h-full p-3 sm:p-4 pl-0 shrink-0 overflow-hidden`}>
          <div className="w-full h-full rounded-2xl overflow-hidden shadow-md border border-slate-200/90 relative bg-slate-100">
            <HotelMapView
              allHotels={allHotelsPool}
              hotels={displayedHotels}
              checkIn={checkIn}
              checkOut={checkOut}
              rooms={rooms}
              guests={guests}
              userWishlist={userWishlist}
              onToggleWishlist={handleToggleWishlist}
              activeCity={displayCityName}
              hoveredHotelId={hoveredHotelId}
              selectedHotelId={selectedHotelId}
              onSelectHotel={handleMarkerSelect}
              onBoundsChange={handleMapBoundsChange}
              focusedHotelCoords={focusedHotelCoords}
              className="w-full h-full"
            />
          </div>
        </div>

      </div>

      {/* MOBILE FLOATING TOGGLE BUTTON: [ 🗺️ Show Map ] / [ 📋 Show List ] */}
      <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
        <button
          type="button"
          onClick={() => setMobileViewMode(mobileViewMode === 'list' ? 'map' : 'list')}
          className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2 active:scale-95 transition-all border border-slate-700 cursor-pointer"
        >
          {mobileViewMode === 'list' ? (
            <>
              <MapIcon className="w-4 h-4 text-sky-400" />
              <span>Show Map</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-4 h-4 text-sky-400" />
              <span>Show List</span>
            </>
          )}
        </button>
      </div>

      {/* FILTER DRAWER MODAL */}
      {showFilterModal && (
        <div className="fixed inset-0 z-[999] bg-slate-950/60 backdrop-blur-xs flex justify-end animate-fade-in">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between border-l border-slate-200 animate-slide-left">

            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#8B63B5]" />
                <h3 className="text-base font-black text-slate-900">{t('filters')}</h3>
                {activeFiltersCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-[#8B63B5] text-white text-[10px] font-black flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowFilterModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto flex-grow space-y-6">

              {/* 1. Destination Search Box */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#8B63B5]" /> {t('location')}
                </label>
                <form onSubmit={(e) => { e.preventDefault(); handleCitySearchSubmit(e); }} className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={searchCityInput}
                      onChange={(e) => setSearchCityInput(e.target.value)}
                      placeholder={t('search_destinations')}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white pr-9"
                    />
                    <div className="absolute right-1 top-1/2 -translate-y-1/2">
                      <VoiceSearchButton
                        onTranscript={(spoken) => setSearchCityInput(spoken)}
                        onSearch={(spoken) => {
                          setSearchCityInput(spoken);
                          handleQuickCitySelect(spoken);
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="bg-[#8B63B5] hover:bg-[#764EA0] text-white px-4 py-2.5 text-xs font-bold rounded-xl shrink-0 cursor-pointer"
                  >
                    <Search className="w-4 h-4 stroke-[3]" />
                  </button>
                </form>
              </div>

              {/* Quick Destination Pills */}
              <div className="space-y-2">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                  {t('popular_destinations')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickCities.map((cityObj) => {
                    const isSelected = displayCityName.toLowerCase() === cityObj.value.toLowerCase();
                    return (
                      <button
                        key={cityObj.name}
                        type="button"
                        onClick={() => {
                          handleQuickCitySelect(cityObj.value);
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#8B63B5] text-white shadow-sm font-black'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t(cityObj.name)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Price Range Filter */}
              <div className="space-y-2 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-slate-800 uppercase tracking-wider text-xs">{t('price_range')}</span>
                  <span className="text-slate-900 font-extrabold text-sm">₹{priceMax.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min="1000"
                  max="15000"
                  step="500"
                  value={priceMax}
                  onChange={(e) => setPriceMax(parseInt(e.target.value, 10))}
                  className="w-full accent-[#8B63B5] cursor-pointer"
                />
                <div className="flex justify-between text-xs font-bold text-slate-400">
                  <span>₹1,000</span>
                  <span>₹15,000+</span>
                </div>
              </div>

              {/* 3. Star Rating Filter */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800">
                  {t('star_rating')}
                </label>
                <div className="space-y-2.5">
                  {[5, 4, 3].map((star) => (
                    <label key={star} className="flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer hover:text-slate-900">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedStars.includes(star)}
                          onChange={() => handleStarToggle(star)}
                          className="w-4 h-4 text-[#8B63B5] rounded border-slate-300 focus:ring-[#8B63B5] accent-[#8B63B5] cursor-pointer"
                        />
                        <span>{star} Star Luxury</span>
                      </div>
                      <div className="flex text-amber-400">
                        {Array.from({ length: star }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                        ))}
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* 4. Booking Perks & Options */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800">
                  {t('services')}
                </label>
                <div className="space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={freeCancellation}
                      onChange={(e) => setFreeCancellation(e.target.checked)}
                      className="w-4 h-4 text-[#8B63B5] rounded border-slate-300 focus:ring-[#8B63B5] accent-[#8B63B5] cursor-pointer"
                    />
                    <span className="flex items-center gap-1.5 text-slate-800 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {t('free_cancellation')}
                    </span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={breakfastIncluded}
                      onChange={(e) => setBreakfastIncluded(e.target.checked)}
                      className="w-4 h-4 text-[#8B63B5] rounded border-slate-300 focus:ring-[#8B63B5] accent-[#8B63B5] cursor-pointer"
                    />
                    <span className="flex items-center gap-1.5 text-slate-800 font-bold">
                      <Utensils className="w-4 h-4 text-amber-600" /> {t('breakfast_included')}
                    </span>
                  </label>
                </div>
              </div>

              {/* 5. Amenities Filter */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800">
                  {t('amenities')}
                </label>
                <div className="space-y-2.5">
                  {availableAmenities.map((amenity) => (
                    <label key={amenity} className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer hover:text-slate-900">
                      <input
                        type="checkbox"
                        checked={selectedAmenities.includes(amenity)}
                        onChange={() => handleAmenityToggle(amenity)}
                        className="w-4 h-4 text-[#8B63B5] rounded border-slate-300 focus:ring-[#8B63B5] accent-[#8B63B5] cursor-pointer"
                      />
                      <span className="truncate">{t(amenity)}</span>
                    </label>
                  ))}
                </div>
              </div>

            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-secondary px-4 py-2.5 text-xs font-black cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {t('clear_all')}
              </button>
              <button
                type="button"
                onClick={() => setShowFilterModal(false)}
                className="bg-[#8B63B5] hover:bg-[#764EA0] text-white py-3 px-6 text-xs uppercase font-black rounded-xl shadow-md flex-grow text-center cursor-pointer transition-all"
              >
                {t('apply_filters')}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default HotelSearch;
