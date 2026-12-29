import React, { useState, useEffect, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../utils/urlManager';
import {
  Calendar, Users, Building2, Tag,
  User, Mail, Phone, KeyRound, CheckCircle2, Lock, Utensils, Clock, Sparkles, MapPin, Star
} from 'lucide-react';
import api from '../services/api';
import { hotelService, roomService, bookingService, couponService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatDisplayDate } from '../utils/dateUtils';
import { parseApiError } from '../utils/errorHandler';
import FieldError from '../components/FieldError';
import GoOnStayLoader from '../components/GoOnStayLoader';

const BookingPage = () => {
  const { id: routeRoomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const { t } = useLanguage();

  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());
  const incomingState = location.state || {};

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

  const hotelId = incomingState.hotel_id || incomingState.hotelId || incomingState.hotel?.id || extractedUrlParams.hotel_id;
  const roomId = routeRoomId || incomingState.room_id || incomingState.roomId || incomingState.room?.id || extractedUrlParams.room_id;
  const todayStr = getTodayStr();
  const rawCheckIn = incomingState.check_in || incomingState.checkIn || extractedUrlParams.check_in || todayStr;
  const checkIn = rawCheckIn < todayStr ? todayStr : rawCheckIn;
  const rawCheckOut = incomingState.check_out || incomingState.checkOut || extractedUrlParams.check_out || getTomorrowStr(checkIn);
  const checkOut = rawCheckOut <= checkIn ? getTomorrowStr(checkIn) : rawCheckOut;
  const roomsCount = Math.max(1, parseInt(incomingState.rooms || extractedUrlParams.rooms || '1', 10));
  const guestsCount = Math.max(1, parseInt(incomingState.guests || extractedUrlParams.guests || '2', 10));

  const [hotel, setHotel] = useState(null);
  const [room, setRoom] = useState(null);
  const [roomNumbersList, setRoomNumbersList] = useState([]);
  const [selectedRoomNumbers, setSelectedRoomNumbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creatingBooking, setCreatingBooking] = useState(false);

  // Meal Plan Upgrade State
  const [selectedMealPlan, setSelectedMealPlan] = useState('ROOM_ONLY');

  // Estimated Arrival Time State
  const [estimatedArrivalTime, setEstimatedArrivalTime] = useState('12:00 PM - 02:00 PM');

  // Guest Form
  const [guestName, setGuestName] = useState(user?.first_name ? `${user.first_name} ${user.last_name || ''}` : '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone_number || '9876543210');
  const [specialRequests, setSpecialRequests] = useState('');

  // Coupon
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});

  const leftContainerRef = useRef(null);
  const rightContainerRef = useRef(null);
  const [fixedStyle, setFixedStyle] = useState({});

  useEffect(() => {
    const updatePosition = () => {
      if (rightContainerRef.current && window.innerWidth >= 1024) {
        const rect = rightContainerRef.current.getBoundingClientRect();
        // Dynamically align top to be exactly parallel with Stay Summary in leftContainerRef
        let topPx = 112;
        if (leftContainerRef.current) {
          const leftRect = leftContainerRef.current.getBoundingClientRect();
          const computedTop = Math.round(leftRect.top + window.scrollY);
          if (computedTop > 0) {
            topPx = computedTop;
          }
        }
        setFixedStyle({
          position: 'fixed',
          top: `${topPx}px`,
          left: `${rect.left}px`,
          width: `${rect.width}px`,
          zIndex: 30,
        });
      } else {
        setFixedStyle({});
      }
    };

    updatePosition();
    const timer = setTimeout(updatePosition, 100);
    window.addEventListener('resize', updatePosition);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePosition);
    };
  }, [loading, hotel]);

  useEffect(() => {
    fetchAvailableCoupons();
  }, []);

  const fetchAvailableCoupons = async () => {
    try {
      const data = await couponService.getAvailableCoupons();
      setAvailableCoupons(data.results || data || []);
    } catch (err) {
      console.warn('Failed to load available coupons:', err);
    }
  };

  useEffect(() => {
    if (user && user.role !== 'CUSTOMER') {
      showToast('Only Customer accounts can book rooms. Hotel Owners & Admins manage properties.', 'error');
      navigate('/');
      return;
    }
    if (!hotelId || !roomId || hotelId === 'null' || roomId === 'null' || hotelId === 'undefined' || roomId === 'undefined') {
      setLoading(false);
      return;
    }
    fetchBookingDetails();
  }, [hotelId, roomId, user, checkIn, checkOut, roomsCount]);

  useEffect(() => {
    const handleRefreshAvailability = () => {
      if (hotelId && roomId && document.visibilityState !== 'hidden') {
        fetchBookingDetails();
      }
    };
    window.addEventListener('focus', handleRefreshAvailability);
    window.addEventListener('room:availability_refreshed', handleRefreshAvailability);
    return () => {
      window.removeEventListener('focus', handleRefreshAvailability);
      window.removeEventListener('room:availability_refreshed', handleRefreshAvailability);
    };
  }, [hotelId, roomId, checkIn, checkOut, roomsCount]);

  const fetchBookingDetails = async () => {
    if (!hotelId || !roomId || hotelId === 'null' || roomId === 'null' || hotelId === 'undefined' || roomId === 'undefined') {
      setLoading(false);
      return;
    }
    try {
      const [hotelData, roomData, availabilityData] = await Promise.all([
        hotelService.getHotelById(hotelId),
        roomService.getRoomById(roomId),
        roomService.checkAvailability({
          room_id: roomId, check_in: checkIn, check_out: checkOut, rooms: 1
        }).catch(err => {
          console.warn('Check availability failed, fallback to default:', err);
          return null;
        })
      ]);

      setHotel(hotelData);
      setRoom(roomData);

      let allocated = [];
      let availableUnits = [];
      if (availabilityData && availabilityData.room_numbers && Array.isArray(availabilityData.room_numbers)) {
        const numbers = availabilityData.room_numbers;
        setRoomNumbersList(numbers);
        availableUnits = numbers.filter(r => r.is_available).map(r => r.number);
        allocated = availableUnits.slice(0, roomsCount);
      } else if (roomData && Array.isArray(roomData.all_room_numbers) && roomData.all_room_numbers.length > 0) {
        const numbers = roomData.all_room_numbers;
        setRoomNumbersList(numbers.map(n => ({ number: n, is_available: true })));
        availableUnits = numbers;
        allocated = numbers.slice(0, roomsCount);
      } else {
        setRoomNumbersList([]);
      }

      setSelectedRoomNumbers(allocated);

      if (availableUnits.length < roomsCount) {
        showToast(
          `Notice: Only ${availableUnits.length} room(s) available for these dates (Requested: ${roomsCount}).`,
          'error'
        );
      }
    } catch (err) {
      console.error('Failed to load booking info:', err);
      showToast('Failed to load booking details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRoomNumber = (num) => {
    if (selectedRoomNumbers.includes(num)) {
      setSelectedRoomNumbers(selectedRoomNumbers.filter(n => n !== num));
    } else {
      if (roomsCount === 1) {
        setSelectedRoomNumbers([num]);
      } else {
        if (selectedRoomNumbers.length < roomsCount) {
          setSelectedRoomNumbers([...selectedRoomNumbers, num]);
        } else {
          setSelectedRoomNumbers([...selectedRoomNumbers.slice(1), num]);
          showToast(`Selected room ${num} (Replaced oldest selection).`, 'info');
        }
      }
    }
  };

  // Meal Plan Pricing Dictionary
  const mealPrices = {
    ROOM_ONLY: 0,
    BREAKFAST: 350,
    HALF_BOARD: 850,
    FULL_BOARD: 1400,
  };

  // Price Calculations
  const calculateNights = () => {
    const d1 = new Date(checkIn);
    const d2 = new Date(checkOut);
    const diffTime = Math.abs(d2 - d1);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  };

  const nights = calculateNights();
  const roomPrice = room ? parseFloat(room.price_per_night) : 0;
  const mealPricePerNight = mealPrices[selectedMealPlan] || 0;
  
  const roomSubtotal = roomPrice * nights * roomsCount;
  const mealSubtotal = mealPricePerNight * nights * roomsCount;
  const grossSubtotal = roomSubtotal + mealSubtotal;

  const handleApplyCoupon = async (codeToApply) => {
    const targetCode = (typeof codeToApply === 'string' ? codeToApply : couponCode).trim().toUpperCase();
    if (!targetCode) return;
    setCouponLoading(true);
    try {
      const couponData = await couponService.applyCoupon({
        code: targetCode,
        amount: grossSubtotal
      });
      setAppliedCoupon(couponData);
      setCouponCode(targetCode);
      const savedAmount = couponData.discount_amount || ((grossSubtotal * parseFloat(couponData.discount_percentage)) / 100);
      showToast(`🎉 Coupon '${targetCode}' applied! Saved ₹${Math.round(savedAmount)} (${couponData.discount_percentage}% OFF)`, 'success');
    } catch (err) {
      const msg = err.response?.data?.error || 'Invalid or expired coupon code.';
      showToast(msg, 'error');
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    showToast('Coupon removed.', 'info');
  };

  const [priceQuote, setPriceQuote] = useState(null);

  useEffect(() => {
    if (!roomId || !checkIn || !checkOut || checkOut <= checkIn) return;
    let cancelled = false;
    api
      .post('/bookings/price-quote/', {
        room_id: roomId,
        check_in: checkIn,
        check_out: checkOut,
        rooms: roomsCount,
        guests: guestsCount,
        meal_plan: selectedMealPlan,
        coupon_code: appliedCoupon?.code || undefined,
      })
      .then((res) => {
        if (!cancelled && res?.data) {
          setPriceQuote(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) setPriceQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [roomId, checkIn, checkOut, roomsCount, guestsCount, selectedMealPlan, appliedCoupon?.code]);

  const taxes = priceQuote?.gst_amount ?? priceQuote?.tax_amount ?? grossSubtotal * 0.18;
  const discount =
    priceQuote?.discount_amount ??
    (appliedCoupon
      ? appliedCoupon.discount_amount !== undefined
        ? parseFloat(appliedCoupon.discount_amount)
        : Math.min((grossSubtotal * parseFloat(appliedCoupon.discount_percentage)) / 100, parseFloat(appliedCoupon.max_discount_amount || 999999))
      : 0);
  const totalAmount = priceQuote?.total_amount ?? Math.max(0, grossSubtotal + taxes - discount);

  const handleCreatePendingBooking = async (e) => {
    e.preventDefault();
    setFieldErrors({});

    const newErrors = {};
    if (!guestName.trim()) newErrors.guest_name = 'Please enter guest full name.';
    if (!guestEmail.trim()) newErrors.guest_email = 'Please enter email address for booking voucher.';
    if (!guestPhone.trim()) newErrors.guest_phone = 'Please enter mobile number for check-in alerts.';

    if (Object.keys(newErrors).length > 0) {
      setFieldErrors(newErrors);
      showToast('Please fill in all required guest contact details.', 'error');
      return;
    }

    const today = getTodayStr();
    if (checkIn < today) {
      showToast('Check-in date cannot be in the past. Please select today or a future date.', 'error');
      return;
    }
    if (checkOut <= checkIn) {
      showToast('Check-out date must be after check-in date.', 'error');
      return;
    }

    // Validate requested room quantity against actual available inventory
    const availList = (roomNumbersList || []).filter(r => r.is_available).map(r => String(r.number));
    const availableUnitsCount = availList.length > 0
      ? availList.length
      : Math.max(room?.all_room_numbers?.length || 0, room?.total_rooms || 0, 1);

    if (availableUnitsCount < roomsCount) {
      showToast(
        `Only ${availableUnitsCount} room(s) available for selected dates. Cannot book ${roomsCount} rooms.`,
        'error'
      );
      return;
    }

    // Calculate final room number allocations from verified available inventory
    let finalAllocated = Array.from(new Set((selectedRoomNumbers || []).filter(Boolean)));

    // Ensure selected room numbers are valid and available
    if (availList.length > 0) {
      finalAllocated = finalAllocated.filter(num => availList.includes(num));
    }

    // If fewer rooms selected than roomsCount, auto-allocate from available room units
    if (finalAllocated.length < roomsCount) {
      const candidates = availList.length > 0 ? availList : (room?.all_room_numbers || []);
      for (const num of candidates) {
        if (!finalAllocated.includes(String(num))) {
          finalAllocated.push(String(num));
        }
        if (finalAllocated.length >= roomsCount) break;
      }
    }

    // If more rooms selected than current roomsCount, slice down to roomsCount
    if (finalAllocated.length > roomsCount) {
      finalAllocated = finalAllocated.slice(0, roomsCount);
    }

    if (finalAllocated.length < roomsCount) {
      showToast(
        `Unable to allocate ${roomsCount} rooms. Only ${finalAllocated.length} available for these dates.`,
        'error'
      );
      return;
    }

    // Synchronize React state
    setSelectedRoomNumbers(finalAllocated);

    setCreatingBooking(true);
    try {
      const allocatedRoomStr = finalAllocated.join(', ');
      const bookingPayload = {
        hotel: parseInt(hotelId),
        room: parseInt(roomId),
        room_number: allocatedRoomStr,
        check_in: checkIn,
        check_out: checkOut,
        number_of_guests: guestsCount,
        number_of_rooms: roomsCount,
        guest_name: guestName.trim(),
        guest_email: guestEmail.trim(),
        guest_phone: guestPhone.trim(),
        meal_plan: selectedMealPlan,
        estimated_arrival_time: estimatedArrivalTime,
        special_requests: specialRequests,
        discount: discount,
      };

      const createdBooking = await bookingService.createBooking(bookingPayload);

      showToast(`Reservation (${allocatedRoomStr}) initiated. Proceeding to payment...`);
      navigate(`/payment?booking_id=${createdBooking.booking_id}`, {
        state: { bookingId: createdBooking.booking_id, booking: createdBooking }
      });
    } catch (err) {
      console.error('Booking creation error:', err);
      const status = err.response?.status;
      if (status === 409) {
        const msg =
          err.response?.data?.error ||
          err.response?.data?.detail ||
          'This room is currently reserved or held by another guest. Refreshing live availability...';
        showToast(msg, 'error');
        await fetchBookingDetails();
      } else {
        const parsed = parseApiError(err, 'Failed to initiate booking reservation.');
        setFieldErrors(parsed.fieldErrors);
        showToast(parsed.message, 'error');
      }
    } finally {
      setCreatingBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <GoOnStayLoader variant="inline" size="lg" />
      </div>
    );
  }

  if (!hotelId || !roomId || hotelId === 'null' || roomId === 'null' || (!loading && (!hotel || !room))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="card-white p-8 max-w-md text-center space-y-4 border border-slate-200 shadow-xl">
          <Building2 className="w-14 h-14 text-[#8B63B5] mx-auto" />
          <h2 className="text-xl font-black text-slate-900">No Room Selected</h2>
          <p className="text-xs text-slate-500">Please select a hotel room reservation before proceeding to checkout.</p>
          <button onClick={() => navigate('/search')} className="btn-teal text-xs py-3 px-6 w-full font-bold">
            Browse Hotel Rooms
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16 bg-gradient-to-b from-[#eaf3f9] via-[#f1f7fb] to-[#f8fafc] text-slate-900">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <form onSubmit={handleCreatePendingBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Column: Stay Summary, Room Number Picker, Meal Plan, Arrival Time, Guest Details */}
          <div ref={leftContainerRef} className="lg:col-span-8 space-y-6">
            
            {/* Stay Summary Banner */}
            <div className="card-white p-6 border border-slate-200 shadow-xs space-y-4">
              <h2 className="text-lg font-black text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#8B63B5]" /> {t('stay_summary')}
              </h2>

              <div className="flex flex-col sm:flex-row items-start gap-4">
                {/* Hotel Photo */}
                <img
                  src={hotel?.primary_image || (hotel?.images && hotel.images[0]?.display_url) || (hotel?.images && hotel.images[0]?.image) || hotel?.cover_image || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80'}
                  alt={hotel?.name || 'Hotel'}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80';
                  }}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover shrink-0 border border-slate-200/90 shadow-sm"
                />

                {/* Hotel Details matching property info */}
                <div className="space-y-1.5 flex-1 min-w-0">
                  {/* Rating & Property Type Badge */}
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                    <span className="flex items-center gap-0.5 text-amber-500 font-black">
                      {hotel?.star_rating || 5} <Star className="w-3 h-3 fill-amber-500 text-amber-500 inline" />
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="capitalize">{hotel?.property_type ? hotel.property_type.toLowerCase() : 'Hotel'}</span>
                  </div>

                  {/* Hotel Name */}
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">{hotel?.name}</h3>

                  {/* Address with MapPin */}
                  <div className="flex items-start gap-1.5 text-xs text-slate-600 font-medium">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      {[hotel?.address, hotel?.area, hotel?.city, hotel?.state, hotel?.zip_code].filter(Boolean).join(', ') || hotel?.city || 'Address details available at check-in'}
                    </span>
                  </div>

                  {/* Room Category */}
                  {room?.title && (
                    <p className="text-xs font-bold text-[#764EA0] mt-1">
                      {room.title} {room?.bed_type ? `(${room.bed_type})` : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold">
                <div>
                  <span className="text-slate-400 block uppercase text-[10px]">{t('check_in')}</span>
                  <span className="text-slate-900 font-black">{formatDisplayDate(checkIn)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[10px]">{t('check_out')}</span>
                  <span className="text-slate-900 font-black">{formatDisplayDate(checkOut)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[10px]">{t('duration')}</span>
                  <span className="text-slate-900 font-black">{nights} {t('night')}(s)</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase text-[10px]">{t('guests_rooms')}</span>
                  <span className="text-slate-900 font-black">{guestsCount} {t('guests')}, {roomsCount} {t('room')}{roomsCount > 1 ? 's' : ''}</span>
                </div>
              </div>

              {selectedRoomNumbers.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {t('auto_allocated_unit')}
                  </span>
                  <span className="font-mono font-black text-[#764EA0] bg-[#F4EFFA] border border-[#E4D7F5] px-3 py-1 rounded-xl text-xs shadow-2xs">
                    {selectedRoomNumbers.join(', ')}
                  </span>
                </div>
              )}
            </div>

            {/* 🍽️ MEAL PLAN SELECTION CARD */}
            <div className="card-white p-6 border border-slate-200 shadow-xs space-y-4">
              <h2 className="text-lg font-black text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <Utensils className="w-5 h-5 text-[#8B63B5]" /> {t('select_meal_plan')}
              </h2>

              <div role="radiogroup" aria-label={t('select_meal_plan') || 'Meal Plan Options'} className="grid grid-cols-2 gap-2.5 sm:gap-3">
                
                {/* Room Only */}
                <div
                  role="radio"
                  aria-checked={selectedMealPlan === 'ROOM_ONLY'}
                  tabIndex={0}
                  onClick={() => setSelectedMealPlan('ROOM_ONLY')}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setSelectedMealPlan('ROOM_ONLY');
                    }
                  }}
                  className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border-2 cursor-pointer transition-all overflow-hidden ${
                    selectedMealPlan === 'ROOM_ONLY'
                      ? 'border-[#8B63B5] bg-[#F4EFFA]/50 ring-2 ring-[#8B63B5]/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs sm:text-sm font-black text-slate-900 truncate">{t('room_only')}</span>
                    <span className="hidden sm:inline text-xs font-bold text-slate-500 shrink-0">{t('standard_tariff')}</span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-2">{t('room_only_desc')}</p>
                  <div className="mt-2 text-xs font-black text-[#8B63B5]">₹0 / {t('night')}</div>
                </div>

                {/* Breakfast Included */}
                <div
                  role="radio"
                  aria-checked={selectedMealPlan === 'BREAKFAST'}
                  tabIndex={0}
                  onClick={() => setSelectedMealPlan('BREAKFAST')}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setSelectedMealPlan('BREAKFAST');
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    selectedMealPlan === 'BREAKFAST'
                      ? 'border-[#8B63B5] bg-[#F4EFFA]/50 ring-2 ring-[#8B63B5]/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900">{t('daily_breakfast')}</span>
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> {t('popular')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{t('daily_breakfast_desc')}</p>
                  <div className="mt-2 text-xs font-black text-[#8B63B5]">+₹350 / {t('night')} / {t('room')}</div>
                </div>

                {/* Half Board */}
                <div
                  role="radio"
                  aria-checked={selectedMealPlan === 'HALF_BOARD'}
                  tabIndex={0}
                  onClick={() => setSelectedMealPlan('HALF_BOARD')}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setSelectedMealPlan('HALF_BOARD');
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    selectedMealPlan === 'HALF_BOARD'
                      ? 'border-[#8B63B5] bg-[#F4EFFA]/50 ring-2 ring-[#8B63B5]/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900">{t('half_board')}</span>
                    <span className="text-xs font-bold text-slate-500">{t('breakfast_dinner')}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{t('half_board_desc')}</p>
                  <div className="mt-2 text-xs font-black text-[#8B63B5]">+₹850 / {t('night')} / {t('room')}</div>
                </div>

                {/* Full Board */}
                <div
                  role="radio"
                  aria-checked={selectedMealPlan === 'FULL_BOARD'}
                  tabIndex={0}
                  onClick={() => setSelectedMealPlan('FULL_BOARD')}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setSelectedMealPlan('FULL_BOARD');
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    selectedMealPlan === 'FULL_BOARD'
                      ? 'border-[#8B63B5] bg-[#F4EFFA]/50 ring-2 ring-[#8B63B5]/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900">{t('full_board')}</span>
                    <span className="text-xs font-bold text-slate-500">{t('all_meals_included')}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{t('full_board_desc')}</p>
                  <div className="mt-2 text-xs font-black text-[#8B63B5]">+₹1,400 / {t('night')} / {t('room')}</div>
                </div>

              </div>
            </div>



            {/* Guest Details Form */}
            <div className="card-white p-6 border border-slate-200 shadow-xs space-y-4">
              <h2 className="text-lg font-black text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <User className="w-5 h-5 text-[#8B63B5]" /> {t('guest_contact_info')}
              </h2>

              <div className="space-y-4">
                <div>
                  <label htmlFor="guest_name" className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    {t('primary_guest_name')} <span className="text-[#8B63B5]" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="guest_name"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={!!fieldErrors.guest_name}
                    aria-describedby={fieldErrors.guest_name ? "guest_name_error" : undefined}
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      if (fieldErrors.guest_name) setFieldErrors((prev) => ({ ...prev, guest_name: '' }));
                    }}
                    placeholder="Full Name"
                    className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold focus:bg-white outline-none ${
                      fieldErrors.guest_name
                        ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20 bg-[#F4EFFA]/10 focus:border-rose-600'
                        : 'border-slate-300 focus:border-[#8B63B5] focus:ring-2 focus:ring-[#8B63B5]/20'
                    }`}
                  />
                  {fieldErrors.guest_name && (
                    <div id="guest_name_error">
                      <FieldError error={fieldErrors.guest_name} />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="guest_email" className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                      {t('email_address')} <span className="text-[#8B63B5]" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="guest_email"
                      type="email"
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.guest_email}
                      aria-describedby={fieldErrors.guest_email ? "guest_email_error" : undefined}
                      value={guestEmail}
                      onChange={(e) => {
                        setGuestEmail(e.target.value);
                        if (fieldErrors.guest_email) setFieldErrors((prev) => ({ ...prev, guest_email: '' }));
                      }}
                      placeholder="name@example.com"
                      className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold focus:bg-white outline-none ${
                        fieldErrors.guest_email
                          ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20 bg-[#F4EFFA]/10 focus:border-rose-600'
                          : 'border-slate-300 focus:border-[#8B63B5] focus:ring-2 focus:ring-[#8B63B5]/20'
                      }`}
                    />
                    {fieldErrors.guest_email && (
                      <div id="guest_email_error">
                        <FieldError error={fieldErrors.guest_email} />
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="guest_phone" className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                      {t('mobile_number')} <span className="text-[#8B63B5]" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="guest_phone"
                      type="tel"
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.guest_phone}
                      aria-describedby={fieldErrors.guest_phone ? "guest_phone_error" : undefined}
                      value={guestPhone}
                      onChange={(e) => {
                        setGuestPhone(e.target.value);
                        if (fieldErrors.guest_phone) setFieldErrors((prev) => ({ ...prev, guest_phone: '' }));
                      }}
                      placeholder="9876543210"
                      className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold focus:bg-white outline-none ${
                        fieldErrors.guest_phone
                          ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20 bg-[#F4EFFA]/10 focus:border-rose-600'
                          : 'border-slate-300 focus:border-[#8B63B5] focus:ring-2 focus:ring-[#8B63B5]/20'
                      }`}
                    />
                    {fieldErrors.guest_phone && (
                      <div id="guest_phone_error">
                        <FieldError error={fieldErrors.guest_phone} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Room Availability / Date Error Banner if applicable */}
                {(fieldErrors.room || fieldErrors.check_out || fieldErrors.check_in) && (
                  <div className="p-3 bg-[#F4EFFA] border border-[#E4D7F5] rounded-xl text-xs text-rose-800 font-bold flex items-center gap-2 animate-fade-in">
                    <FieldError error={fieldErrors.room || fieldErrors.check_out || fieldErrors.check_in} />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    {t('special_requests')}
                  </label>
                  <textarea
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="e.g. Late check-in required, quiet rooms, extra pillows"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:border-[#8B63B5] focus:bg-white outline-none focus:ring-2 focus:ring-[#8B63B5]/20"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Pricing Breakdown & Payment Trigger (Fixed Sidebar like MakeMyTrip) */}
          <div ref={rightContainerRef} className="lg:col-span-4 relative">
            <div
              style={fixedStyle}
              className="space-y-4 max-h-[calc(100vh-125px)] overflow-y-auto no-scrollbar"
            >

            {/* Promo Code Card */}
            <div className="card-white p-5 border border-slate-200/90 shadow-xs space-y-3.5 rounded-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#8B63B5]" /> {t('apply_promo_coupon')}
                </h3>
                {appliedCoupon && (
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="text-xs font-black text-[#8B63B5] hover:underline cursor-pointer"
                  >
                    {t('remove')}
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BMR20"
                  disabled={!!appliedCoupon}
                  className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-black uppercase tracking-wider focus:border-rose-600 focus:bg-white outline-none disabled:bg-slate-100/80"
                />
                <button
                  type="button"
                  onClick={() => handleApplyCoupon(couponCode)}
                  disabled={couponLoading || !couponCode.trim() || !!appliedCoupon}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition-all disabled:opacity-50 cursor-pointer shadow-xs active:scale-95"
                >
                  {couponLoading ? '...' : appliedCoupon ? t('applied') : t('apply')}
                </button>
              </div>

              {/* Applied feedback */}
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs font-extrabold text-emerald-800 bg-emerald-50/80 p-2.5 rounded-xl border border-emerald-200">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Code <strong>{appliedCoupon.code}</strong> applied ({appliedCoupon.discount_percentage}% OFF)</span>
                  </div>
                  <span className="text-emerald-700 font-black">-₹{Number(discount || 0).toFixed(2)}</span>
                </div>
              )}

              {/* Available Coupons list */}
              {availableCoupons.length > 0 && !appliedCoupon && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">{t('available_offers')}</span>
                    <span className="text-[11px] font-bold text-[#8B63B5]">{availableCoupons.length} {t('coupons')}</span>
                  </div>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1 custom-scrollbar">
                    {availableCoupons.map((c) => (
                      <div
                        key={c.id || c.code}
                        onClick={() => handleApplyCoupon(c.code)}
                        className="group p-2 px-3 rounded-xl border border-dashed border-[#E4D7F5] bg-[#F4EFFA]/40 hover:bg-[#EAE0F6]/70 hover:border-rose-400 transition-all cursor-pointer flex items-center justify-between"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                            <span className="bg-[#8B63B5] text-white font-mono font-black px-1.5 py-0.5 rounded text-[10px] tracking-wider">{c.code}</span>
                            <span className="text-slate-700 font-extrabold">{c.discount_percentage}% OFF</span>
                          </div>
                          <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                            {t('min_spend')} ₹{parseFloat(c.min_booking_amount).toLocaleString()} • {t('max_discount')} ₹{parseFloat(c.max_discount_amount).toLocaleString()}
                          </p>
                        </div>
                        <span className="text-[11px] font-black text-[#8B63B5] shrink-0 group-hover:underline">{t('apply')} →</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Price Summary Card */}
            <div className="card-white p-5 sm:p-6 border border-slate-200 shadow-md space-y-3.5 rounded-2xl">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
                {t('price_breakdown')}
              </h3>

              <div className="space-y-2.5 text-xs font-semibold">
                <div className="flex justify-between text-slate-600">
                  <span>{t('allocated_unit')}</span>
                  <span className="font-mono font-black text-slate-900 text-right max-w-[150px] truncate">
                    {selectedRoomNumbers.length > 0 ? (selectedRoomNumbers.length === 1 ? `Room ${selectedRoomNumbers[0]}` : selectedRoomNumbers.join(', ')) : 'Auto-Allocated'}
                  </span>
                </div>

                <div className="flex justify-between text-slate-600">
                  <span>{t('room_charge')} (₹{roomPrice} × {nights}n × {roomsCount}r)</span>
                  <span>₹{Number(roomSubtotal || 0).toFixed(2)}</span>
                </div>

                {mealPricePerNight > 0 && (
                  <div className="flex justify-between text-[#764EA0] font-bold">
                    <span>{t('meal_plan')} ({selectedMealPlan})</span>
                    <span>+₹{Number(mealSubtotal || 0).toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between text-slate-600">
                  <span>{t('estimated_taxes')}</span>
                  <span>+₹{Number(taxes || 0).toFixed(2)}</span>
                </div>

                {discount > 0 && (
                  <div className="flex justify-between text-[#8B63B5] font-extrabold">
                    <span>{t('coupon_discount')}</span>
                    <span>-₹{Number(discount || 0).toFixed(2)}</span>
                  </div>
                )}

                <div className="pt-2.5 border-t border-slate-200 flex justify-between text-slate-900 font-black text-base">
                  <span>{t('total_amount')}</span>
                  <span className="text-[#8B63B5] text-lg font-black">₹{Number(totalAmount || 0).toFixed(2)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingBooking}
                className="btn-teal w-full py-3.5 text-xs font-black uppercase tracking-wider shadow-lg shadow-[#8B63B5]/30 disabled:opacity-50 cursor-pointer"
              >
                {creatingBooking ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{t('reserving')}</span>
                  </div>
                ) : (
                  `${t('reserve_and_pay')} ₹${Number(totalAmount || 0).toFixed(2)}`
                )}
              </button>
            </div>

            </div>
          </div>

        </form>

      </div>
    </div>
  );
};

export default BookingPage;
