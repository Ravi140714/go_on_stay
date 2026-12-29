import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Compass, MapPin, Building2, Star, ArrowRight, ArrowLeft, Search, Sparkles,
  ChevronRight, ShieldCheck, RefreshCw, AlertCircle, Hotel, Tag,
  Calendar, Users, Map as MapIcon, Layers, RotateCcw, X, CheckCircle2
} from 'lucide-react';
import { hotelService } from '../services';
import { useLanguage } from '../context/LanguageContext';
import { filterActiveHotels, isHotelActive } from '../utils/hotelFilter';
import TripMapView, { TRIP_CITY_COORDINATES } from '../components/TripMapView';
import GoOnStayLoader from '../components/GoOnStayLoader';

const DEFAULT_CITY_IMAGES = {
  jaipur: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=800&q=80',
  udaipur: 'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=800&q=80',
  mumbai: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=800&q=80',
  goa: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80',
  'south goa': 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80',
  ahmedabad: 'https://images.unsplash.com/photo-1609137144813-7d9921338f24?auto=format&fit=crop&w=800&q=80',
  delhi: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=800&q=80',
  manali: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
  bengaluru: 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=80',
  bangalore: 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=800&q=80',
  surat: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
  pune: 'https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=800&q=80',
  'pune city': 'https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=800&q=80',
  chennai: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=80',
  kolkata: 'https://images.unsplash.com/photo-1558431382-27e303142255?auto=format&fit=crop&w=800&q=80',
  amritsar: 'https://images.unsplash.com/photo-1588096344356-9b43d3b73373?auto=format&fit=crop&w=800&q=80',
  kochi: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=800&q=80',
  kathmandu: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
  varanasi: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=800&q=80'
};

const CITY_TAGLINES = {
  ahmedabad: 'Heritage architecture, serene Sabarmati riverfront & vibrant culture',
  mumbai: 'The vibrant city of dreams, coastal promenades & luxury retreats',
  goa: 'Sun-kissed tropical beaches, coastal villas & lively nightlife',
  'south goa': 'Tranquil pristine beaches, heritage Portuguese villas & calm resorts',
  jaipur: 'The royal Pink City of majestic forts, palaces & rich heritage',
  udaipur: 'City of romantic lakes, royal havelis & breathtaking palaces',
  delhi: 'Historical capital of monuments, culinary marvels & central hub',
  surat: 'Diamond city of culinary delights, textiles & riverside stays',
  pune: 'Cultural & IT hub surrounded by lush Western Ghat hill retreats',
  'pune city': 'Cultural & IT hub surrounded by lush Western Ghat hill retreats',
  bengaluru: 'Silicon garden city with pleasant weather & vibrant modern cafes',
  bangalore: 'Silicon garden city with pleasant weather & vibrant modern cafes',
  amritsar: 'Spiritual heart of Punjab, Golden Temple & iconic Punjabi food',
  kochi: 'Historic spice port, serene backwaters & colonial heritage villas',
  kathmandu: 'Himalayan valley surrounded by ancient temples & breathtaking peaks',
  manali: 'Himalayan mountain escapes, snow peaks & scenic pine valleys'
};

