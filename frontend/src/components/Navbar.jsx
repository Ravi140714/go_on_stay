import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Hotel, Heart, CalendarCheck, User, LogOut, ShieldCheck,
  Building2, Sparkles, Tag, Menu, X, Search, Globe, Check,
  MapPin, Minus, Plus, Palmtree, Landmark, Waves, Compass,
  Navigation, Loader2, AlertCircle, Bell, UserRound
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isAdminPortalAllowed } from '../config/roleConfig';
import { useLanguage } from '../context/LanguageContext';
import NotificationBell from './NotificationBell';
import { hotelService } from '../services/customer/hotelService';
import { wishlistService } from '../services/customer/wishlistService';
import { getUserCoordinates, reverseGeocode } from '../utils/geoUtils';

const destinationsList = [
  {
    name: 'Ahmedabad',
    state: 'Gujarat',
    desc: 'Heritage city & Sabarmati Riverfront',
    icon: Landmark,
    color: 'bg-[#F4EFFA] text-[#8B63B5]'
  },
  {
    name: 'Mumbai',
    state: 'Maharashtra',
    desc: 'For sights like Gateway of India',
    icon: Building2,
    color: 'bg-blue-50 text-blue-600'
  },
  {
    name: 'Goa',
    state: 'Goa',
    desc: 'Popular beach resort destination',
    icon: Palmtree,
    color: 'bg-amber-50 text-amber-600'
  },
  {
    name: 'Udaipur',
    state: 'Rajasthan',
    desc: 'For lake palaces & romantic stays',
    icon: Waves,
    color: 'bg-[#F4EFFA] text-[#8B63B5]'
  },
  {
    name: 'Jaipur',
    state: 'Rajasthan',
    desc: 'Pink city heritage forts & palaces',
    icon: Landmark,
    color: 'bg-[#F4EFFA] text-[#8B63B5]'
  },
  {
    name: 'Delhi NCR',
    state: 'Delhi',
    desc: 'For its stunning capital architecture',
    icon: Building2,
    color: 'bg-[#F4EFFA] text-[#8B63B5]'
  },
  {
    name: 'Bengaluru',
    state: 'Karnataka',
    desc: 'Garden city & luxury tech hubs',
    icon: Compass,
    color: 'bg-emerald-50 text-emerald-600'
  },
  {
    name: 'Varanasi',
    state: 'Uttar Pradesh',
    desc: 'Popular with travellers near you',
    icon: Sparkles,
    color: 'bg-[#F4EFFA] text-[#8B63B5]'
  }
];

const languagesList = [
  { id: 'en-IN', name: 'English (IN)', native: 'English', region: 'India' },
  { id: 'hi-IN', name: 'Hindi', native: 'हिन्दी', region: 'भारत' },
  { id: 'gu-IN', name: 'Gujarati', native: 'ગુજરાતી', region: 'ભારત' },
];

const currenciesList = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
];

