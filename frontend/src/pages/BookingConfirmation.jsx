import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../utils/urlManager';
import {
  CheckCircle2, Printer, Calendar, MapPin, Building2, User, Phone, Mail,
  ShieldCheck, Clock, FileText, ArrowLeft, RotateCcw, CreditCard, RefreshCw,
  AlertTriangle, CheckCircle
} from 'lucide-react';
import api from '../services/api';
import { bookingService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import GoOnStayLoader from '../components/GoOnStayLoader';

const BookingConfirmation = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const { t } = useLanguage();

  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);

  const autoPrint = location.state?.autoPrint ?? (extractedUrlParams.autoPrint === 'true');

  useEffect(() => {
    fetchBookingReceipt();
  }, [id]);

  const isPaymentVerified =
    ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes((booking?.payment_status || '').toUpperCase()) ||
    ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes((booking?.booking_status || '').toUpperCase());

  useEffect(() => {
    if (booking && isPaymentVerified && autoPrint) {
      // Trigger print prompt automatically after page render
      const timer = setTimeout(() => {
        window.print();
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [booking, autoPrint]);

  const fetchBookingReceipt = async () => {
    try {
      const data = await bookingService.getBookingById(id);
      setBooking(data);
    } catch (err) {
      console.error('Failed to load booking receipt:', err);
      showToast('Failed to load booking confirmation details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch (err) {
      console.error('Print dialog error:', err);
      showToast('Could not open print dialog. Please use browser print (Ctrl+P).', 'error');
    }
  };

  const handleResendEmail = async () => {
    if (!booking || sendingEmail) return;
    setSendingEmail(true);
    try {
      const data = await bookingService.resendConfirmationEmail(booking.booking_id);
      if (data?.success === false) throw new Error(data.message || 'Email could not be sent.');
      showToast(data?.message || 'Confirmation email with PDF invoice dispatched!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Failed to dispatch confirmation email.', 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch (e) {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <GoOnStayLoader variant="inline" size="lg" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="card-white p-8 max-w-md text-center space-y-4">
          <FileText className="w-12 h-12 text-slate-400 mx-auto" />
          <h2 className="text-xl font-black text-slate-900">Receipt Not Found</h2>
          <p className="text-xs text-slate-500">Could not find booking records for this reservation.</p>
          <button onClick={() => navigate('/')} className="btn-teal text-xs py-2.5 px-6 w-full font-bold">
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  if (!isPaymentVerified) {
    const isExpired =
      (booking.booking_status || '').toUpperCase() === 'EXPIRED' ||
      (booking.hold_status || '').toUpperCase() === 'EXPIRED' ||
      (booking.hold_expires_at && new Date(booking.hold_expires_at).getTime() <= Date.now());
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="card-white p-8 max-w-md w-full text-center space-y-4 border border-slate-200 shadow-xl">
          <AlertTriangle className={`w-12 h-12 mx-auto ${isExpired ? 'text-rose-500' : 'text-amber-500'}`} />
          <h2 className="text-xl font-black text-slate-900">
            {isExpired ? 'Reservation Expired' : 'Payment Pending'}
          </h2>
          <p className="text-xs text-slate-600 font-medium leading-relaxed">
            {isExpired
              ? 'Your 5-minute unpaid room hold expired and the room has been released. Please search and book an available room again.'
              : 'Your reservation payment has not been verified yet. Please complete the payment to confirm your booking and receive your Booking Code.'}
          </p>
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left space-y-2 text-xs">
            {booking.hotel_details?.name && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Hotel</span>
                <span className="font-bold text-slate-900">{t(booking.hotel_details.name)}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Guest</span>
              <span className="font-bold text-slate-900">{booking.guest_name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Amount Payable</span>
              <span className="font-black text-[#764EA0]">₹{booking.total_amount}</span>
            </div>
          </div>
          <div className="space-y-2 pt-2">
            {isExpired ? (
              <button
                onClick={() => navigate(booking.hotel ? `/hotels/${booking.hotel}` : '/search')}
                className="btn-teal text-xs py-3 px-6 w-full font-black uppercase tracking-wider cursor-pointer"
              >
                Search & Book Available Rooms
              </button>
            ) : (
              <button
                onClick={() => navigate(`/payment?booking_id=${booking.booking_id}`)}
                className="btn-teal text-xs py-3 px-6 w-full font-black uppercase tracking-wider cursor-pointer"
              >
                Complete Payment Now
              </button>
            )}
            <button
              onClick={() => navigate('/my-bookings')}
              className="btn-secondary text-xs py-2.5 px-6 w-full font-bold cursor-pointer"
            >
              Back to My Bookings
            </button>
          </div>
        </div>
      </div>
    );
  }

  const nightsCount = Number(booking.number_of_nights) || 1;
  const roomsCount = Number(booking.number_of_rooms) || 1;
  const pricePerNight = parseFloat(booking.price_per_night || 0);
  const roomTariff = pricePerNight * nightsCount * roomsCount;
  const subtotalVal = parseFloat(booking.subtotal ?? roomTariff ?? 0);
  const mealUpgrade =
    booking.meal_plan && booking.meal_plan !== 'ROOM_ONLY'
      ? Math.max(0, subtotalVal - roomTariff)
      : 0;
  const cleaningFee = parseFloat(booking.cleaning_fee || 0);
  const serviceFee = parseFloat(booking.service_fee || 0);
  const taxesVal = parseFloat(booking.taxes || 0);
  const discountVal = parseFloat(booking.discount || 0);
  const totalPaid = parseFloat(booking.total_amount || 0);
  const txnId = booking.payment_details?.razorpay_payment_id || 'Captured via Gateway';
  const paymentMethod = booking.payment_details?.payment_method || 'Razorpay Online Payment';
  const roomCapacity =
    booking.room_details?.capacity ||
    booking.room_details?.max_guests ||
    booking.max_guests ||
    null;

  return (
    <div className="receipt-print-page min-h-screen py-3 md:py-10 px-2.5 md:px-6 lg:px-8 pb-20 md:pb-10 bg-gradient-to-b from-[#eaf3f9] via-[#f1f7fb] to-[#f8fafc] text-slate-900 print:min-h-0 print:bg-white print:py-0 print:px-0">
      <div className="max-w-4xl mx-auto space-y-3 md:space-y-6 print:max-w-none print:space-y-0">
        
        {/* Navigation & Action Bar (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            onClick={() => navigate('/my-bookings')}
            className="text-xs font-extrabold text-slate-600 hover:text-[#8B63B5] flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B63B5]" /> Back to My Bookings
          </button>


        </div>

        {/* Success or Cancellation/Refund Banner (Hidden when printing) */}
        {booking.booking_status === 'REFUNDED' || booking.payment_status === 'REFUNDED' || booking.booking_status === 'CANCELLED' ? (
          <div className="card-white p-8 border-2 border-emerald-500/30 text-center space-y-3 bg-gradient-to-b from-emerald-50/60 via-white to-white shadow-lg print:hidden">
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-emerald-600 to-[#8B63B5] flex items-center justify-center text-white mx-auto shadow-lg shadow-emerald-600/30">
              <RotateCcw className="w-10 h-10 stroke-[2.5]" />
            </div>
            <h1 className="text-3xl font-black text-slate-900">
              {booking.payment_status === 'REFUNDED' || booking.booking_status === 'REFUNDED'
                ? 'Reservation Cancelled & Refund Disbursed! ✓'
                : 'Reservation Cancelled • Refund In Progress'}
            </h1>
            <p className="text-xs text-slate-600 font-bold max-w-md mx-auto">
              {booking.payment_status === 'REFUNDED' || booking.booking_status === 'REFUNDED'
                ? 'Your room reservation was cancelled and the refund was successfully disbursed to your original payment source via Razorpay.'
                : 'Your room reservation was cancelled. The refund is currently being processed by the administrator.'}
            </p>
            
            <div className="pt-2">
              <span className="inline-block px-5 py-2 rounded-full bg-slate-900 text-white font-mono text-sm font-black tracking-widest shadow-md">
                BOOKING ID: {booking.booking_id}
              </span>
            </div>
          </div>
        ) : (
          <div className="card-white p-8 border-2 border-[#8B63B5]/30 text-center space-y-3 bg-gradient-to-b from-[#F4EFFA]/60 via-white to-white shadow-lg print:hidden">
            <div className="w-16 h-16 rounded-full bg-[#8B63B5] flex items-center justify-center text-white mx-auto shadow-lg shadow-[#8B63B5]/30">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>
            <h1 className="text-3xl font-black text-slate-900">Payment Verified & Booking Confirmed!</h1>
            <p className="text-xs text-slate-600 font-bold max-w-md mx-auto">
              Your stay reservation has been locked and confirmed with the hotel owner. A confirmation email with official PDF voucher & tax invoice has been sent to your email.
            </p>
            
            <div className="pt-2">
              <span className="inline-block px-5 py-2 rounded-full bg-slate-900 text-white font-mono text-sm font-black tracking-widest shadow-md">
                BOOKING ID: {booking.booking_id}
              </span>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* OFFICIAL PRINTABLE TAX INVOICE & RECEIPT VOUCHER          */}
        {/* ======================================================== */}
        <div className="receipt-sheet bg-white rounded-xl md:rounded-2xl p-3 md:p-10 border border-slate-200 shadow-xl space-y-3 md:space-y-6 text-slate-900">
          
          {/* 1. HEADER DESIGN */}
          <div className="receipt-avoid-break flex flex-col sm:flex-row print:flex-row items-start sm:items-center print:items-center justify-between border-b-2 border-[#8B63B5] pb-5 gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src="/home-logo.png"
                alt="GoOnStay Logo"
                className="h-10 sm:h-11 w-auto object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">
                    GoOnStay
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#8B63B5]">
                    PREMIUM VACATION &amp; HOTEL STAYS
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 uppercase tracking-wider font-extrabold mt-1">
                  OFFICIAL STAY RESERVATION &amp; TAX INVOICE
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right print:text-right shrink-0 space-y-1">
              <span className={`inline-block px-3 py-1 rounded-md font-black text-[11px] uppercase tracking-wider border ${
                booking.booking_status === 'CANCELLED' || booking.booking_status === 'REFUNDED'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-[#F4EFFA] text-[#8B63B5] border-[#E4D7F5]'
              }`}>
                STATUS: {booking.booking_status}
              </span>
              <p className="text-[11px] text-slate-500 font-semibold">
                Invoice Date: <span className="text-slate-900 font-bold">{formatDateTime(booking.confirmed_at || booking.created_at)}</span>
              </p>
            </div>
          </div>

          {/* 2. BOOKING INFORMATION */}
          <div className="receipt-avoid-break grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div className="min-w-0">
              <span className="text-slate-500 block text-[10px] uppercase font-extrabold tracking-wider mb-0.5">Booking Code</span>
              <span className="text-slate-900 font-black font-mono text-sm break-all">{booking.booking_id}</span>
            </div>

            <div className="min-w-0">
              <span className="text-slate-500 block text-[10px] uppercase font-extrabold tracking-wider mb-0.5">Payment Status</span>
              <span className={`font-black text-sm uppercase ${booking.payment_status === 'REFUNDED' ? 'text-amber-700' : 'text-emerald-700'}`}>
                {booking.payment_status || 'PAID'}
              </span>
            </div>

            <div className="min-w-0">
              <span className="text-slate-500 block text-[10px] uppercase font-extrabold tracking-wider mb-0.5">Payment Transaction ID</span>
              <span className="text-slate-900 font-bold font-mono text-xs break-all block leading-snug">
                {txnId}
              </span>
            </div>
          </div>

          {/* Cancellation & Refund Workflow Info Banner (if applicable) */}
          {(booking.booking_status === 'REFUNDED' || booking.payment_status === 'REFUNDED' || booking.booking_status === 'CANCELLED') && (
            <div className={`receipt-avoid-break p-4 rounded-xl border text-xs space-y-2 ${
              booking.payment_status === 'REFUNDED' || booking.booking_status === 'REFUNDED'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50/80 border-amber-200 text-amber-950'
            }`}>
              <div className="flex items-center justify-between font-black flex-wrap gap-2">
                <span className="flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                  Cancellation Workflow Status
                </span>
                <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                  booking.payment_status === 'REFUNDED' || booking.booking_status === 'REFUNDED'
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}>
                  {booking.payment_status === 'REFUNDED' || booking.booking_status === 'REFUNDED'
                    ? 'REFUNDED (Disbursed to Original Source)'
                    : 'CANCELLATION IN PROGRESS'}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 font-semibold text-slate-700 text-[11px] pt-1.5 border-t border-slate-200/70">
                <span>Total Paid: <strong className="text-slate-900">₹{totalPaid.toFixed(2)}</strong></span>
                <span>Cancellation Fee ({booking.cancellation_fee_percentage || 0}%): <strong className="text-rose-700">₹{parseFloat(booking.cancellation_charge || 0).toFixed(2)}</strong></span>
                <span>Refundable: <strong className="text-emerald-700 font-black">₹{parseFloat(booking.refundable_amount || totalPaid).toFixed(2)}</strong></span>
              </div>
            </div>
          )}

          {/* 3. PROPERTY AND GUEST INFORMATION */}
          <div className="receipt-avoid-break grid grid-cols-2 print:grid-cols-2 gap-3 md:gap-6 text-[11px] md:text-xs border-b border-slate-200 pb-3 md:pb-5">
            {/* LEFT: Property Details */}
            <div className="space-y-1.5 min-w-0">
              <span className="text-slate-900 uppercase tracking-wider font-black text-[10px] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" /> Property Information
              </span>
              <h3 className="text-sm sm:text-base font-black text-slate-900 break-words leading-snug">
                {t(booking.hotel_details?.name)}
              </h3>
              <p className="font-medium text-slate-600 flex items-start gap-1.5 leading-relaxed break-words">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span className="break-words">
                  {booking.hotel_details?.address ? t(booking.hotel_details?.address) : ''}
                  {booking.hotel_details?.city ? `${booking.hotel_details?.address ? ', ' : ''}${t(booking.hotel_details?.city)}` : ''}
                </span>
              </p>
              <p className="text-slate-600 font-semibold text-[11px] pt-0.5 break-words">
                Contact: <span className="text-slate-800">{booking.hotel_details?.phone || 'Front Desk Assistance'}</span>
              </p>
            </div>

            {/* RIGHT: Primary Guest Details */}
            <div className="space-y-1.5 min-w-0 sm:border-l print:border-l sm:pl-6 print:pl-6 border-slate-200">
              <span className="text-slate-900 uppercase tracking-wider font-black text-[10px] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" /> Guest Information
              </span>
              <h3 className="text-sm sm:text-base font-black text-slate-900 break-words leading-snug">
                {booking.guest_name}
              </h3>
              <div className="space-y-1 font-medium text-slate-600">
                <p className="flex items-start gap-1.5 min-w-0">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="break-all text-slate-800">{booking.guest_email}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-slate-800">{booking.guest_phone}</span>
                </p>
              </div>
              {booking.special_requests && (
                <p className="text-[11px] text-slate-500 italic pt-0.5 break-words">
                  Special Request: &ldquo;{booking.special_requests}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* 4. RESERVATION DETAILS */}
          <div className="receipt-avoid-break space-y-2.5">
            <span className="text-slate-900 uppercase tracking-wider font-black text-[10px] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#8B63B5]" /> Reservation Details
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-3 print:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="min-w-0">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Check-In</span>
                <span className="font-black text-sm text-slate-900 block mt-0.5">{formatDate(booking.check_in)}</span>
                <span className="text-slate-500 text-[11px] block font-medium">From 12:00 PM</span>
              </div>

              <div className="min-w-0">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Check-Out</span>
                <span className="font-black text-sm text-slate-900 block mt-0.5">{formatDate(booking.check_out)}</span>
                <span className="text-slate-500 text-[11px] block font-medium">Until 11:00 AM</span>
              </div>

              <div className="min-w-0">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Duration</span>
                <span className="font-black text-sm text-slate-900 block mt-0.5">
                  {nightsCount} {nightsCount === 1 ? 'Night' : 'Nights'}
                </span>
                <span className="text-slate-500 text-[11px] block font-medium">
                  {roomsCount} {roomsCount === 1 ? 'Unit' : 'Units'}
                </span>
              </div>

              <div className="min-w-0 col-span-2 sm:col-span-1 print:col-span-1">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Reserved Room / Villa</span>
                <span className="font-black text-sm text-slate-900 block mt-0.5 break-words leading-snug">
                  {t(booking.room_details?.title || 'Deluxe Stay')}
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Room / Unit Number</span>
                <span className="font-black font-mono text-sm text-slate-900 block mt-0.5 break-words">
                  {booking.room_number ? `#${booking.room_number}` : `${roomsCount} Room(s)`}
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Guests &amp; Capacity</span>
                <span className="font-black text-sm text-slate-900 block mt-0.5">
                  {booking.number_of_guests} {Number(booking.number_of_guests) === 1 ? 'Guest' : 'Guests'}
                </span>
                {roomCapacity && (
                  <span className="text-slate-500 text-[11px] block font-medium">Max Capacity: {roomCapacity}</span>
                )}
              </div>
            </div>
          </div>

          {/* 5. ITEMIZED PAYMENT AND TAX BREAKDOWN */}
          <div className="space-y-2.5">
            <span className="text-slate-900 uppercase tracking-wider font-black text-xs block">
              Itemized Payment &amp; Tax Breakdown
            </span>

            <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
              <table className="receipt-table w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4 w-[42%]">Description</th>
                    <th className="py-3 px-4 w-[36%]">Rate / Calculation</th>
                    <th className="py-3 px-4 w-[22%] text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-semibold text-slate-800">
                  <tr>
                    <td className="py-3 px-4 font-bold text-slate-900 align-top break-words">
                      Room Tariff ({t(booking.room_details?.title || 'Room')})
                    </td>
                    <td className="py-3 px-4 text-slate-600 align-top break-words">
                      {nightsCount} Night(s) × {roomsCount} Room(s) @ ₹{pricePerNight.toFixed(2)}/night
                    </td>
                    <td className="py-3 px-4 text-right font-black text-slate-900 align-top tabular-nums whitespace-nowrap">
                      ₹{roomTariff.toFixed(2)}
                    </td>
                  </tr>

                  {mealUpgrade > 0 && (
                    <tr className="bg-[#F4EFFA]/40">
                      <td className="py-3 px-4 font-bold text-slate-900 align-top break-words">
                        Meal Plan Upgrade ({booking.meal_plan.replace(/_/g, ' ')})
                      </td>
                      <td className="py-3 px-4 text-slate-600 align-top break-words">
                        {nightsCount} Night(s) × {roomsCount} Room(s) Plan Supplement
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-900 align-top tabular-nums whitespace-nowrap">
                        +₹{mealUpgrade.toFixed(2)}
                      </td>
                    </tr>
                  )}

                  {cleaningFee > 0 && (
                    <tr>
                      <td className="py-3 px-4 font-bold text-slate-900 align-top break-words">
                        Cleaning &amp; Maintenance Fee
                      </td>
                      <td className="py-3 px-4 text-slate-600 align-top break-words">
                        Fixed Property Charge
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 align-top tabular-nums whitespace-nowrap">
                        ₹{cleaningFee.toFixed(2)}
                      </td>
                    </tr>
                  )}

                  {serviceFee > 0 && (
                    <tr>
                      <td className="py-3 px-4 font-bold text-slate-900 align-top break-words">
                        Platform Service Fee
                      </td>
                      <td className="py-3 px-4 text-slate-600 align-top break-words">
                        Service Fee
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 align-top tabular-nums whitespace-nowrap">
                        ₹{serviceFee.toFixed(2)}
                      </td>
                    </tr>
                  )}

                  <tr>
                    <td className="py-3 px-4 font-bold text-slate-900 align-top break-words">
                      Goods &amp; Services Tax (18% GST)
                    </td>
                    <td className="py-3 px-4 text-slate-600 align-top break-words">
                      Government Mandatory Tax
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 align-top tabular-nums whitespace-nowrap">
                      +₹{taxesVal.toFixed(2)}
                    </td>
                  </tr>

                  {discountVal > 0 && (
                    <tr className="bg-emerald-50/50">
                      <td className="py-3 px-4 font-bold text-emerald-900 align-top break-words">
                        Coupon Discount
                      </td>
                      <td className="py-3 px-4 text-emerald-700 align-top break-words">
                        Promotional Discount Applied
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-700 align-top tabular-nums whitespace-nowrap">
                        -₹{discountVal.toFixed(2)}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F4EFFA] border-t-2 border-[#8B63B5] font-black text-sm">
                    <td colSpan="2" className="py-3.5 px-4 uppercase tracking-wider text-slate-900">
                      Total Amount Paid
                    </td>
                    <td className="py-3.5 px-4 text-right text-[#8B63B5] text-base tabular-nums whitespace-nowrap">
                      ₹{totalPaid.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 6. PAYMENT SUMMARY */}
          <div className="receipt-avoid-break grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div className="space-y-1.5 min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                Payment Information
              </span>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-600 font-semibold shrink-0">Payment Method:</span>
                <span className="font-bold text-slate-900 text-right break-words">{paymentMethod}</span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-600 font-semibold shrink-0">Transaction Ref:</span>
                <span className="font-mono font-bold text-slate-900 text-right break-all">{txnId}</span>
              </div>
            </div>

            <div className="space-y-1.5 sm:border-l print:border-l sm:pl-4 print:pl-4 border-slate-200">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                Payment Summary
              </span>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-semibold">Subtotal:</span>
                <span className="font-bold text-slate-900 tabular-nums">₹{(subtotalVal + cleaningFee + serviceFee).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-semibold">Taxes (GST):</span>
                <span className="font-bold text-slate-900 tabular-nums">+₹{taxesVal.toFixed(2)}</span>
              </div>
              {discountVal > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span className="font-semibold">Discount:</span>
                  <span className="font-bold tabular-nums">-₹{discountVal.toFixed(2)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-sm">
                <span className="font-black text-slate-900">Final Amount Paid:</span>
                <span className="font-black text-[#8B63B5] tabular-nums">₹{totalPaid.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* 7. FOOTER */}
          <div className="receipt-avoid-break pt-4 border-t border-slate-200 flex flex-col sm:flex-row print:flex-row items-start sm:items-center print:items-center justify-between text-[11px] text-slate-500 font-semibold gap-2">
            <div className="flex items-center gap-1.5 text-slate-700 font-bold">
              <ShieldCheck className="w-4 h-4 text-[#8B63B5] shrink-0" />
              <span>GoOnStay Official Tax Invoice • Verified 256-Bit Encrypted Payment</span>
            </div>
            <div className="shrink-0">
              Support: <span className="text-slate-900 font-bold">support@goonstay.com</span>
            </div>
          </div>

        </div>

        {/* Bottom Actions (Hidden on print) */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden pb-12">
          <button type="button" disabled={sendingEmail || !booking.booking_id} onClick={handleResendEmail}
            className="btn-dark py-3.5 px-6 text-xs font-bold w-full sm:w-auto disabled:opacity-50">
            {sendingEmail ? 'Sending...' : 'Resend confirmation email'}
          </button>
          <button
            onClick={handlePrint}
            className="btn-dark py-3.5 px-8 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 w-full sm:w-auto"
          >
            <Printer className="w-4 h-4" /> Print / Save PDF Receipt
          </button>

          <Link
            to="/my-bookings"
            className="py-3.5 px-8 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-[#8B63B5]/25 text-center w-full sm:w-auto transition-colors"
          >
            View All My Bookings
          </Link>
        </div>

      </div>
    </div>
  );
};

export default BookingConfirmation;
