import React, { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../utils/urlManager';
import {
  MapPin, Star, Calendar, Users, BedDouble, Utensils, CheckCircle2,
  ShieldCheck, Clock, FileText, ArrowLeft, Building2, Heart, Sparkles,
  Camera, X, ChevronLeft, ChevronRight, Image as ImageIcon
} from 'lucide-react';
import api from '../services/api';
import { hotelService, reviewService, wishlistService, roomService } from '../services';
import { isHotelActive } from '../utils/hotelFilter';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import GoOnStayLoader from '../components/GoOnStayLoader';

const getRatingLabel = (rating) => {
  const num = parseFloat(rating);
  if (isNaN(num)) return 'Newly Listed';
  if (num >= 4.7) return 'Exceptional';
  if (num >= 4.5) return 'Superb';
  if (num >= 4.0) return 'Very Good';
  if (num >= 3.5) return 'Good';
  return 'Rated';
};

const HotelDetails = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast, user } = useAuth();
  const { t } = useLanguage();

  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());
  const incomingState = location.state || {};

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roomsLoading, setRoomsLoading] = useState(true);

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

  const todayStr = getTodayStr();
  const rawParamCheckIn = incomingState.checkIn || incomingState.check_in || extractedUrlParams.check_in || todayStr;
  const checkIn = rawParamCheckIn < todayStr ? todayStr : rawParamCheckIn;
  const rawParamCheckOut = incomingState.checkOut || incomingState.check_out || extractedUrlParams.check_out || getTomorrowStr(checkIn, 1);
  const checkOut = rawParamCheckOut <= checkIn ? getTomorrowStr(checkIn, 1) : rawParamCheckOut;
  const initialRooms = parseInt(incomingState.rooms || extractedUrlParams.rooms || '1', 10);
  const numGuests = parseInt(incomingState.guests || extractedUrlParams.guests || '2', 10);

  const [selectedCheckIn, setSelectedCheckIn] = useState(checkIn);
  const [selectedCheckOut, setSelectedCheckOut] = useState(checkOut);
  const [selectedRooms, setSelectedRooms] = useState(initialRooms);
  const numRooms = selectedRooms;

  const handleSelectedCheckInChange = (newVal) => {
    const today = getTodayStr();
    const validIn = !newVal || newVal < today ? today : newVal;
    setSelectedCheckIn(validIn);
    if (!selectedCheckOut || selectedCheckOut <= validIn) {
      setSelectedCheckOut(getTomorrowStr(validIn, 1));
    }
  };

  const handleSelectedCheckOutChange = (newVal) => {
    const minOut = getTomorrowStr(selectedCheckIn, 1);
    if (!newVal || newVal <= selectedCheckIn) {
      setSelectedCheckOut(minOut);
    } else {
      setSelectedCheckOut(newVal);
    }
  };

  const [selectedImage, setSelectedImage] = useState(null);
  const [reviews, setReviews] = useState([]);

  // Room Lightbox Modal State
  const [activeRoomModal, setActiveRoomModal] = useState(null);
  const [activeRoomImgIdx, setActiveRoomImgIdx] = useState(0);

  // Wishlist State
  const [isSavedWishlist, setIsSavedWishlist] = useState(false);

  useEffect(() => {
    if (user?.id && id) {
      checkWishlistStatus();
    } else {
      setIsSavedWishlist(false);
    }
  }, [user?.id, id]);

  const checkWishlistStatus = async () => {
    try {
      const data = await wishlistService.getWishlist();
      const list = data?.results || (Array.isArray(data) ? data : []);
      const isSaved = list.some((item) => (typeof item === 'object' && item !== null ? item.hotel === parseInt(id) : item === parseInt(id)));
      setIsSavedWishlist(isSaved);
    } catch (err) {
      console.error('Failed to check wishlist status:', err);
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      showToast('Please sign in as a Customer to save hotels to your wishlist.', 'info');
      navigate('/login');
      return;
    }
    try {
      const data = await wishlistService.toggleWishlist(id);
      if (data.is_favorited) {
        setIsSavedWishlist(true);
        showToast(`Saved "${hotel?.name}" to your wishlist! ❤️`);
      } else {
        setIsSavedWishlist(false);
        showToast(`Removed "${hotel?.name}" from your wishlist.`);
      }
    } catch (err) {
      showToast('Failed to update wishlist.', 'error');
    }
  };

  useEffect(() => {
    fetchHotelDetails();
    fetchHotelReviews();
  }, [id]);

  const searchParamsString = searchParams.toString();

  useEffect(() => {
    fetchAvailableRooms();
  }, [id, searchParamsString]);

  useEffect(() => {
    const handleRefreshAvailability = () => {
      if (id && document.visibilityState !== 'hidden') {
        fetchAvailableRooms();
      }
    };
    window.addEventListener('focus', handleRefreshAvailability);
    window.addEventListener('room:availability_refreshed', handleRefreshAvailability);
    return () => {
      window.removeEventListener('focus', handleRefreshAvailability);
      window.removeEventListener('room:availability_refreshed', handleRefreshAvailability);
    };
  }, [id, searchParamsString]);

  const saveRecentlyViewed = (hotelData) => {
    try {
      if (!hotelData || !hotelData.id || !hotelData.name) {
        return;
      }
      const rawName = String(hotelData.name).trim();
      if (!rawName || rawName.toLowerCase().includes('test') || rawName.toLowerCase().includes('dummy')) {
        return; // Skip invalid or test hotels
      }

      let existing = [];
      try {
        const raw = localStorage.getItem('bmr_recently_viewed');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            existing = parsed.filter(item => (
              item &&
              item.id != null &&
              typeof item.name === 'string' &&
              item.name.trim().length > 0 &&
              !item.name.toLowerCase().includes('test') &&
              !item.name.toLowerCase().includes('dummy')
            ));
          }
        }
      } catch (parseErr) {
        console.warn('Recovered from corrupted recently viewed storage:', parseErr);
        existing = [];
      }

      const filtered = existing.filter(item => String(item.id) !== String(hotelData.id));
      const itemToSave = {
        id: hotelData.id,
        name: rawName,
        city: String(hotelData.city || 'India').trim(),
        image: hotelData.primary_image || hotelData.cover_image || (hotelData.images && (hotelData.images[0]?.display_url || hotelData.images[0]?.image_url)) || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80',
        starting_price: parseFloat(hotelData.starting_price || hotelData.price_per_night || 2500),
        guest_rating: parseFloat(hotelData.guest_rating || hotelData.star_rating || 4.8),
        status: hotelData.status || 'APPROVED',
        is_approved: hotelData.is_approved !== false,
        is_active: true,
        is_deleted: false,
        viewedAt: new Date().toISOString()
      };

      const updated = [itemToSave, ...filtered].slice(0, 8);
      localStorage.setItem('bmr_recently_viewed', JSON.stringify(updated));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('recently_viewed_updated'));
      }
    } catch (err) {
      console.warn('Failed to sanitize/save recently viewed stay:', err);
    }
  };

  const fetchHotelDetails = async () => {
    try {
      const data = await hotelService.getHotelById(id);
      if (!data || !isHotelActive(data)) {
        setHotel(null);
        try {
          const raw = localStorage.getItem('bmr_recently_viewed');
          if (raw) {
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
              localStorage.setItem('bmr_recently_viewed', JSON.stringify(list.filter(h => String(h.id) !== String(id))));
            }
          }
        } catch (e) {}
        return;
      }
      setHotel(data);
      saveRecentlyViewed(data);
      if (data.images && data.images.length > 0) {
        setSelectedImage(data.images[0].display_url || data.images[0].image_url);
      }
    } catch (err) {
      console.error('Failed to load hotel details:', err);
      setHotel(null);
      showToast('Hotel details not found or property unlisted.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchHotelReviews = async () => {
    try {
      const data = await reviewService.getHotelReviews(id);
      setReviews(data.results || data);
    } catch (err) {
      console.error('Failed to load hotel reviews:', err);
    }
  };

  const fetchAvailableRooms = async (targetIn = selectedCheckIn || checkIn, targetOut = selectedCheckOut || checkOut) => {
    setRoomsLoading(true);
    try {
      // 1. Fetch all room categories for this hotel using the user's selected dates
      const res = await api.get(
        `/rooms/by-hotel/${id}/?check_in=${targetIn}&check_out=${targetOut}`
      );
      let rawRooms = res.data?.results || (Array.isArray(res.data) ? res.data : []);

      // Support multi-page pagination if hotel has many room categories
      let nextUrl = res.data?.next;
      while (nextUrl) {
        try {
          const nextRes = await api.get(nextUrl);
          const nextList = nextRes.data?.results || (Array.isArray(nextRes.data) ? nextRes.data : []);
          rawRooms = [...rawRooms, ...nextList];
          nextUrl = nextRes.data?.next;
        } catch (pageErr) {
          console.warn('Pagination loading interrupted:', pageErr);
          break;
        }
      }

      // 2. Concurrently check date-specific availability and physical room units for each room
      const enrichedRooms = await Promise.all(
        rawRooms.map(async (room) => {
          try {
            const availRes = await roomService.checkAvailability({
              room_id: room.id,
              check_in: targetIn,
              check_out: targetOut,
              rooms: 1,
            });

            const availRoomNumbers = availRes?.room_numbers || [];
            const availableUnits = availRoomNumbers.length > 0
              ? availRoomNumbers.filter((r) => r.is_available).length
              : Math.max(room.available_count ?? 1, (room.all_room_numbers || []).length);

            const physicalUnitCount = (room.all_room_numbers || []).length || availRoomNumbers.length;
            const totalUnits = physicalUnitCount > 0
              ? physicalUnitCount
              : Math.max(room.total_rooms || 0, 1);

            return {
              ...room,
              available_units_count: availableUnits,
              total_units_count: totalUnits,
              is_available: availableUnits >= numRooms,
              room_numbers_status: availRoomNumbers,
            };
          } catch (availErr) {
            console.warn(`Availability check error for room ${room.id}:`, availErr);
            const totalUnits = Math.max(room.total_rooms || 0, (room.all_room_numbers || []).length, 1);
            const fallbackAvailable = Math.max(room.available_count ?? totalUnits, 1);
            return {
              ...room,
              available_units_count: fallbackAvailable,
              total_units_count: totalUnits,
              is_available: fallbackAvailable >= numRooms,
            };
          }
        })
      );

      setRooms(enrichedRooms);
    } catch (err) {
      console.error('Failed to load rooms:', err);
      setRooms([]);
    } finally {
      setRoomsLoading(false);
    }
  };

  const handleDateUpdate = (e) => {
    e.preventDefault();
    const today = getTodayStr();
    const validIn = selectedCheckIn && selectedCheckIn >= today ? selectedCheckIn : today;
    const validOut = selectedCheckOut && selectedCheckOut > validIn ? selectedCheckOut : getTomorrowStr(validIn, 1);
    setSelectedCheckIn(validIn);
    setSelectedCheckOut(validOut);
    fetchAvailableRooms(validIn, validOut);
  };

  const handleBookRoom = (room) => {
    if (!user) {
      showToast('Please sign in as a Customer to proceed with room booking.', 'info');
      navigate('/login');
      return;
    }
    if (user.role !== 'CUSTOMER') {
      showToast('Only Customer accounts can book rooms. Hotel Owners & Admins manage properties.', 'error');
      return;
    }
    const availableCount = room.available_units_count ?? (room.all_room_numbers?.length || room.total_rooms || 1);
    if (availableCount < numRooms) {
      showToast(
        `Only ${availableCount} room(s) available for selected dates. Cannot book ${numRooms} rooms.`,
        'error'
      );
      return;
    }
    const today = getTodayStr();
    const chosenIn = selectedCheckIn || checkIn;
    const chosenOut = selectedCheckOut || checkOut;
    const validIn = chosenIn && chosenIn >= today ? chosenIn : today;
    const validOut = chosenOut && chosenOut > validIn ? chosenOut : getTomorrowStr(validIn, 1);
    navigate(`/booking/${room.id}`, {
      state: {
        hotel_id: id,
        room_id: room.id.toString(),
        check_in: validIn,
        check_out: validOut,
        rooms: selectedRooms || numRooms,
        guests: numGuests,
        hotel,
        room
      }
    });
  };

  // Next / Previous Hotel Property Image Navigation
  const hotelImages = hotel?.images || [];
  const activeHotelImgIndex = hotelImages.findIndex(
    (img) => (img.display_url || img.image_url) === selectedImage
  );

  const handlePrevHotelImage = () => {
    if (!hotelImages || hotelImages.length <= 1) return;
    const newIndex = activeHotelImgIndex > 0 ? activeHotelImgIndex - 1 : hotelImages.length - 1;
    setSelectedImage(hotelImages[newIndex].display_url || hotelImages[newIndex].image_url);
  };

  const handleNextHotelImage = () => {
    if (!hotelImages || hotelImages.length <= 1) return;
    const newIndex = activeHotelImgIndex < hotelImages.length - 1 ? activeHotelImgIndex + 1 : 0;
    setSelectedImage(hotelImages[newIndex].display_url || hotelImages[newIndex].image_url);
  };

  const openRoomModal = (room) => {
    setActiveRoomModal(room);
    setActiveRoomImgIdx(0);
  };

  const closeRoomModal = () => {
    setActiveRoomModal(null);
    setActiveRoomImgIdx(0);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eaf3f9] text-slate-900">
        <GoOnStayLoader variant="inline" size="lg" />
      </div>
    );
  }

  if (!hotel || !isHotelActive(hotel)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eaf3f9] text-slate-900 p-6">
        <div className="card-white p-8 max-w-md text-center">
          <div className="w-12 h-12 bg-[#F4EFFA] text-[#8B63B5] rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[#E4D7F5]">
            <Building2 className="w-6 h-6 text-[#8B63B5]" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Property No Longer Available</h2>
          <p className="text-xs text-slate-500 mt-2 mb-6">
            This hotel property has been unlisted or decommissioned. All existing bookings and confirmation records remain securely preserved in your account.
          </p>
          <button onClick={() => navigate('/search')} className="btn-teal text-xs py-2.5 px-6 font-extrabold">
            Back to Search
          </button>
        </div>
      </div>
    );
  }

  const maxAvailableHotelRooms = (rooms || []).reduce((max, r) => {
    const avail = r.available_units_count ?? r.total_units_count ?? (r.all_room_numbers || []).length ?? 0;
    return Math.max(max, Number(avail) || 0);
  }, 0);
  const maxSelectableRooms = maxAvailableHotelRooms > 0 ? maxAvailableHotelRooms : 1;

  return (
    <div className="bg-[#eaf3f9] text-slate-900 min-h-screen pb-16 overflow-x-clip">

      {/* Top Breadcrumb Header */}
      <div className="bg-[#F4EFFA]/90 backdrop-blur-md border-b border-[#E4D7F5] py-3 sm:py-4 px-3 sm:px-6 lg:px-8">
        <div className="max-w-[1480px] mx-auto flex items-center justify-between gap-3">
          <button
            onClick={() => navigate(-1)}
            className="text-xs font-extrabold text-slate-700 hover:text-[#8B63B5] flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B63B5] shrink-0" />
            <span className="hidden sm:inline">{t('back_to_search')}</span>
            <span className="sm:hidden font-extrabold">Back</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-white text-[#8B63B5] border border-[#E4D7F5] hidden md:inline-flex">{hotel.star_rating || 5} Star Luxury</span>
            {hotel.reviews_count > 0 && hotel.guest_rating && (
              <span className="text-xs font-extrabold text-slate-800 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200 hidden sm:inline-flex items-center gap-1.5 shadow-2xs">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-black text-slate-900">{Number(hotel.guest_rating).toFixed(1)} / 5.0</span>
                <span className="text-slate-500 font-semibold">• {getRatingLabel(hotel.guest_rating)} ({hotel.reviews_count} {hotel.reviews_count === 1 ? 'review' : 'reviews'})</span>
              </span>
            )}

            {/* Save to Wishlist Button */}
            <button
              type="button"
              onClick={handleToggleWishlist}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full border text-xs font-black flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer shrink-0 ${isSavedWishlist
                ? 'bg-[#F4EFFA] border-[#E4D7F5] text-[#8B63B5] font-black'
                : 'bg-white border-slate-200 text-slate-700 hover:text-[#8B63B5] hover:border-[#E4D7F5]'
                }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isSavedWishlist ? 'fill-rose-600 text-[#8B63B5]' : ''}`} />
              <span className="hidden sm:inline">{isSavedWishlist ? t('saved_in_wishlist') : t('save_to_wishlist')}</span>
              <span className="sm:hidden">{isSavedWishlist ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6 sm:space-y-8">

        {/* Hotel Main Header Title */}
        <div className="space-y-2">
          {/* Mobile badges row displayed above title on small screens */}
          <div className="flex flex-wrap items-center gap-2 sm:hidden">
            <span className="badge badge-customer text-[10.5px] py-0.5 px-2.5">{hotel.star_rating || 5} Star Luxury</span>
            {hotel.reviews_count > 0 && hotel.guest_rating && (
              <span className="text-[11px] font-extrabold text-slate-800 bg-white px-2.5 py-0.5 rounded-full border border-slate-200 inline-flex items-center gap-1 shadow-2xs">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-black text-slate-900">{Number(hotel.guest_rating).toFixed(1)}</span>
                <span className="text-slate-500 font-medium">({hotel.reviews_count})</span>
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-2xl md:text-4xl font-black text-slate-900 leading-tight">{t(hotel.name)}</h1>
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#8B63B5] shrink-0" />
            {hotel.address ? t(hotel.address) : ''}{hotel.city ? `, ${t(hotel.city)}` : ''}{hotel.state ? `, ${t(hotel.state)}` : ''}{hotel.zip_code ? ` ${hotel.zip_code}` : ''}
          </p>
        </div>

        {/* GALLERY GRID (HOTEL PROPERTY PHOTOS WITH ARROW CONTROLS & COMPACT THUMBNAILS) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#8B63B5]" /> Property Overview & Exterior Photos
            </h2>
            <span className="text-xs text-slate-500 font-bold">
              {hotelImages.length} Property Photos
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

            {/* MAIN SELECTED PHOTO WITH PREV / NEXT ARROWS */}
            <div className="lg:col-span-8 h-52 sm:h-72 md:h-[450px] rounded-2xl md:rounded-3xl overflow-hidden bg-slate-900 shadow-md relative group">
              <img
                src={selectedImage || hotel.primary_image}
                alt={hotel.name}
                className="w-full h-full object-cover transition-all duration-300"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60 pointer-events-none" />

              {/* Photo Counter Overlay Badge */}
              {hotelImages.length > 0 && (
                <div className="absolute bottom-4 left-4 bg-slate-900/85 backdrop-blur-md text-white px-3.5 py-1.5 rounded-xl text-xs font-black border border-white/20 shadow-md flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#A47FD0]" />
                  <span>{t('photo')} {activeHotelImgIndex >= 0 ? activeHotelImgIndex + 1 : 1} {t('of')} {hotelImages.length}</span>
                </div>
              )}

              {/* LEFT NAVIGATION ARROW BUTTON */}
              {hotelImages.length > 1 && (
                <button
                  type="button"
                  onClick={handlePrevHotelImage}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-900/80 hover:bg-[#8B63B5] text-white flex items-center justify-center transition-all shadow-xl hover:scale-110 active:scale-95 border border-white/20 cursor-pointer"
                  title="Previous Photo"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                </button>
              )}

              {/* RIGHT NAVIGATION ARROW BUTTON */}
              {hotelImages.length > 1 && (
                <button
                  type="button"
                  onClick={handleNextHotelImage}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-900/80 hover:bg-[#8B63B5] text-white flex items-center justify-center transition-all shadow-xl hover:scale-110 active:scale-95 border border-white/20 cursor-pointer"
                  title="Next Photo"
                  aria-label="Next photo"
                >
                  <ChevronRight className="w-6 h-6" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* THUMBNAILS GRID (COMPACT NO-GAP ALIGNMENT) */}
            <div className="lg:col-span-4 grid grid-cols-4 lg:grid-cols-2 gap-2 md:gap-3 content-start max-h-[450px] overflow-y-auto pr-1 scrollbar-thin">
              {hotelImages.map((img, idx) => {
                const imgUrl = img.display_url || img.image_url;
                const isSelected = selectedImage === imgUrl;
                return (
                  <button
                    type="button"
                    key={img.id || idx}
                    onClick={() => setSelectedImage(imgUrl)}
                    aria-label={`Select photo ${idx + 1} of ${hotelImages.length}`}
                    aria-pressed={isSelected}
                    className={`h-28 sm:h-32 rounded-2xl overflow-hidden cursor-pointer border-2 transition-all relative p-0 text-left ${isSelected
                      ? 'border-[#8B63B5] ring-4 ring-[#8B63B5]/30 scale-[1.02] shadow-md opacity-100'
                      : 'border-transparent opacity-75 hover:opacity-100 hover:scale-[1.01]'
                      }`}
                  >
                    <img src={imgUrl} alt={img.caption || hotel.name} className="w-full h-full object-cover" />
                    {isSelected && (
                      <div className="absolute inset-0 border-2 border-[#8B63B5] rounded-2xl pointer-events-none" />
                    )}
                  </button>
                );
              })}
            </div>

          </div>
        </div>

        {/* Date & Guest Availability Filter Bar */}
        <div className="card-white p-3.5 md:p-6 border border-[#F4EFFA] shadow-md">
          <form onSubmit={handleDateUpdate} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">

            <div
              className="sm:col-span-4 cursor-pointer"
              onClick={() => {
                const el = document.getElementById('hotel_details_checkin');
                if (el && el.showPicker) {
                  try { el.showPicker(); } catch (e) { }
                }
              }}
            >
              <label htmlFor="hotel_details_checkin" className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-1 cursor-pointer">
                <Calendar className="w-3.5 h-3.5 text-[#8B63B5]" /> {t('check_in')}
              </label>
              <input
                id="hotel_details_checkin"
                type="date"
                required
                min={getTodayStr()}
                value={selectedCheckIn}
                onClick={(e) => {
                  try { e.target.showPicker(); } catch (err) { }
                }}
                onFocus={(e) => {
                  try { e.target.showPicker(); } catch (err) { }
                }}
                onChange={(e) => handleSelectedCheckInChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-extrabold outline-none focus:border-[#8B63B5] cursor-pointer"
              />
            </div>

            <div
              className="sm:col-span-4 cursor-pointer"
              onClick={() => {
                const el = document.getElementById('hotel_details_checkout');
                if (el && el.showPicker) {
                  try { el.showPicker(); } catch (e) { }
                }
              }}
            >
              <label htmlFor="hotel_details_checkout" className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-1 cursor-pointer">
                <Calendar className="w-3.5 h-3.5 text-[#8B63B5]" /> {t('check_out')}
              </label>
              <input
                id="hotel_details_checkout"
                type="date"
                required
                min={getTomorrowStr(selectedCheckIn, 1)}
                value={selectedCheckOut}
                onClick={(e) => {
                  try { e.target.showPicker(); } catch (err) { }
                }}
                onFocus={(e) => {
                  try { e.target.showPicker(); } catch (err) { }
                }}
                onChange={(e) => handleSelectedCheckOutChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-extrabold outline-none focus:border-[#8B63B5] cursor-pointer"
              />
            </div>

            <div className="sm:col-span-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
              <div className="flex-1">
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5 text-[#8B63B5]" /> {t('rooms')}
                </label>
                <select
                  value={selectedRooms}
                  onChange={(e) => setSelectedRooms(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-extrabold outline-none focus:border-[#8B63B5]"
                >
                  {Array.from({ length: maxSelectableRooms }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Room' : 'Rooms'}
                    </option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn-teal w-full sm:w-auto py-2.5 px-5 text-xs font-extrabold uppercase justify-center text-center">
                {t('check_dates')}
              </button>
            </div>

          </form>
        </div>

        {/* Hotel Details & Available Rooms Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

          {/* Main Column: Available Rooms */}
          <div className="lg:col-span-8 space-y-6">
            {roomsLoading ? (
              <div className="text-center py-12 card-white">
                <div className="w-8 h-8 border-4 border-[#8B63B5] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-xs font-bold text-slate-500">Checking room date-overlap availability...</p>
              </div>
            ) : rooms.length === 0 ? (
              <div className="card-white p-8 text-center space-y-3">
                <BedDouble className="w-10 h-10 text-[#8B63B5] mx-auto opacity-50" />
                <h3 className="text-base font-black text-slate-900">{t('no_rooms_available')}</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {t('no_rooms_desc')}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {rooms.every((r) => (r.available_units_count !== undefined && r.available_units_count !== null ? r.available_units_count < numRooms : !r.is_available)) && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-3">
                    <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                    <div className="text-xs">
                      <p className="font-extrabold">
                        Requested {numRooms} {numRooms === 1 ? 'room' : 'rooms'} exceed available inventory for the selected dates.
                      </p>
                      <p className="font-medium text-amber-700 mt-0.5">
                        Please review available room units below, reduce the room quantity, or select different dates.
                      </p>
                    </div>
                  </div>
                )}
                {rooms.map((room) => {
                  const roomImgList = room.images || [];
                  const roomPrimaryImg = room.primary_image || (roomImgList[0]?.display_url) || 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=800&q=80';

                  return (
                    <div key={room.id} className="card-white p-4 sm:p-5 border border-slate-200 hover:shadow-md transition-shadow">

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">

                        {/* ROOM CATEGORY PHOTO THUMBNAIL (Fixed Compact Height) */}
                        <div className="md:col-span-4 relative group rounded-2xl overflow-hidden bg-slate-100 h-44 sm:h-44 border border-slate-200 shrink-0">
                          <img
                            src={roomPrimaryImg}
                            alt={room.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 cursor-pointer"
                            onClick={() => openRoomModal(room)}
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80 pointer-events-none" />

                          {/* Room Photos Counter Badge */}
                          <button
                            type="button"
                            onClick={() => openRoomModal(room)}
                            className="absolute bottom-2.5 right-2.5 bg-slate-900/90 hover:bg-slate-900 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-xl flex items-center gap-1 shadow-md border border-white/20 transition-transform active:scale-95 cursor-pointer"
                          >
                            <Camera className="w-3 h-3 text-[#A47FD0]" />
                            <span>{roomImgList.length > 0 ? `${roomImgList.length} Photos` : 'View Photos'}</span>
                          </button>
                        </div>

                        {/* ROOM DETAILS CONTENT */}
                        <div className="md:col-span-8 space-y-2.5 flex flex-col justify-between">
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <h3 className="text-base font-black text-slate-900">{t(room.title)}</h3>
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]">
                                  {t(room.room_type)}
                                </span>
                              </div>
                            </div>
                            <p className="text-xs font-bold text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>{t(room.bed_type)}</span> • <span>{room.capacity_adults} Adults, {room.capacity_children} Kids</span>
                            </p>
                          </div>

                          {/* Room Badges & Amenities */}
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {/* Real-time Room Availability Badge */}
                            <span
                              className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md text-[11px] border ${
                                room.is_available
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : room.available_units_count > 0
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-[#F4EFFA] text-rose-800 border-[#E4D7F5]'
                              }`}
                            >
                              {room.is_available ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>{room.available_units_count} of {room.total_units_count} Available</span>
                                </>
                              ) : room.available_units_count > 0 ? (
                                <>
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>Only {room.available_units_count} of {room.total_units_count} Available (Requested {numRooms})</span>
                                </>
                              ) : (
                                <>
                                  <X className="w-3 h-3 text-[#8B63B5]" />
                                  <span>Fully Booked for Selected Dates</span>
                                </>
                              )}
                            </span>

                            {room.breakfast_included && (
                              <span className="inline-flex items-center gap-1 text-[#764EA0] font-bold bg-[#F4EFFA] px-2 py-0.5 rounded-md border border-[#E4D7F5] text-[11px]">
                                <Utensils className="w-3 h-3" /> {t('breakfast_included')}
                              </span>
                            )}

                            {room.free_cancellation && (
                              <span className="inline-flex items-center gap-1 text-[#764EA0] font-bold bg-[#F4EFFA] px-2 py-0.5 rounded-md border border-[#E4D7F5] text-[11px]">
                                <CheckCircle2 className="w-3 h-3" /> {t('free_cancellation')}
                              </span>
                            )}

                            {room.all_room_numbers && room.all_room_numbers.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-slate-700 font-mono font-bold bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 text-[10px]">
                                Units: {room.all_room_numbers.join(', ')}
                              </span>
                            )}
                          </div>

                          {/* Description */}
                          {room.description && (
                            <p className="text-xs text-slate-600 leading-relaxed line-clamp-1">
                              {t(room.description)}
                            </p>
                          )}

                          {/* Price & Book Button Footer */}
                          <div className="mt-auto pt-3 border-t border-slate-100 flex items-end justify-between gap-3">
                            <div>
                              <div className="text-lg font-black text-[#8B63B5]">₹{room.price_per_night}</div>
                              <p className="text-[9px] text-slate-400 font-bold uppercase">{t('per_night_taxes')}</p>
                            </div>

                            {user && user.role !== 'CUSTOMER' ? (
                              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                                {t('customer_role_needed')}
                              </span>
                            ) : room.available_units_count === 0 ? (
                              <button
                                disabled
                                className="py-2 px-5 text-xs uppercase tracking-wider font-extrabold rounded-xl bg-slate-200 text-slate-500 cursor-not-allowed"
                              >
                                {t('sold_out') || 'Sold Out'}
                              </button>
                            ) : (room.available_units_count !== undefined && room.available_units_count !== null ? room.available_units_count < numRooms : !room.is_available) ? (
                              <button
                                onClick={() => showToast(`Only ${room.available_units_count} room(s) available for selected dates (You requested ${numRooms}). Please select ${room.available_units_count} or fewer rooms.`, 'error')}
                                className="py-2 px-4 text-xs uppercase tracking-wider font-extrabold rounded-xl bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 cursor-pointer shadow-xs"
                                title={`Only ${room.available_units_count} room(s) available for these dates`}
                              >
                                Only {room.available_units_count} Available
                              </button>
                            ) : (
                              <button
                                onClick={() => handleBookRoom(room)}
                                className="btn-teal mt-1 py-2 px-5 text-xs uppercase tracking-wider font-extrabold shadow-md shadow-[#8B63B5]/20 cursor-pointer"
                              >
                                {t('book_room')}
                              </button>
                            )}
                          </div>

                        </div>

                      </div>

                    </div>
                  );
                })}
              </div>
            )}

            {/* CUSTOMER REVIEWS & RATINGS SECTION */}
            <div className="card-white p-3.5 md:p-6 space-y-4 md:space-y-6 border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Star className="w-5 h-5 fill-amber-400 text-amber-400" /> {t('guest_ratings_reviews')}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">{t('real_time_ratings')}</p>
                </div>

                <div className="flex items-center gap-3 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <Star className="w-5 h-5 fill-amber-400 text-amber-400 shrink-0" />
                    <span className="text-2xl font-black text-white leading-none">
                      {hotel.reviews_count > 0 && hotel.guest_rating ? Number(hotel.guest_rating).toFixed(1) : 'New'}
                    </span>
                  </div>
                  <div className="border-l border-slate-700 pl-3 text-left">
                    <span className="text-xs font-extrabold text-amber-300 block leading-tight">
                      {hotel.reviews_count > 0 ? getRatingLabel(hotel.guest_rating) : 'Newly Listed'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium block">
                      {hotel.reviews_count || 0} {t('verified_reviews')}
                    </span>
                  </div>
                </div>
              </div>

              {reviews.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 font-semibold">
                  {t('no_reviews_yet')}
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#8B63B5] text-white font-extrabold text-xs flex items-center justify-center">
                            {(rev.user_name || 'G')[0].toUpperCase()}
                          </div>
                          <div>
                            <span className="text-xs font-black text-slate-900 block">{rev.user_name || 'Verified Guest'}</span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-slate-900 font-extrabold text-xs bg-white px-2.5 py-1 rounded-full border border-slate-200 shadow-2xs">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                          <span>{rev.rating}.0</span>
                          <span className="text-slate-400 font-semibold text-[10px]">/ 5</span>
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-xs text-slate-700 leading-relaxed font-medium pl-9">
                          "{rev.comment}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Right Column: Hotel Amenities & Policies (Sticky alongside room selection) */}
          <div className="lg:col-span-4 relative">
            <div className="lg:sticky lg:top-24 space-y-6 max-h-[calc(100vh-110px)] overflow-y-auto no-scrollbar">

              {/* Amenities Card */}
              <div className="card-white p-3.5 md:p-6 space-y-3 md:space-y-4 border border-slate-200 shadow-xs">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
                  {t('hotel_amenities')}
                </h3>
                <div className="space-y-2.5">
                  {(hotel.amenities || []).map((a) => (
                    <div key={a.id} className="flex items-center gap-2.5 text-xs font-bold text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                      <span>{t(a.name || a)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hotel Policies Card */}
              <div className="card-white p-3.5 md:p-6 space-y-3 md:space-y-4 border border-slate-200 shadow-xs">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
                  {t('hotel_policies')}
                </h3>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-bold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#8B63B5]" /> {t('check_in_time')}
                    </span>
                    <span className="font-black text-slate-900">{hotel.check_in_time}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-bold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#8B63B5]" /> {t('check_out_time')}
                    </span>
                    <span className="font-black text-slate-900">{hotel.check_out_time}</span>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-500 font-bold block mb-1">{t('house_rules')}</span>
                    <p className="text-slate-600 leading-relaxed font-semibold">{hotel.rules ? t(hotel.rules) : ''}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-500 font-bold block mb-1">{t('cancellation_policy')}</span>
                    <p className="text-slate-600 leading-relaxed font-semibold">{hotel.cancellation_policy ? t(hotel.cancellation_policy) : ''}</p>
                  </div>
                </div>
              </div>

            </div>
          </div>

        </div>

      </div>

      {/* ROOM PHOTOS LIGHTBOX MODAL */}
      {activeRoomModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-fadeIn" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
          <div className="relative w-full max-w-4xl bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl space-y-4 p-6">

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 id="room-modal-title" className="text-lg font-black text-white flex items-center gap-2">
                  <BedDouble className="w-5 h-5 text-[#A47FD0]" aria-hidden="true" />
                  {t(activeRoomModal.title)} - {t('room_photos', 'Room Photos')}
                </h3>
                <p className="text-xs text-slate-400 font-medium">
                  {activeRoomModal.images && activeRoomModal.images.length > 0
                    ? `Photo ${activeRoomImgIdx + 1} of ${activeRoomModal.images.length}`
                    : 'Default Room Preview Photo'}
                </p>
              </div>

              <button
                type="button"
                onClick={closeRoomModal}
                className="p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                aria-label="Close room details dialog"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Main Image Display */}
            <div className="relative h-80 sm:h-[420px] rounded-2xl overflow-hidden bg-black flex items-center justify-center border border-slate-800">
              {activeRoomModal.images && activeRoomModal.images.length > 0 ? (
                <img
                  src={activeRoomModal.images[activeRoomImgIdx]?.display_url || activeRoomModal.images[activeRoomImgIdx]?.image_url}
                  alt={activeRoomModal.title}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <img
                  src={activeRoomModal.primary_image || 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=800&q=80'}
                  alt={activeRoomModal.title}
                  className="max-h-full max-w-full object-contain"
                />
              )}

              {/* Prev / Next Navigation Arrows */}
              {activeRoomModal.images && activeRoomModal.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveRoomImgIdx((prev) => (prev > 0 ? prev - 1 : activeRoomModal.images.length - 1))}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 text-white hover:bg-[#8B63B5] transition-colors shadow-lg cursor-pointer"
                    aria-label="Previous room photo"
                  >
                    <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveRoomImgIdx((prev) => (prev < activeRoomModal.images.length - 1 ? prev + 1 : 0))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 text-white hover:bg-[#8B63B5] transition-colors shadow-lg cursor-pointer"
                    aria-label="Next room photo"
                  >
                    <ChevronRight className="w-6 h-6" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails Carousel Footer */}
            {activeRoomModal.images && activeRoomModal.images.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-2 scrollbar-thin">
                {activeRoomModal.images.map((img, idx) => (
                  <button
                    type="button"
                    key={img.id || idx}
                    onClick={() => setActiveRoomImgIdx(idx)}
                    aria-label={`View room photo ${idx + 1}`}
                    aria-pressed={activeRoomImgIdx === idx}
                    className={`shrink-0 w-20 h-16 rounded-xl overflow-hidden border-2 transition-all ${activeRoomImgIdx === idx
                      ? 'border-[#A47FD0] ring-2 ring-[#A47FD0]/40 scale-105'
                      : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                  >
                    <img src={img.display_url || img.image_url} alt="Room Thumbnail" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
};

export default HotelDetails;