const Navbar = () => {
  const { user, logout, isCustomer, isHotelOwner, isAdmin } = useAuth();
  const { currentLang, currentCurrency, changeLanguage, changeCurrency, t } = useLanguage();

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuDropdownOpen, setMenuDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Language & Currency Modal State
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [activeLangTab, setActiveLangTab] = useState('language'); // 'language' | 'currency'

  const currentLangObj = languagesList.find(l => l.id === currentLang || l.id.startsWith(currentLang)) || languagesList[0];
  const currentCurrencyObj = currenciesList.find(c => c.code === currentCurrency) || currenciesList[0];

  // Interactive Search Bar State
  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getTomorrowStr = (baseDateStr, offsetDays = 1) => {
    let base;
    if (baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)) {
      const [y, m, d] = baseDateStr.split('-').map(Number);
      base = new Date(y, m - 1, d);
    } else {
      base = new Date();
    }
    base.setDate(base.getDate() + offsetDays);
    const year = base.getFullYear();
    const month = String(base.getMonth() + 1).padStart(2, '0');
    const day = String(base.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [searchDestination, setSearchDestination] = useState('');
  const [searchCheckIn, setSearchCheckIn] = useState(getTodayStr());
  const [searchCheckOut, setSearchCheckOut] = useState(getTomorrowStr(getTodayStr(), 1));
  const [searchRooms, setSearchRooms] = useState(1);
  const [searchAdults, setSearchAdults] = useState(2);
  const [searchChildren, setSearchChildren] = useState(0);

  const [activeNavSearchTab, setActiveNavSearchTab] = useState(null); // 'where' | 'when' | 'who' | null
  const [dynamicCities, setDynamicCities] = useState([]);
  const [isLocatingNav, setIsLocatingNav] = useState(false);
  const [navLocationError, setNavLocationError] = useState(null);
  const [isNavNearMeActive, setIsNavNearMeActive] = useState(false);
  const navSearchRef = useRef(null);
  const menuDropdownRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const p = location.pathname || '';
    if (p.startsWith('/owner') || p.startsWith('/admin') || p.startsWith('/staff')) {
      return;
    }
    fetchActiveCities();
  }, [location.pathname]);

  const handleNavNearMe = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsLocatingNav(true);
    setNavLocationError(null);

    try {
      const coords = await getUserCoordinates();
      const locData = await reverseGeocode(coords.lat, coords.lng, dynamicCities);
      const cityName = locData?.cityName || 'Ahmedabad';
      const displayName = locData?.displayName || cityName;

      setIsNavNearMeActive(true);
      setSearchDestination(displayName);
      setNavLocationError(null);

      const today = getTodayStr();
      const validIn = searchCheckIn && searchCheckIn >= today ? searchCheckIn : today;
      const validOut = searchCheckOut && searchCheckOut > validIn ? searchCheckOut : getTomorrowStr(validIn, 1);
      const searchState = {
        city: cityName,
        destination: cityName,
        checkIn: validIn,
        checkOut: validOut,
        rooms: searchRooms,
        guests: searchAdults + searchChildren,
        nearMe: true,
        userCoords: coords,
        lat: coords.lat,
        lng: coords.lng,
        propertyType: 'HOTEL,RESORT'
      };
      setActiveNavSearchTab(null);
      navigate('/search', { state: searchState });
    } catch (err) {
      console.warn('Nav Geolocation error:', err);
      setNavLocationError(err.message || 'Could not detect your location.');
      setIsNavNearMeActive(false);
    } finally {
      setIsLocatingNav(false);
    }
  };

  const fetchActiveCities = async () => {
    try {
      const data = await hotelService.getCities();
      const list = Array.isArray(data) ? data : (data?.results || []);
      setDynamicCities(list || []);
    } catch (e) {
      setDynamicCities([]);
    }
  };

  const activeDestinations = dynamicCities.length > 0
    ? dynamicCities.map((cityName) => {
      const found = destinationsList.find((d) => d.name.toLowerCase() === cityName.toLowerCase());
      return found || {
        name: cityName,
        state: 'India',
        desc: `Stays & suites in ${cityName}`,
        icon: Building2,
        color: 'bg-[#F4EFFA] text-[#8B63B5]'
      };
    })
    : [];

  useEffect(() => {
    const handleScroll = () => {
      const threshold = location.pathname === '/' ? 420 : 50;
      setIsScrolled(window.scrollY > threshold);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  // Close search popovers on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (navSearchRef.current && !navSearchRef.current.contains(event.target)) {
        setActiveNavSearchTab(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close menu dropdown on click outside, touch outside, or Escape key
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuDropdownRef.current && !menuDropdownRef.current.contains(event.target)) {
        setMenuDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuDropdownOpen(false);
      }
    };

    if (menuDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuDropdownOpen]);

  // Close dropdowns & mobile menu when route changes
  useEffect(() => {
    setMenuDropdownOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Prevent background scrolling & close on Escape when mobile menu is open
  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleSearchCheckInChange = (newVal) => {
    const today = getTodayStr();
    const validIn = !newVal || newVal < today ? today : newVal;
    setSearchCheckIn(validIn);
    if (!searchCheckOut || searchCheckOut <= validIn) {
      setSearchCheckOut(getTomorrowStr(validIn, 1));
    }
  };

  const handleSearchCheckOutChange = (newVal) => {
    const minOut = getTomorrowStr(searchCheckIn, 1);
    if (!newVal || newVal <= searchCheckIn) {
      setSearchCheckOut(minOut);
    } else {
      setSearchCheckOut(newVal);
    }
  };

  const handleNavSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setActiveNavSearchTab(null);
    const today = getTodayStr();
    const validIn = searchCheckIn && searchCheckIn >= today ? searchCheckIn : today;
    const validOut = searchCheckOut && searchCheckOut > validIn ? searchCheckOut : getTomorrowStr(validIn, 1);
    const dest = (searchDestination || '').trim();
    const cleanCity = (dest && dest.toLowerCase() !== 'all destinations' && dest.toLowerCase() !== 'all cities') ? dest : '';
    const searchState = {
      city: cleanCity,
      destination: dest,
      checkIn: validIn,
      checkOut: validOut,
      rooms: searchRooms,
      guests: searchAdults + searchChildren,
      propertyType: 'HOTEL,RESORT'
    };
    navigate('/search', { state: searchState });
  };

  const handleQuickPresetDays = (days) => {
    const today = getTodayStr();
    setSearchCheckIn(today);
    setSearchCheckOut(getTomorrowStr(today, days));
  };

  const handleLogout = () => {
    logout();
    setMenuDropdownOpen(false);
    navigate('/login');
  };

  const handleLogoClick = () => {
    setSearchDestination('');
    window.dispatchEvent(new CustomEvent('clearSearchFilter'));
    if (location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const roleBadges = {
    CUSTOMER: <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]">Customer</span>,
    HOTEL_OWNER: <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]">Hotel Owner</span>,
    HOTEL_STAFF: <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]">Hotel Staff</span>,
    ADMIN: <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">Admin</span>,
    SUPER_ADMIN: <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]">Super Admin</span>,
    SUPPORT_AGENT: <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">Support Agent</span>,
  };

  // Hide main website navbar on Admin, Owner, and Staff dashboard pages so Workspace takes full screen
  if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/owner') || location.pathname.startsWith('/staff')) {
    return null;
  }

  return (
    <nav className="sticky top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-b border-slate-100 text-slate-900 transition-all duration-300 shadow-xs print:hidden">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">

          {/* Logo */}
          <Link to="/" onClick={handleLogoClick} className="flex items-center gap-2.5 group shrink-0">
            <div className="h-9 sm:h-10 w-9 sm:w-10 rounded-xl overflow-hidden shrink-0 flex items-center justify-center bg-[#F4EFFA] border border-[#E4D7F5] p-1">
              <img
                src="/home-logo.png"
                alt="GoOnStay Logo"
                width={40}
                height={40}
                className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-300 transform-gpu"
              />
            </div>
            <div>
              <div className="text-lg sm:text-2xl font-extrabold tracking-tight flex items-center gap-1 text-slate-900 leading-tight">
                <span>Go<span className="text-[#8B63B5]">On</span>Stay</span>
              </div>
              <p className="hidden sm:block text-[10px] text-[#8B63B5] uppercase tracking-widest font-bold">Premium Vacation & Hotel Stays</p>
            </div>
          </Link>

          {/* Center Navbar Section: Interactive Search Capsule Bar */}
          <div className="hidden md:flex items-center justify-center flex-1 mx-4 relative" ref={navSearchRef}>
            <div
              className={`inline-flex items-center gap-1.5 p-1 px-2.5 rounded-full border transition-all duration-500 ease-out ${location.pathname === '/' && !isScrolled
                  ? 'opacity-0 -translate-y-4 scale-90 pointer-events-none'
                  : 'opacity-100 translate-y-0 scale-100 pointer-events-auto shadow-sm hover:shadow-md'
                } ${activeNavSearchTab
                  ? 'bg-white border-[#8B63B5]/40 ring-4 ring-[#8B63B5]/10 backdrop-blur-xl shadow-lg'
                  : 'bg-[#F8F9FB] hover:bg-white border-slate-200 hover:border-[#E4D7F5] shadow-2xs hover:shadow-md'
                }`}
            >
              {/* Where Button */}
              <button
                type="button"
                onClick={() => setActiveNavSearchTab(activeNavSearchTab === 'where' ? null : 'where')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${activeNavSearchTab === 'where'
                    ? 'bg-[#F4EFFA] shadow-xs text-[#8B63B5] border border-[#E4D7F5]'
                    : 'hover:bg-white text-slate-800'
                  }`}
                title="Choose Destination"
              >
                <span>{t('where')}</span>
              </button>

              <span className="w-px h-4 bg-slate-200 shrink-0"></span>

              {/* When Button */}
              <button
                type="button"
                onClick={() => setActiveNavSearchTab(activeNavSearchTab === 'when' ? null : 'when')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${activeNavSearchTab === 'when'
                    ? 'bg-[#F4EFFA] shadow-xs text-[#8B63B5] border border-[#E4D7F5]'
                    : 'hover:bg-white text-slate-800'
                  }`}
                title="Select Dates"
              >
                <span>{t('when')}</span>
              </button>

              <span className="w-px h-4 bg-slate-200 shrink-0"></span>

              {/* Who Button */}
              <button
                type="button"
                onClick={() => setActiveNavSearchTab(activeNavSearchTab === 'who' ? null : 'who')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${activeNavSearchTab === 'who'
                    ? 'bg-[#F4EFFA] shadow-xs text-[#8B63B5] border border-[#E4D7F5]'
                    : 'hover:bg-white text-slate-800'
                  }`}
                title="Select Guests & Rooms"
              >
                <span>{t('who')}</span>
              </button>

              {/* Search Button (Purple Gradient Circle) */}
              <button
                type="button"
                onClick={handleNavSearchSubmit}
                className="w-8 h-8 rounded-full bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 flex items-center justify-center text-white shrink-0 ml-1 shadow-md shadow-[#8B63B5]/30 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                title="Search Stays"
              >
                <Search className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>

            {/* FLOATING DROPDOWN POPOVERS BELOW NAVBAR */}
            {activeNavSearchTab === 'where' && (
              <div className="absolute top-full left-0 mt-3 w-96 bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 z-50 animate-in fade-in zoom-in-95 duration-200 text-left">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    {t('search_city_dest')}
                  </h4>
                  <span className="text-[10px] font-bold text-[#8B63B5] bg-[#F4EFFA] px-2 py-0.5 rounded-full">
                    {t('popular_stays')}
                  </span>
                </div>

                {/* Custom City Input */}
                <div className="relative mb-3">
                  <MapPin className="w-4 h-4 text-[#8B63B5] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchDestination}
                    onChange={(e) => {
                      setIsNavNearMeActive(false);
                      setSearchDestination(e.target.value);
                    }}
                    placeholder="Type city name (e.g. Goa, Mumbai, Udaipur)..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>

                {/* NEAR ME OPTION */}
                <div
                  onClick={handleNavNearMe}
                  className={`flex items-center gap-3 p-2.5 rounded-2xl cursor-pointer transition-all mb-3 border ${isNavNearMeActive
                      ? 'bg-[#F4EFFA] border-[#E4D7F5] ring-2 ring-[#A47FD0]/20 shadow-xs'
                      : isLocatingNav
                        ? 'bg-[#F4EFFA]/70 border-[#E4D7F5] animate-pulse'
                        : 'bg-gradient-to-r from-[#F4EFFA]/80 to-[#F4EFFA]/60 hover:from-[#F4EFFA]/90 hover:to-[#F4EFFA]/70 border-[#F4EFFA] hover:border-[#E4D7F5] shadow-xs'
                    }`}
                  title={t('use_current_location')}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isNavNearMeActive
                      ? 'bg-[#8B63B5] text-white shadow-xs'
                      : isLocatingNav
                        ? 'bg-[#8B63B5] text-white'
                        : 'bg-white text-[#8B63B5] border border-[#E4D7F5] shadow-2xs'
                    }`}>
                    {isLocatingNav ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isNavNearMeActive ? (
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <Navigation className="w-4 h-4 stroke-[2.5] fill-[#F4EFFA]" />
                    )}
                  </div>
                  <div className="flex-grow min-w-0">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-black text-slate-900 truncate">
                        {t('near_me')}
                      </h5>
                      {isNavNearMeActive && <Check className="w-3.5 h-3.5 text-[#8B63B5] shrink-0 stroke-[3]" />}
                    </div>
                    <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                      {isLocatingNav
                        ? t('detecting_location')
                        : isNavNearMeActive
                          ? `${t('showing_stays_near')} ${searchDestination}`
                          : t('stays_near_you')}
                    </p>
                  </div>
                </div>

                {navLocationError && (
                  <div className="mb-2 p-2 rounded-xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center gap-1.5 text-[#764EA0] text-[10.5px] font-semibold">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#8B63B5]" />
                    <span className="flex-1 truncate">{navLocationError}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNavLocationError(null);
                      }}
                      className="text-[#A47FD0] hover:text-[#8B63B5]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {activeDestinations.length > 0 ? (
                    activeDestinations.map((dest) => {
                      const IconComp = dest.icon;
                      const isSelected = searchDestination === dest.name;
                      return (
                        <div
                          key={dest.name}
                          onClick={() => {
                            setSearchDestination(dest.name);
                            setActiveNavSearchTab('when');
                          }}
                          className={`flex items-center gap-3 p-2.5 rounded-2xl cursor-pointer transition-all ${isSelected ? 'bg-[#F4EFFA] border border-[#E4D7F5]' : 'hover:bg-slate-50 border border-transparent'
                            }`}
                        >
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${dest.color}`}>
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="flex-grow min-w-0">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-black text-slate-900 truncate">{dest.name}, {dest.state}</h5>
                              {isSelected && <Check className="w-4 h-4 text-[#8B63B5] shrink-0" />}
                            </div>
                            <p className="text-[10px] text-slate-500 font-medium truncate">{dest.desc}</p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-6 text-center space-y-1">
                      <MapPin className="w-6 h-6 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-500">No destinations available</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeNavSearchTab === 'when' && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[420px] bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 z-50 animate-in fade-in zoom-in-95 duration-200 text-left space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    Select Check-in & Check-out Dates
                  </h4>
                  <span className="text-[10px] font-bold text-[#8B63B5] bg-[#F4EFFA] px-2 py-0.5 rounded-full">
                    Real-Time Stays
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 cursor-pointer" onClick={() => {
                    const el = document.getElementById('navbar_search_checkin');
                    if (el && el.showPicker) { try { el.showPicker(); } catch (e) { } }
                  }}>
                    <label htmlFor="navbar_search_checkin" className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider block cursor-pointer">
                      Check-in
                    </label>
                    <input
                      id="navbar_search_checkin"
                      type="date"
                      min={getTodayStr()}
                      value={searchCheckIn}
                      onClick={(e) => { try { e.target.showPicker(); } catch (err) { } }}
                      onFocus={(e) => { try { e.target.showPicker(); } catch (err) { } }}
                      onChange={(e) => handleSearchCheckInChange(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1 cursor-pointer" onClick={() => {
                    const el = document.getElementById('navbar_search_checkout');
                    if (el && el.showPicker) { try { el.showPicker(); } catch (e) { } }
                  }}>
                    <label htmlFor="navbar_search_checkout" className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider block cursor-pointer">
                      Check-out
                    </label>
                    <input
                      id="navbar_search_checkout"
                      type="date"
                      min={getTomorrowStr(searchCheckIn, 1)}
                      value={searchCheckOut}
                      onClick={(e) => { try { e.target.showPicker(); } catch (err) { } }}
                      onFocus={(e) => { try { e.target.showPicker(); } catch (err) { } }}
                      onChange={(e) => handleSearchCheckOutChange(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Quick Stay Presets */}
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Quick Stay Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDays(1)}
                      className="px-2.5 py-1 rounded-full border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-rose-600 hover:text-[#8B63B5] transition-colors"
                    >
                      1 Night Stay
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDays(2)}
                      className="px-2.5 py-1 rounded-full border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-rose-600 hover:text-[#8B63B5] transition-colors"
                    >
                      2 Nights Weekend
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPresetDays(7)}
                      className="px-2.5 py-1 rounded-full border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-rose-600 hover:text-[#8B63B5] transition-colors"
                    >
                      7 Nights Week
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveNavSearchTab('who')}
                  className="w-full py-2.5 text-xs font-black uppercase tracking-wider bg-[#8B63B5] hover:bg-[#764EA0] text-white rounded-full transition-colors shadow-[0_4px_12px_rgba(139,99,181,0.25)] cursor-pointer"
                >
                  Continue to Guests & Rooms
                </button>
              </div>
            )}

            {activeNavSearchTab === 'who' && (
              <div className="absolute top-full right-0 mt-3 w-80 bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 z-50 animate-in fade-in zoom-in-95 duration-200 text-left space-y-4">

                {/* Adults */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h5 className="text-xs font-black text-slate-900">Adults</h5>
                    <p className="text-[10px] font-semibold text-slate-400">Ages 13+</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSearchAdults(prev => Math.max(1, (parseInt(prev, 10) || 1) - 1)); }}
                      disabled={Number(searchAdults) <= 1}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:border-slate-800 disabled:opacity-30"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-slate-900 w-4 text-center">{searchAdults}</span>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSearchAdults(prev => Math.min(10, (parseInt(prev, 10) || 1) + 1)); }}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:border-slate-800"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Children */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h5 className="text-xs font-black text-slate-900">Children</h5>
                    <p className="text-[10px] font-semibold text-slate-400">Ages 2-12</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSearchChildren(prev => Math.max(0, (parseInt(prev, 10) || 0) - 1)); }}
                      disabled={Number(searchChildren) <= 0}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:border-slate-800 disabled:opacity-30"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-slate-900 w-4 text-center">{searchChildren}</span>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSearchChildren(prev => Math.min(6, (parseInt(prev, 10) || 0) + 1)); }}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:border-slate-800"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Rooms */}
                <div className="flex items-center justify-between pb-1">
                  <div>
                    <h5 className="text-xs font-black text-slate-900">Rooms</h5>
                    <p className="text-[10px] font-semibold text-slate-400"></p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSearchRooms(prev => Math.max(1, (parseInt(prev, 10) || 1) - 1)); }}
                      disabled={Number(searchRooms) <= 1}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:border-slate-800 disabled:opacity-30"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-slate-900 w-4 text-center">{searchRooms}</span>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSearchRooms(prev => Math.min(20, (parseInt(prev, 10) || 1) + 1)); }}
                      disabled={Number(searchRooms) >= 20}
                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center text-slate-600 hover:border-slate-800 disabled:opacity-30"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNavSearchSubmit}
                  className="w-full py-2.5 text-xs font-black uppercase tracking-wider bg-[#8B63B5] hover:bg-[#764EA0] text-white rounded-full transition-colors shadow-[0_4px_12px_rgba(139,99,181,0.25)] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-4 h-4 stroke-[3]" /> Search Available Stays
                </button>
              </div>
            )}
          </div>


          {/* User Auth, Account & Host Section Desktop */}
          <div className="hidden md:flex items-center gap-2.5 text-xs font-extrabold">
            {/* 1. Become a Host Link - when user is NOT logged in */}
            {!user && (
              <Link
                to="/become-host"
                className="px-3.5 py-1.5 rounded-full text-slate-800 hover:text-[#8B63B5] hover:bg-slate-100/60 transition-all font-extrabold text-xs tracking-tight cursor-pointer"
              >
                {t('become_host')}
              </Link>
            )}

            {/* Notification Bell (Only if user logged in) */}
            <NotificationBell />

            {/* 2. Profile Button (👤 / R) - Directly Opens Manage Profile */}
            <Link
              to={user ? "/profile" : "/login"}
              aria-label={user ? t('manage_profile') : t('sign_in')}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-2xs bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-slate-900 border border-[#E2E8F0] active:scale-95"
              title={user ? t('manage_profile') : t('sign_in')}
            >
              {user ? (
                user.avatar ? (
                  <img src={user.avatar} alt={user.username} className="w-full h-full rounded-full object-cover" />
                ) : (
                  <span className="font-black text-xs text-slate-800">{user.first_name ? user.first_name[0].toUpperCase() : user.username[0].toUpperCase()}</span>
                )
              ) : (
                <User className="w-4 h-4 text-[#475569] stroke-[1.75]" aria-hidden="true" />
              )}
            </Link>

            {/* 3. Menu Button (☰) - Comprehensive Navigation, Profile Actions, Language & Host */}
            <div className="relative" ref={menuDropdownRef}>
              <button
                type="button"
                onClick={() => setMenuDropdownOpen(!menuDropdownOpen)}
                aria-label="Toggle user navigation menu"
                aria-expanded={menuDropdownOpen}
                aria-haspopup="true"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-2xs ${menuDropdownOpen
                    ? 'bg-slate-900 text-white shadow-md ring-2 ring-slate-900'
                    : 'bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-slate-900 border border-[#E2E8F0]'
                  }`}
                title="Menu"
              >
                <Menu className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              </button>

              {menuDropdownOpen && (
                <div className="absolute right-0 mt-3 w-72 rounded-3xl bg-white border border-slate-200 shadow-2xl p-3 animate-fade-in z-50 text-left">
                  {user ? (
                    <>
                      {/* Compact User Header */}
                      <div className="px-3 pt-1 pb-2 border-b border-slate-100 mb-1.5 flex items-center justify-between">
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-black text-slate-900 truncate">
                            {user.first_name || user.username} {user.last_name || ''}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate font-mono">{user.email}</p>
                        </div>
                        {roleBadges[user.role]}
                      </div>

                      {/* Primary Navigation Links */}
                      <div className="space-y-0.5">
                        <Link
                          to="/profile"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer"
                        >
                          <User className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('manage_profile')}</span>
                        </Link>

                        <Link
                          to="/my-bookings"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer"
                        >
                          <CalendarCheck className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('my_bookings')}</span>
                        </Link>

                        <Link
                          to="/wishlist"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer"
                        >
                          <Heart className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('my_wishlist')}</span>
                        </Link>

                        <Link
                          to="/trips"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer"
                        >
                          <Compass className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('trips', 'Trips')}</span>
                        </Link>

                        {/* Language - Just like all other items */}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveLangTab('language');
                            setMenuDropdownOpen(false);
                            setLangModalOpen(true);
                          }}
                          className="w-full flex items-center justify-start !justify-start gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer text-left"
                          style={{ justifyContent: 'flex-start' }}
                        >
                          <Globe className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('language', 'Language')}</span>
                          <span className="text-slate-400 font-medium ml-1.5">{currentLangObj.name}</span>
                        </button>
                      </div>

                      <div className="h-px bg-slate-100 my-1.5"></div>

                      {/* Become a Host Normal Row Item */}
                      {!isHotelOwner && !isAdmin && !user?.isStaff && (
                        <Link
                          to="/become-host"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer"
                        >
                          <Building2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('become_host')}</span>
                        </Link>
                      )}

                      {/* Role Based Portals */}
                      {(user.role === 'HOTEL_OWNER' || user.role === 'ADMIN') && (
                        <Link
                          to="/owner/dashboard"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#764EA0] hover:bg-[#F4EFFA] transition-colors cursor-pointer"
                        >
                          <Building2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('owner_portal')}</span>
                        </Link>
                      )}

                      {(user.isStaff || user.role === 'STAFF' || user.role === 'HOTEL_STAFF') && (
                        <Link
                          to="/staff/dashboard"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#764EA0] hover:bg-[#F4EFFA] transition-colors cursor-pointer"
                        >
                          <Hotel className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{user.department_name ? `${user.department_name} Portal` : t('staff_desk')}</span>
                        </Link>
                      )}

                      {isAdminPortalAllowed() && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.is_superuser) && (
                        <Link
                          to="/admin/dashboard"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>{t('admin_portal')}</span>
                        </Link>
                      )}

                      <div className="h-px bg-slate-100 my-1.5"></div>

                      {/* Support & About */}
                      <div className="space-y-0.5">
                        <Link
                          to="/support-tickets"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors"
                        >
                          <Sparkles className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('help_support')}</span>
                        </Link>

                        <Link
                          to="/about"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Compass className="w-4 h-4 text-slate-600 shrink-0" />
                          <span>{t('about')}</span>
                        </Link>
                      </div>

                      <div className="h-px bg-slate-100 my-1.5"></div>

                      {/* Sign Out */}
                      <button
                        type="button"
                        onClick={() => {
                          setMenuDropdownOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center justify-start !justify-start gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors cursor-pointer text-left"
                        style={{ justifyContent: 'flex-start' }}
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>{t('sign_out')}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {/* Logged Out / Guest Options */}
                      <div className="px-3 py-1.5 border-b border-slate-100 mb-2">
                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">Account Access</p>
                      </div>

                      <div className="space-y-0.5">
                        <Link
                          to="/login"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors"
                        >
                          <User className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('sign_in')}</span>
                        </Link>
                        <Link
                          to="/register"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors"
                        >
                          <Sparkles className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('register')}</span>
                        </Link>

                        <Link
                          to="/trips"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors"
                        >
                          <Compass className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('trips', 'Trips')}</span>
                        </Link>

                        {/* Language - Just like all other items for Guests */}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveLangTab('language');
                            setMenuDropdownOpen(false);
                            setLangModalOpen(true);
                          }}
                          className="w-full flex items-center justify-start !justify-start gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer text-left"
                          style={{ justifyContent: 'flex-start' }}
                        >
                          <Globe className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('language', 'Language')}</span>
                          <span className="text-slate-400 font-medium ml-1.5">{currentLangObj.name}</span>
                        </button>
                      </div>

                      <div className="h-px bg-slate-100 my-1.5"></div>

                      {/* Become a Host Normal Row Item */}
                      <Link
                        to="/become-host"
                        onClick={() => setMenuDropdownOpen(false)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer"
                      >
                        <Building2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                        <span>{t('become_host')}</span>
                      </Link>

                      <div className="h-px bg-slate-100 my-1.5"></div>

                      {/* Support & About */}
                      <div className="space-y-0.5">
                        <Link
                          to="/support-tickets"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors"
                        >
                          <Sparkles className="w-4 h-4 text-[#8B63B5] shrink-0" />
                          <span>{t('help_support')}</span>
                        </Link>

                        <Link
                          to="/about"
                          onClick={() => setMenuDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Compass className="w-4 h-4 text-slate-600 shrink-0" />
                          <span>{t('about')}</span>
                        </Link>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>


          {/* Mobile Menu Toggle & Actions */}
          {user && (
            <div className="md:hidden flex items-center gap-2">
              {/* Mobile Profile Direct Link to Manage Profile */}
              <Link
                to="/profile"
                className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-2xs bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-slate-900 border border-[#E2E8F0] active:scale-95"
                title={t('manage_profile')}
              >
                {user.avatar ? (
                  <img src={user.avatar} alt={user.username} className="w-full h-full rounded-full object-cover" />
                ) : (
                  <span className="font-black text-xs text-slate-800">{user.first_name ? user.first_name[0].toUpperCase() : user.username[0].toUpperCase()}</span>
                )}
              </Link>
            </div>
          )}
        </div>

        {/* Fixed Airbnb-Style Mobile Bottom Navigation (Customer Website) */}
        {!location.pathname.startsWith('/owner') &&
          !location.pathname.startsWith('/admin') &&
          !location.pathname.startsWith('/staff') &&
          createPortal(
            <nav
              aria-label="Mobile Navigation"
              className="md:hidden fixed bottom-0 left-0 right-0 z-[9990] bg-white border-t border-slate-200/80 pb-[env(safe-area-inset-bottom)]"
            >
              <div className={`grid ${user ? 'grid-cols-5' : 'grid-cols-2'} h-14 items-center`}>
                <Link
                  to="/"
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] transition-colors ${location.pathname === '/' ? 'text-[#8B63B5] font-semibold' : 'text-slate-500 font-medium'}`}
                >
                  <Compass className="w-6 h-6" strokeWidth={1.6} />
                  <span>Explore</span>
                </Link>
                {user && (
                  <>
                    <Link
                      to="/wishlist"
                      className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] transition-colors ${location.pathname.startsWith('/wishlist') ? 'text-[#8B63B5] font-semibold' : 'text-slate-500 font-medium'}`}
                    >
                      <Heart className="w-6 h-6" strokeWidth={1.6} />
                      <span>Wishlist</span>
                    </Link>
                    <Link
                      to="/my-bookings"
                      className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] transition-colors ${location.pathname.startsWith('/my-bookings') || location.pathname.startsWith('/trips') ? 'text-[#8B63B5] font-semibold' : 'text-slate-500 font-medium'}`}
                    >
                      <CalendarCheck className="w-6 h-6" strokeWidth={1.6} />
                      <span>My Booking</span>
                    </Link>
                    <Link
                      to="/notifications"
                      className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] transition-colors ${location.pathname.startsWith('/notifications') ? 'text-[#8B63B5] font-semibold' : 'text-slate-500 font-medium'}`}
                    >
                      <Bell className="w-6 h-6" strokeWidth={1.6} />
                      <span>Notification</span>
                    </Link>
                  </>
                )}
                <Link
                  to={user ? '/profile' : '/login'}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] transition-colors ${location.pathname.startsWith('/profile') ? 'text-[#8B63B5] font-semibold' : 'text-slate-500 font-medium'}`}
                >
                  <UserRound className="w-6 h-6" strokeWidth={1.6} />
                  <span>Profile</span>
                </Link>
              </div>
            </nav>,
            document.body
          )}

        {/* Removed old mobile slide-over drawer */}
        {false && menuOpen && createPortal(
          <div className="fixed inset-0 z-[9999] md:hidden flex justify-end">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            {/* Drawer Panel */}
            <div className="relative z-10 w-full max-w-xs h-full bg-white shadow-2xl border-l border-slate-200 p-4 space-y-1.5 overflow-y-auto animate-fade-in">
              <div className="flex items-center justify-between pb-2 mb-1 border-b border-slate-100">
                <span className="text-sm font-black text-slate-900">Menu</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            {user && (
              <div className="px-3 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 mb-1">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {user?.full_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.username}
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">{user?.email}</div>
                </div>
                <span className="px-2.5 py-0.5 text-[10px] font-bold bg-[#F4EFFA] text-[#8B63B5] rounded-full shrink-0 capitalize">
                  {user?.role?.toLowerCase().replace('_', ' ') || 'Customer'}
                </span>
              </div>
            )}

            {user ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <User className="w-4 h-4 text-[#8B63B5] shrink-0" />
                  <span>{t('manage_profile', 'Manage Profile')}</span>
                </Link>
                <Link
                  to="/my-bookings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <CalendarCheck className="w-4 h-4 text-[#8B63B5] shrink-0" />
                  <span>{t('my_bookings', 'My Bookings')}</span>
                </Link>
                <Link
                  to="/wishlist"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Heart className="w-4 h-4 text-[#8B63B5] shrink-0" />
                  <span>{t('my_wishlist', 'My Wishlist')}</span>
                </Link>
                <Link
                  to="/trips"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Compass className="w-4 h-4 text-[#8B63B5] shrink-0" />
                  <span>{t('trips', 'Trips')}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setActiveLangTab('language');
                    setMenuOpen(false);
                    setLangModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-[#8B63B5] shrink-0" />
                    <span>{t('language', 'Language')}</span>
                  </span>
                  <span className="text-xs font-medium text-slate-400">
                    {currentLang === 'hi' ? 'हिन्दी' : currentLang === 'gu' ? 'ગુજરાતી' : 'English (IN)'}
                  </span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                {(user?.role === 'HOTEL_OWNER' || user?.role === 'ADMIN') && (
                  <Link
                    to="/owner/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Building2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                    <span>{t('owner_portal', 'Hotel Owner Portal')}</span>
                  </Link>
                )}
                {(user?.isStaff || user?.role === 'STAFF' || user?.role === 'HOTEL_STAFF') && (
                  <Link
                    to="/staff/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Building2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                    <span>Hotel Staff Desk</span>
                  </Link>
                )}
                {isAdminPortalAllowed() && isAdmin && (
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#8B63B5] shrink-0" />
                    <span>{t('admin_portal', 'Admin Portal')}</span>
                  </Link>
                )}

                <div className="my-1 border-t border-slate-100" />

                <Link
                  to="/support-tickets"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Sparkles className="w-4 h-4 text-[#8B63B5] shrink-0" />
                  <span>{t('help_support', 'Help & Support')}</span>
                </Link>
                <Link
                  to="/about-us"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Compass className="w-4 h-4 text-slate-600 shrink-0" />
                  <span>{t('about_goonstay', 'About GoOnStay')}</span>
                </Link>

                <div className="my-1 border-t border-slate-100" />

                <button
                  onClick={() => {
                    handleLogout();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 text-left px-3 py-2 rounded-lg text-sm text-[#8B63B5] font-bold hover:bg-[#F4EFFA] cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{t('sign_out', 'Sign Out')}</span>
                </button>
              </>
            ) : (
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  to="/"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Stays
                </Link>
                <Link
                  to="/search"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Explore Hotels
                </Link>
                <Link
                  to="/offers"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Offers
                </Link>
                <Link
                  to="/become-host"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-[#8B63B5] hover:bg-[#F4EFFA]"
                >
                  Become a Host (List Property)
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="w-full py-2.5 text-center rounded-xl bg-slate-100 text-sm font-bold text-slate-900"
                >
                  {t('sign_in', 'Sign In')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="btn-teal w-full text-center py-2.5 text-sm"
                >
                  {t('register')}
                </Link>
              </div>
            )}
            </div>
          </div>,
          document.body
        )}
      </div>

      {/* AIRBNB-STYLE LANGUAGE & REGION MODAL (RENDERED VIA PORTAL TO BODY) */}
      {langModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setLangModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lang-modal-heading"
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[85vh] my-auto animate-in zoom-in-95 duration-200"
          >

            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-6" role="tablist" aria-label="Settings selection">
                <button
                  id="lang-modal-heading"
                  role="tab"
                  aria-selected={activeLangTab === 'language'}
                  onClick={() => setActiveLangTab('language')}
                  className={`text-sm font-extrabold pb-1 transition-all border-b-2 cursor-pointer ${activeLangTab === 'language'
                      ? 'text-slate-900 border-slate-900'
                      : 'text-slate-400 border-transparent hover:text-slate-700'
                    }`}
                >
                  Language and region
                </button>
                <button
                  role="tab"
                  aria-selected={activeLangTab === 'currency'}
                  onClick={() => setActiveLangTab('currency')}
                  className={`text-sm font-extrabold pb-1 transition-all border-b-2 cursor-pointer ${activeLangTab === 'currency'
                      ? 'text-slate-900 border-slate-900'
                      : 'text-slate-400 border-transparent hover:text-slate-700'
                    }`}
                >
                  Currency
                </button>
              </div>

              <button
                onClick={() => setLangModalOpen(false)}
                aria-label="Close language and currency settings"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto flex-1">
              {activeLangTab === 'language' ? (
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4">
                    Suggested languages & regions
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {languagesList.map((lang) => {
                      const isSelected = currentLang === lang.id.split('-')[0];
                      return (
                        <div
                          key={lang.id}
                          onClick={() => {
                            changeLanguage(lang.id);
                            setLangModalOpen(false);
                          }}
                          className={`p-3.5 rounded-2xl cursor-pointer transition-all border ${isSelected
                              ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                              : 'border-slate-200/80 hover:bg-slate-50 text-slate-800'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                              {lang.name}
                            </span>
                            {isSelected && <Check className="w-4 h-4 text-[#A47FD0]" />}
                          </div>
                          <p className={`text-[11px] font-medium mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                            {lang.native} • {lang.region}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4">
                    Choose a currency
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {currenciesList.map((curr) => {
                      const isSelected = currentCurrency === curr.code;
                      return (
                        <div
                          key={curr.code}
                          onClick={() => {
                            changeCurrency(curr.code);
                            setLangModalOpen(false);
                          }}
                          className={`p-3.5 rounded-2xl cursor-pointer transition-all border ${isSelected
                              ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                              : 'border-slate-200/80 hover:bg-slate-50 text-slate-800'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                              {curr.name}
                            </span>
                            {isSelected && <Check className="w-4 h-4 text-[#A47FD0]" />}
                          </div>
                          <p className={`text-[11px] font-mono mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                            {curr.code} – {curr.symbol}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>,
        document.body
      )}
    </nav>
  );
};

export default Navbar;