const Trips = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [hotels, setHotels] = useState([]);
  const [citiesList, setCitiesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedCity, setSelectedCity] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileViewMode, setMobileViewMode] = useState('list'); // 'list' (60%) | 'map' (40%)

  useEffect(() => {
    fetchTripsData();
  }, []);

  const fetchTripsData = async () => {
    setLoading(true);
    setError(false);
    try {
      const [hotelsRes, citiesRes] = await Promise.all([
        hotelService.getHotels({ page_size: 200 }).catch(() => ({ results: [] })),
        hotelService.getCities().catch(() => [])
      ]);

      const rawHotels = hotelsRes?.results || (Array.isArray(hotelsRes) ? hotelsRes : []);
      // Filter strictly only active, approved, and listed properties
      const activeHotels = filterActiveHotels(rawHotels);

      setHotels(activeHotels);

      const rawCities = Array.isArray(citiesRes) ? citiesRes : (citiesRes?.results || []);
      const hotelCities = activeHotels.map(h => h.city).filter(Boolean);
      const uniqueCities = [...new Set([...rawCities, ...hotelCities])];
      setCitiesList(uniqueCities);
    } catch (e) {
      console.error('Failed to load trips data:', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  // Group verified hotels by city to compute real counts and minimum starting prices
  // Strictly include ONLY cities that have active, listed hotels in the database
  const cityDestinations = useMemo(() => {
    const validHotels = filterActiveHotels(hotels);
    const cityMap = new Map();

    validHotels.forEach(hotel => {
      const rawCity = hotel.city?.trim();
      if (!rawCity) return;
      const lower = rawCity.toLowerCase();
      // Normalize city name
      let normalizedName = rawCity;
      if (lower === 'pune city') normalizedName = 'Pune';
      if (lower === 'bangalore') normalizedName = 'Bengaluru';
      
      const normLower = normalizedName.toLowerCase();
      if (!cityMap.has(normLower)) {
        cityMap.set(normLower, {
          name: normalizedName,
          hotels: []
        });
      }
      cityMap.get(normLower).hotels.push(hotel);
    });

    const list = Array.from(cityMap.values()).map(({ name, hotels: cityHotels }) => {
      const lower = name.toLowerCase();
      const firstImgHotel = cityHotels.find(h => h.primary_image || h.cover_image || h.images?.[0]?.image_url);
      const hotelImg = firstImgHotel?.primary_image || firstImgHotel?.cover_image || firstImgHotel?.images?.[0]?.image_url;
      const image = hotelImg || DEFAULT_CITY_IMAGES[lower] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80';

      const minPrice = cityHotels.reduce((min, h) => {
        const p = parseFloat(h.starting_price || h.price_per_night || 0);
        if (p > 0 && (min === 0 || p < min)) return p;
        return min;
      }, 0);

      const tagline = CITY_TAGLINES[lower] || `Discover verified stays and retreats in ${name}`;
      const coords = TRIP_CITY_COORDINATES[lower] || [21.5, 78.9];

      return {
        name,
        count: cityHotels.length,
        hotels: cityHotels,
        minPrice,
        image,
        tagline,
        lat: coords[0],
        lng: coords[1]
      };
    });

    // Strictly show only cities that actually have listed hotels in the database
    return list.filter(dest => dest.count > 0);
  }, [hotels]);

  // Hotels to display in the 60% Left Section (Only when a city is selected)
  const displayedHotels = useMemo(() => {
    if (!selectedCity) return [];

    const lower = selectedCity.toLowerCase();
    let list = hotels.filter(h => {
      const hCity = (h.city || '').toLowerCase().trim();
      if (hCity === lower) return true;
      if (lower === 'south goa' && (hCity === 'goa' || hCity.includes('goa'))) return true;
      if (lower === 'pune city' && (hCity === 'pune' || hCity.includes('pune'))) return true;
      return false;
    });

    // Ensure strictly listed and active hotels only
    list = filterActiveHotels(list);

    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter(h => {
      const name = (h.name || '').toLowerCase();
      const city = (h.city || '').toLowerCase();
      const address = (h.address || '').toLowerCase();
      return name.includes(q) || city.includes(q) || address.includes(q);
    });
  }, [hotels, selectedCity, searchQuery]);

  // Selected city object
  const activeDestination = useMemo(() => {
    if (!selectedCity) return null;
    return cityDestinations.find(d => d.name.toLowerCase() === selectedCity.toLowerCase()) || {
      name: selectedCity,
      count: displayedHotels.length,
      hotels: displayedHotels,
      minPrice: displayedHotels.reduce((min, h) => {
        const p = parseFloat(h.starting_price || h.price_per_night || 0);
        if (p > 0 && (min === 0 || p < min)) return p;
        return min;
      }, 0),
      image: DEFAULT_CITY_IMAGES[selectedCity.toLowerCase()] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80',
      tagline: CITY_TAGLINES[selectedCity.toLowerCase()] || `Verified properties and retreats in ${selectedCity}`
    };
  }, [cityDestinations, selectedCity, displayedHotels]);

  // Handle city selection (from map or list)
  const handleCitySelect = (cityName) => {
    setSelectedCity(cityName);
    // On mobile, automatically show the list when a city is chosen from the map
    if (mobileViewMode === 'map') {
      setMobileViewMode('list');
    }
  };

  return (
    <div className="bg-[#f8fafc] text-slate-900 flex flex-col lg:h-[calc(100vh-80px)] overflow-hidden">

      {/* MAIN 60% / 40% SPLIT CONTENT CONTAINER */}
      <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden relative">

        {/* =========================================================================
            LEFT 60% SECTION: DESTINATION DETAILS & CITY HOTEL LISTING
            ========================================================================= */}
        <div
          className={`w-full ${
            mobileViewMode === 'map' ? 'hidden lg:flex' : 'flex'
          } flex-col lg:w-[60%] xl:w-[60%] h-full overflow-hidden border-r border-slate-200/80 bg-white`}
        >
          {/* Top Sticky Filter & City Selection Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200/90 bg-white/95 backdrop-blur-md space-y-3 shrink-0 z-10 shadow-xs">
            
            {/* Top Bar: Title & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#F4EFFA] text-[#8B63B5] flex items-center justify-center font-bold shadow-xs">
                  <Compass className="w-4 h-4 text-[#8B63B5]" />
                </div>
                <div>
                  <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-none flex items-center gap-2">
                    <span>{selectedCity ? selectedCity : t('trips', 'Trips')}</span>
                    {selectedCity && (
                      <span className="text-[11px] font-bold text-slate-400">
                        ({displayedHotels.length} {displayedHotels.length === 1 ? 'stay' : 'stays'})
                      </span>
                    )}
                  </h1>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                    {selectedCity
                      ? `Viewing verified stays in ${selectedCity}`
                      : 'Click any city on the map to inspect its verified hotels'}
                  </p>
                </div>
              </div>

              {/* Instant Search Bar */}
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter hotel or city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-7 py-2 bg-slate-50 hover:bg-slate-100/80 focus:bg-white text-xs font-bold rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#8B63B5]/30 transition-all text-slate-800 placeholder-slate-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Quick Horizontal Destination City Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {cityDestinations.map((dest) => {
                const isSelected = selectedCity && selectedCity.toLowerCase() === dest.name.toLowerCase();
                return (
                  <button
                    key={dest.name}
                    type="button"
                    onClick={() => handleCitySelect(isSelected ? null : dest.name)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#8B63B5] text-white shadow-sm ring-2 ring-[#8B63B5]/20'
                        : 'bg-slate-50 text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] hover:border-[#E4D7F5] border border-slate-200'
                    }`}
                  >
                    <MapPin className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-[#8B63B5]'}`} />
                    <span>{dest.name}</span>
                    {dest.count > 0 && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {dest.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

          </div>

          {/* Independently Scrollable Left Pane Body */}
          {!selectedCity ? (
            /* =========================================================================
               INITIAL WELCOME STATE (When No City is Selected)
               Exact Airbnb-style Trips Card as requested:
               Trips
               Map out your next trip
               After you book a trip, experience or service, come back here to see details...
               ========================================================================= */
            <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-12 flex flex-col justify-center bg-white">
              <div className="max-w-md space-y-6">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    Trips
                  </h1>
                </div>

                <div className="pt-6 border-t border-slate-200/90 space-y-3">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    Map out your next trip
                  </h2>
                  <p className="text-sm text-slate-600 font-normal leading-relaxed">
                    After you book a trip, experience or service, come back here to see details, explore the map and save places to visit.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (cityDestinations.length > 0) {
                        handleCitySelect(cityDestinations[0].name);
                      }
                    }}
                    className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm tracking-wide shadow-sm hover:shadow transition-all active:scale-95 cursor-pointer inline-flex items-center gap-2"
                  >
                    <span>Get started</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* =========================================================================
               SELECTED CITY DETAILS & HOTEL LIST (Only shown after selecting a city)
               ========================================================================= */
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">

              {/* Back to Trips Unselect Button */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedCity(null)}
                  className="text-xs font-bold text-[#8B63B5] hover:text-[#764EA0] flex items-center gap-1.5 cursor-pointer group"
                >
                  <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                  <span>Back to Trips</span>
                </button>
                <span className="text-xs font-bold text-slate-400">
                  {displayedHotels.length} {displayedHotels.length === 1 ? 'hotel' : 'hotels'} available
                </span>
              </div>

              {/* CITY HERO BANNER (Matches Image 4) */}
              <div className="relative rounded-2xl overflow-hidden h-36 sm:h-40 bg-slate-900 text-white shadow-md flex flex-col justify-between p-4 sm:p-5">
                <img
                  src={activeDestination?.image || DEFAULT_CITY_IMAGES[selectedCity.toLowerCase()] || 'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=800&q=80'}
                  alt={selectedCity}
                  className="absolute inset-0 w-full h-full object-cover opacity-60"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />

                {/* Top Badges */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] sm:text-[11px] font-black flex items-center gap-1 shadow-sm">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{displayedHotels.length} {displayedHotels.length === 1 ? 'VERIFIED PROPERTY' : 'VERIFIED PROPERTIES'}</span>
                  </span>
                  {activeDestination?.minPrice > 0 && (
                    <span className="text-amber-300 font-extrabold text-[11px] sm:text-xs bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                      From ₹{Math.round(activeDestination.minPrice).toLocaleString('en-IN')}/night
                    </span>
                  )}
                </div>

                {/* Bottom City Name & Tagline */}
                <div className="relative z-10 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#A47FD0] shrink-0" />
                    <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                      {selectedCity}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-200 font-medium max-w-xl line-clamp-1">
                    {activeDestination?.tagline || CITY_TAGLINES[selectedCity.toLowerCase()] || `Explore verified stays and retreats in ${selectedCity}`}
                  </p>
                </div>
              </div>

              {/* HOTEL LIST SECTION */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Hotel className="w-4 h-4 text-[#8B63B5]" />
                    <span>Hotels in {selectedCity}</span>
                    <span className="text-xs font-bold text-slate-400 normal-case">
                      ({displayedHotels.length})
                    </span>
                  </h3>
                </div>

              {/* Loading State */}
              {loading ? (
                <div className="p-10 text-center bg-slate-50 rounded-2xl border border-slate-200/80">
                  <GoOnStayLoader variant="inline" size="md" />
                </div>
              ) : error ? (
                <div className="p-8 text-center bg-[#F4EFFA]/50 rounded-2xl border border-[#E4D7F5] space-y-2">
                  <AlertCircle className="w-8 h-8 text-[#8B63B5] mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800">Failed to load hotels</h4>
                  <button
                    type="button"
                    onClick={fetchTripsData}
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry
                  </button>
                </div>
              ) : displayedHotels.length === 0 ? (
                /* Empty state when selected city has no hotels yet */
                <div className="p-10 text-center bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                  <Hotel className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="text-base font-black text-slate-800">
                    No hotels available in this destination yet.
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
                    We are actively onboarding verified luxury and budget hotels in {selectedCity}. Try exploring Ahmedabad, Mumbai, Goa, or Jaipur.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => handleCitySelect('ALL')}
                      className="px-4 py-2 bg-[#8B63B5] hover:bg-[#764EA0] text-white rounded-xl text-xs font-black shadow-xs cursor-pointer"
                    >
                      Browse All Destinations
                    </button>
                  </div>
                </div>
              ) : (
                /* Hotel Cards Grid (Responsive 1-2 columns) */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {displayedHotels.map(hotel => {
                    const imgUrl = hotel.primary_image || hotel.cover_image || hotel.images?.[0]?.image_url || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80';
                    const startingPrice = parseFloat(hotel.starting_price || hotel.price_per_night || 0);
                    const rating = parseFloat(hotel.star_rating || hotel.rating || 4.5);

                    return (
                      <div
                        key={hotel.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between group"
                      >
                        {/* Hotel Image with Badges */}
                        <div className="relative h-44 overflow-hidden bg-slate-100">
                          <img
                            src={imgUrl}
                            alt={hotel.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-white/95 text-slate-900 text-[10px] font-black flex items-center gap-1 shadow-sm backdrop-blur-xs">
                              <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                              <span>{rating.toFixed(1)}</span>
                            </span>
                            {hotel.property_type && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-950/70 text-white text-[10px] font-black uppercase tracking-wider backdrop-blur-xs">
                                {hotel.property_type}
                              </span>
                            )}
                          </div>

                          <div className="absolute bottom-2.5 left-2.5 text-white text-xs">
                            <span className="px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-md font-bold flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#A47FD0] shrink-0" />
                              <span className="truncate max-w-[150px]">{hotel.city || 'India'}</span>
                            </span>
                          </div>
                        </div>

                        {/* Hotel Details Body */}
                        <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="font-black text-sm text-slate-900 group-hover:text-[#8B63B5] transition-colors truncate" title={hotel.name}>
                              {hotel.name}
                            </h4>
                            <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5" title={hotel.address}>
                              {hotel.address || `${hotel.city}, ${hotel.state || 'India'}`}
                            </p>
                          </div>

                          {/* Amenities Tags */}
                          {Array.isArray(hotel.amenities) && hotel.amenities.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {hotel.amenities.slice(0, 2).map((a, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-100 text-[10px] font-bold text-slate-600 truncate max-w-[120px]"
                                >
                                  {typeof a === 'string' ? a : a.name}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Footer with Price & Action */}
                          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wider">Per Night</span>
                              <div className="flex items-baseline gap-1">
                                <span className="text-base font-black text-slate-900 font-mono">
                                  ₹{startingPrice > 0 ? Math.round(startingPrice).toLocaleString('en-IN') : 'Contact'}
                                </span>
                                {startingPrice > 0 && <span className="text-[9px] text-slate-500 font-medium">+ taxes</span>}
                              </div>
                            </div>

                            <Link
                              to={`/hotels/${hotel.id}`}
                              className="px-3 py-1.5 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
                            >
                              <span>View</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>

                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        )}

        </div>

        {/* =========================================================================
            RIGHT 40% SECTION: INTERACTIVE INDIA DESTINATIONS MAP
            ========================================================================= */}
        <div
          className={`w-full ${
            mobileViewMode === 'list' ? 'hidden lg:block' : 'block'
          } lg:w-[40%] xl:w-[40%] h-full p-3 sm:p-4 shrink-0 overflow-hidden bg-slate-50`}
        >
          <TripMapView
            destinations={cityDestinations}
            selectedCity={selectedCity}
            onSelectCity={handleCitySelect}
            className="w-full h-full"
          />
        </div>

      </div>

      {/* MOBILE FLOATING TOGGLE BUTTON: [ 🗺️ Show Map (40%) ] / [ 📋 Show Details (60%) ] */}
      <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
        <button
          type="button"
          onClick={() => setMobileViewMode(mobileViewMode === 'list' ? 'map' : 'list')}
          className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2 active:scale-95 transition-all border border-slate-700 cursor-pointer"
        >
          {mobileViewMode === 'list' ? (
            <>
              <MapIcon className="w-4 h-4 text-[#A47FD0]" />
              <span>Show Destination Map</span>
            </>
          ) : (
            <>
              <Hotel className="w-4 h-4 text-emerald-400" />
              <span>Show City Hotels ({displayedHotels.length})</span>
            </>
          )}
        </button>
      </div>

    </div>
  );
};

export default Trips;
