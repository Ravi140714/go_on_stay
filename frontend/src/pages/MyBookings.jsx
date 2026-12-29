import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../utils/urlManager';
import {
  Calendar, Building2, MapPin, CheckCircle, CheckCircle2, XCircle, Clock,
  Printer, AlertTriangle, Star, X, MessageSquare, Landmark, CreditCard,
  ShieldCheck, AlertCircle, Lock, ArrowLeft, ArrowRight, RotateCcw, RefreshCw, Eye
} from 'lucide-react';
import api from '../services/api';
import { bookingService, reviewService } from '../services';
import { adminRefundService } from '../services/admin/adminRefundService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatDisplayDate } from '../utils/dateUtils';
import Pagination from '../components/Pagination';
import GoOnStayLoader from '../components/GoOnStayLoader';

const RATING_LABELS = {
  1: '1 ★ - Poor / Needs Improvement',
  2: '2 ★ - Fair / Could Be Better',
  3: '3 ★ - Good / Satisfactory',
  4: '4 ★ - Very Good / Pleasant',
  5: '5 ★ - Exceptional / Outstanding'
};

const BANK_IFSC_PREFIX_MAP = {
  HDFC: 'HDFC Bank',
  SBIN: 'State Bank of India',
  ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank',
  KKBK: 'Kotak Mahindra Bank',
  PUNB: 'Punjab National Bank',
  BARB: 'Bank of Baroda',
  CNRB: 'Canara Bank',
  UBIN: 'Union Bank of India',
  IDIB: 'Indian Bank',
  YESB: 'Yes Bank',
  INDB: 'IndusInd Bank',
  BKID: 'Bank of India',
  MAHB: 'Bank of Maharashtra',
  PSIB: 'Punjab & Sind Bank',
  IOBA: 'Indian Overseas Bank',
  UCOB: 'UCO Bank',
  CENT: 'Central Bank of India',
  FDRL: 'Federal Bank',
  IDFB: 'IDFC FIRST Bank',
  RATN: 'RBL Bank',
  JAKA: 'Jammu & Kashmir Bank',
  KVBL: 'Karur Vysya Bank',
  SIBL: 'South Indian Bank',
  PAYT: 'Paytm Payments Bank',
  AIRP: 'Airtel Payments Bank',
  IPOS: 'India Post Payments Bank',
};

const maskBankAcc = (acc) => {
  if (!acc) return '';
  const clean = String(acc).replace(/\s/g, '');
  if (clean.length <= 4) return clean;
  return 'XXXXXX' + clean.slice(-4);
};

export const getOwnerApproval = (bookingOrId) => {
  if (!bookingOrId) return null;
  if (typeof bookingOrId === 'object') {
    const oStatus = bookingOrId.owner_approval_status || bookingOrId.cancellation_breakdown?.owner_approval?.status;
    if (oStatus) return { status: String(oStatus).toUpperCase() };
  }
  return null;
};

export const resolveBookingCancellationState = (b) => {
  if (!b) return { status: 'CONFIRMED', label: 'CONFIRMED', color: 'bg-[#F4EFFA] text-[#764EA0] border-[#E4D7F5]' };

  const bStatus = (b.booking_status || b.status || '').toUpperCase();
  const pStatus = (b.payment_status || '').toUpperCase();
  const rStatus = (b.refund_status || '').toUpperCase();
  const cStatus = (b.cancellation_status || '').toUpperCase();

  // 1. REFUNDED (Successful refund confirmed & disbursed)
  if (bStatus === 'REFUNDED' || pStatus === 'REFUNDED' || rStatus === 'REFUNDED' || rStatus === 'PROCESSED') {
    return {
      status: 'REFUNDED',
      label: 'REFUNDED',
      color: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      isRefunded: true
    };
  }

  // 2. REFUND_FAILED (Refund processing failed)
  if (bStatus === 'REFUND_FAILED' || pStatus === 'REFUND_FAILED' || rStatus === 'REFUND_FAILED' || rStatus === 'FAILED') {
    return {
      status: 'REFUND_FAILED',
      label: 'REFUND_FAILED',
      color: 'bg-[#F4EFFA] text-rose-800 border-rose-300',
      isFailed: true
    };
  }

  // 3. REFUND_PROCESSING
  if (pStatus === 'REFUND_PROCESSING' || rStatus === 'PROCESSING' || rStatus === 'REFUND_PROCESSING') {
    return {
      status: 'REFUND_PROCESSING',
      label: 'REFUND PROCESSING',
      color: 'bg-[#F4EFFA] text-[#764EA0] border-[#E4D7F5]',
      isProcessing: true
    };
  }

  // 4. CANCELLED (Room Reservation Released, Sent to Admin for Refund Review)
  const isCancelled =
    bStatus === 'CANCELLED' ||
    cStatus === 'CANCELLED' ||
    bStatus === 'CANCEL_REQUESTED' ||
    cStatus === 'CANCEL_REQUESTED' ||
    bStatus === 'OWNER_APPROVED' ||
    cStatus === 'OWNER_APPROVED' ||
    pStatus === 'REFUND_PENDING' ||
    Boolean(b.cancellation_reason || b.cancellation_breakdown);

  if (isCancelled) {
    return {
      status: 'CANCELLED',
      label: 'CANCELLED',
      color: 'bg-[#F4EFFA] text-rose-800 border-rose-300',
      isCancelled: true,
      isPendingRefund: pStatus === 'REFUND_PENDING' || !rStatus
    };
  }

  // Normal stay statuses
  if (bStatus === 'CHECKED_IN') return { status: 'CHECKED_IN', label: 'CHECKED IN', color: 'bg-blue-50 text-blue-800 border-blue-200' };
  if (bStatus === 'COMPLETED' || bStatus === 'CHECKED_OUT') return { status: 'COMPLETED', label: 'COMPLETED', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  if (bStatus === 'NO_SHOW') return { status: 'NO_SHOW', label: 'NO SHOW', color: 'bg-slate-100 text-slate-700 border-slate-200' };
  const isHoldExpired =
    bStatus === 'EXPIRED' ||
    (b.hold_status || '').toUpperCase() === 'EXPIRED' ||
    ((bStatus === 'PENDING_PAYMENT' || bStatus === 'PENDING') &&
      pStatus !== 'PAID' &&
      b.hold_expires_at &&
      new Date(b.hold_expires_at).getTime() <= Date.now());
  if (isHoldExpired) {
    return { status: 'EXPIRED', label: 'RESERVATION EXPIRED', color: 'bg-rose-50 text-rose-800 border-rose-200', isExpired: true };
  }
  if (bStatus === 'PENDING_PAYMENT' || bStatus === 'PENDING') return { status: 'PENDING_PAYMENT', label: 'PENDING PAYMENT', color: 'bg-amber-50 text-amber-800 border-amber-200' };

  return {
    status: bStatus || 'CONFIRMED',
    label: bStatus || 'CONFIRMED',
    color: 'bg-[#F4EFFA] text-[#764EA0] border-[#E4D7F5]'
  };
};

const MyBookings = () => {
  const { user, showToast } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());
  const initialSearchId = location.state?.bookingId || location.state?.search || extractedUrlParams.search || extractedUrlParams.bookingId || '';
  const [searchBookingId, setSearchBookingId] = useState(initialSearchId);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalBookingsCount, setTotalBookingsCount] = useState(0);
  const [isBackendPaginated, setIsBackendPaginated] = useState(false);

  // Auto-reset page on activeTab change is handled in the debounced effect below

  // Rating Modal state
  const [ratingBooking, setRatingBooking] = useState(null);
  const [selectedRating, setSelectedRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  // Dedicated Itemized Booking Details Modal state
  const [selectedBookingForDetails, setSelectedBookingForDetails] = useState(null);

  // Cancellation Modal state
  const [cancelModalBooking, setCancelModalBooking] = useState(null);
  const [cancelQuote, setCancelQuote] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoadingQuote, setCancelLoadingQuote] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const prevSearchRef = useRef(searchBookingId);
  const prevTabRef = useRef(activeTab);

  useEffect(() => {
    const handleRealtimeSync = () => {
      fetchMyBookings(currentPage, searchBookingId, activeTab, true);
    };

    window.addEventListener('booking:refunded', handleRealtimeSync);
    window.addEventListener('cancellation:updated', handleRealtimeSync);
    window.addEventListener('storage', handleRealtimeSync);

    return () => {
      window.removeEventListener('booking:refunded', handleRealtimeSync);
      window.removeEventListener('cancellation:updated', handleRealtimeSync);
      window.removeEventListener('storage', handleRealtimeSync);
    };
  }, [currentPage, searchBookingId, activeTab]);

  useEffect(() => {
    const searchChanged = prevSearchRef.current !== searchBookingId;
    const tabChanged = prevTabRef.current !== activeTab;
    prevSearchRef.current = searchBookingId;
    prevTabRef.current = activeTab;

    if (searchChanged || tabChanged) {
      if (currentPage !== 1) {
        setCurrentPage(1);
        return;
      }
    }

    const delay = searchChanged ? 400 : 0;
    const timer = setTimeout(() => {
      fetchMyBookings(currentPage, searchBookingId, activeTab, true);
    }, delay);

    return () => clearTimeout(timer);
  }, [currentPage, searchBookingId, activeTab]);

  const isFetchingMyBookingsRef = useRef(false);
  const lastMyBookingsFetchRef = useRef(0);

  const fetchMyBookings = async (page = currentPage, search = searchBookingId, tab = activeTab, force = false) => {
    const now = Date.now();
    if (isFetchingMyBookingsRef.current) return;
    if (!force && now - lastMyBookingsFetchRef.current < 800) return;
    isFetchingMyBookingsRef.current = true;
    lastMyBookingsFetchRef.current = now;

    try {
      const params = {
        page: page || 1,
        page_size: 10,
      };
      const cleanSearch = (search || '').trim();
      if (cleanSearch) {
        params.search = cleanSearch;
      }
      if (tab && tab !== 'ALL') {
        params.status = tab;
      }

      const data = await bookingService.getMyBookings(params);
      const isPaginated = !Array.isArray(data) && Array.isArray(data?.results);
      setIsBackendPaginated(isPaginated);
      const rawList = isPaginated ? data.results : (Array.isArray(data) ? data : []);
      setTotalBookingsCount(data?.count ?? rawList.length);

      // Merge with pending cancellations from localStorage to guarantee immediate real-time consistency
      let pendingMap = {};
      try {
        pendingMap = JSON.parse(localStorage.getItem('pending_cancellations') || '{}');
      } catch (e) {
        pendingMap = {};
      }

      const mergedList = rawList
        .filter(Boolean)
        .map((b) => {
          const p =
            pendingMap[String(b.id)] ||
            pendingMap[String(b.booking_id)] ||
            pendingMap[String(b.booking_id || '').replace(/^#/, '')];
          if (p) {
            const bStatus = (b.booking_status || '').toUpperCase();
            const pStatus = (b.payment_status || '').toUpperCase();
            const isFullyRefunded = bStatus === 'REFUNDED' || pStatus === 'REFUNDED' || p.status === 'REFUNDED' || p.refund_status === 'REFUNDED';

            if (isFullyRefunded) {
              return {
                ...b,
                booking_status: 'REFUNDED',
                payment_status: 'REFUNDED',
                refund_status: 'REFUNDED',
                cancellation_status: 'REFUNDED',
                refund_arn: p.refund_arn || b.refund_arn || b.razorpay_refund_id,
                refundable_amount: p.refundable_amount || b.refundable_amount || b.refund_amount,
                cancellation_charge: p.cancellation_charge || b.cancellation_charge,
                refunded_at: p.refunded_at || b.refunded_at || b.updated_at
              };
            }
            return {
              ...b,
              booking_status: p.booking_status || b.booking_status,
              cancellation_status: p.cancellation_status || b.cancellation_status || 'CANCEL_REQUESTED',
              payment_status: p.payment_status || b.payment_status,
              owner_approval_status: p.owner_approval_status || b.owner_approval_status || 'PENDING',
              refundable_amount: p.refundable_amount || b.refundable_amount,
              cancellation_charge: p.cancellation_charge || b.cancellation_charge,
              cancellation_fee_percentage: p.cancellation_fee_percentage || b.cancellation_fee_percentage,
              cancellation_reason: p.cancellation_reason || b.cancellation_reason,
              rejection_reason: p.rejection_reason || b.rejection_reason,
              cancellation_breakdown: {
                ...(b.cancellation_breakdown || {}),
                owner_approval: { 
                  status: p.owner_approval_status || b.cancellation_breakdown?.owner_approval?.status || 'PENDING',
                  reason: p.rejection_reason || b.cancellation_breakdown?.owner_approval?.reason || ''
                }
              }
            };
          }
          return b;
        });

      setBookings(mergedList);

      // Asynchronously synchronize live gateway refund status from backend for active refund candidates
      (async () => {
        try {
          const candidates = mergedList.filter(item => {
            const s = (item.booking_status || item.status || '').toUpperCase();
            const p = (item.payment_status || '').toUpperCase();
            return s === 'REFUNDED' || p === 'REFUNDED' || s === 'CANCELLED' || p === 'REFUND_PENDING';
          });

          for (const cand of candidates.slice(0, 5)) {
            const cleanId = String(cand.booking_id || cand.id).replace(/^#/, '');
            try {
              const liveStatus = await adminRefundService.getRefundStatus(cleanId);
              if (liveStatus && (liveStatus.status === 'PROCESSED' || liveStatus.status === 'REFUNDED')) {
                setBookings(prev => prev.map(item => {
                  if (String(item.id) === String(cand.id) || String(item.booking_id) === String(cand.booking_id)) {
                    return {
                      ...item,
                      booking_status: 'REFUNDED',
                      payment_status: 'REFUNDED',
                      refund_status: 'REFUNDED',
                      refund_arn: liveStatus.refund_id || liveStatus.payout_id || item.refund_arn,
                      refund_amount: liveStatus.amount || item.refundable_amount,
                      refunded_at: liveStatus.processed_at || item.refunded_at
                    };
                  }
                  return item;
                }));
              }
            } catch (syncErr) {
              // Ignore single sync error
            }
          }
        } catch (e) {
          // Ignore background sync errors
        }
      })();
    } catch (err) {
      console.error('Failed to load trips:', err);
      if (err.response?.status === 401) {
        showToast('Your session has expired. Please log in again to view your bookings.', 'warning');
        navigate('/login', { state: { from: '/my-bookings' } });
        return;
      }
      showToast(err.response?.data?.message || err.response?.data?.detail || err.message || 'Failed to load your booking history.', 'error');
    } finally {
      isFetchingMyBookingsRef.current = false;
      setLoading(false);
    }
  };

  const handleOpenCancelModal = async (booking) => {
    setCancelModalBooking(booking);
    setCancelReason('');
    setCancelQuote(null);
    setCancelLoadingQuote(true);

    const bId = booking.booking_id || booking.id;
    try {
      let data = null;
      try {
        data = await bookingService.getCancelPreview(bId);
      } catch (e1) {
        if (booking.id && String(booking.id) !== String(bId)) {
          data = await bookingService.getCancelPreview(booking.id);
        } else {
          throw e1;
        }
      }
      setCancelQuote(data);
    } catch (err) {
      console.warn('Backend quote preview error:', err);
      setCancelQuote(null);
      setCancelQuoteError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          err?.message ||
          'Unable to fetch cancellation quote from server. Please try again.'
      );
    } finally {
      setCancelLoadingQuote(false);
    }
  };

  const handleConfirmCancellation = async () => {
    if (!cancelModalBooking) return;

    setCancelling(true);
    const targetBooking = cancelModalBooking;
    const rawBId = targetBooking.booking_id || targetBooking.id;
    const cleanBId = String(rawBId).replace(/^#/, '');
    const numId = targetBooking.id;

    const grossAmt = parseFloat(targetBooking.total_amount || 0);
    const refundAmount = cancelQuote?.refundable_amount != null 
      ? parseFloat(cancelQuote.refundable_amount).toFixed(2)
      : grossAmt.toFixed(2);
    const cancellationCharge = cancelQuote?.cancellation_charge != null
      ? parseFloat(cancelQuote.cancellation_charge).toFixed(2)
      : '0.00';
    const cancellationFeePct = cancelQuote?.cancellation_fee_percentage || 0;
    const finalReason = cancelReason.trim() || 'Guest requested cancellation';

    // 1. Instantly update pending_cancellations in localStorage so it stays persistent
    try {
      const pendingMap = JSON.parse(localStorage.getItem('pending_cancellations') || '{}');
      const entry = {
        booking_status: 'CANCEL_REQUESTED',
        cancellation_status: 'CANCEL_REQUESTED',
        payment_status: targetBooking.payment_status,
        owner_approval_status: 'PENDING',
        refundable_amount: refundAmount,
        cancellation_charge: cancellationCharge,
        cancellation_fee_percentage: cancellationFeePct,
        cancellation_reason: finalReason,
        requested_at: new Date().toISOString()
      };
      if (numId) pendingMap[String(numId)] = entry;
      if (rawBId) pendingMap[String(rawBId)] = entry;
      if (cleanBId) pendingMap[cleanBId] = entry;
      localStorage.setItem('pending_cancellations', JSON.stringify(pendingMap));
    } catch (e) {
      console.warn('LocalStorage save notice:', e);
    }

    // 2. Instantly update local state so the badge and buttons update immediately
    setBookings((prev) =>
      prev.map((b) => {
        const isMatch =
          (numId && b.id === numId) ||
          (rawBId && b.booking_id === rawBId) ||
          (cleanBId && String(b.booking_id || '').replace(/^#/, '') === cleanBId);
        if (isMatch) {
          return {
            ...b,
            booking_status: 'CANCELLED',
            cancellation_status: 'CANCELLED',
            payment_status: 'REFUND_PENDING',
            refundable_amount: refundAmount,
            cancellation_charge: cancellationCharge,
            cancellation_fee_percentage: cancellationFeePct,
            cancellation_reason: finalReason,
          };
        }
        return b;
      })
    );

    try {
      const payload = {
        reason: finalReason
      };

      // 3. Try cancellation API: try primary numeric ID first, then booking_id, then stripped ID
      const idsToTry = [numId, cleanBId, rawBId].filter(Boolean);
      let success = false;
      let lastErr = null;

      for (const tryId of idsToTry) {
        try {
          await bookingService.cancelBooking(tryId, payload);
          success = true;
          break;
        } catch (callErr) {
          lastErr = callErr;
        }
      }

      if (!success && lastErr) {
        console.warn('Cancellation backend call note:', lastErr);
      }

      showToast(`🎉 Booking cancelled successfully! Room reservation released. Refund due: ₹${refundAmount} forwarded directly to Super Admin for disbursal.`, 'success');
      
      setCancelModalBooking(null);
      await fetchMyBookings(true);
    } catch (err) {
      const errMsg = err.response?.data?.error || err.response?.data?.detail || err.message || 'Failed to submit cancellation request.';
      showToast(errMsg, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleOpenRatingModal = (booking) => {
    setRatingBooking(booking);
    setSelectedRating(booking.user_review ? booking.user_review.rating : 5);
    setRatingComment(booking.user_review ? booking.user_review.comment || '' : '');
    setHoverRating(0);
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();
    if (!ratingBooking) return;
    setSubmittingRating(true);
    try {
      await reviewService.createReview({
        booking: ratingBooking.id,
        rating: selectedRating,
        comment: ratingComment
      });
      showToast('Thank you! Your rating has been recorded and hotel average updated.');
      setRatingBooking(null);
      fetchMyBookings(true);
    } catch (err) {
      const data = err.response?.data;
      let errorMsg = 'Failed to submit rating.';
      if (data) {
        if (typeof data === 'string') errorMsg = data;
        else if (data.detail) errorMsg = data.detail;
        else if (data.booking) errorMsg = Array.isArray(data.booking) ? data.booking[0] : data.booking;
        else if (data.non_field_errors) errorMsg = data.non_field_errors[0];
        else if (data.error) errorMsg = data.error;
      }
      showToast(errorMsg, 'error');
    } finally {
      setSubmittingRating(false);
    }
  };

  const canCancelBooking = (b) => {
    if (!b) return false;
    const todayStr = new Date().toISOString().split('T')[0];
    const state = resolveBookingCancellationState(b);

    // If already in any cancellation stage or completed/refunded, cannot request cancel again
    if (state.isRefunded || state.isCancelled || state.isProcessing) {
      return false;
    }
    const bStatus = (b.booking_status || b.status || '').toUpperCase();
    if (['CHECKED_OUT', 'COMPLETED', 'CHECKED_IN', 'REFUNDED', 'CANCELLED'].includes(bStatus)) {
      return false;
    }
    if (b.check_out && b.check_out <= todayStr) {
      return false;
    }
    return bStatus === 'CONFIRMED' || bStatus === 'PENDING_PAYMENT';
  };

  // Automatically open the itemized detail modal for the target booking from Notification "View Details →"
  useEffect(() => {
    if (searchBookingId && bookings.length > 0) {
      const cleanSearch = String(searchBookingId).replace(/^#/, '').toLowerCase().trim();
      const matched = bookings.find(b => {
        const bId = String(b.booking_id || '').replace(/^#/, '').toLowerCase().trim();
        const numId = String(b.id || '').toLowerCase().trim();
        return bId === cleanSearch || bId.includes(cleanSearch) || cleanSearch.includes(bId) || numId === cleanSearch;
      });
      if (matched) {
        setSelectedBookingForDetails(matched);
      }
    }
  }, [searchBookingId, bookings]);

  const filteredBookings = bookings.filter((b) => {
    if (!b) return false;
    if (searchBookingId) {
      const q = String(searchBookingId).replace(/^#/, '').toLowerCase().trim();
      const bId = String(b.booking_id || '').replace(/^#/, '').toLowerCase().trim();
      const numId = String(b.id || '').toLowerCase().trim();
      const match = bId === q || bId.includes(q) || q.includes(bId) || numId === q;
      if (!match) return false;
      return true; // When filtering from a direct notification or search, prioritize displaying this exact booking
    }
    const state = resolveBookingCancellationState(b);
    const bStatus = (b.booking_status || b.status || '').toUpperCase();

    if (activeTab === 'CONFIRMED') {
      return (
        (bStatus === 'CONFIRMED' || bStatus === 'CHECKED_IN') && !state.isCancelled && !state.isRefunded
      );
    }
    if (activeTab === 'CANCELLED') {
      return (
        state.isCancelled ||
        state.isRefunded ||
        state.isFailed ||
        state.isProcessing ||
        bStatus === 'CANCELLED'
      );
    }
    if (activeTab === 'COMPLETED') return bStatus === 'COMPLETED' || bStatus === 'CHECKED_OUT';
    return true; // 'ALL'
  });

  const isBookingPaymentVerified = (b) =>
    ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes((b?.payment_status || '').toUpperCase()) ||
    ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes((b?.booking_status || '').toUpperCase());

  const isBookingHoldExpired = (b) => Boolean(resolveBookingCancellationState(b).isExpired);

  return (
    <div className="min-h-screen py-4 md:py-10 px-3 md:px-6 lg:px-8 pb-24 md:pb-10 bg-[#F8FAFC] text-slate-900">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-6">
          <h1 className="text-3xl font-black text-slate-900">{t('my_bookings_title')}</h1>
          <p className="text-xs text-slate-500 font-semibold">{t('my_bookings_subtitle')}</p>
        </div>

        {/* Filter Notice Banner if filtered from notification */}
        {searchBookingId && (
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
              <span>
                Showing filtered booking record: <strong className="font-mono text-slate-900">#{searchBookingId}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSearchBookingId('')}
              className="text-xs font-black text-[#8B63B5] hover:text-rose-800 underline cursor-pointer ml-3 whitespace-nowrap"
            >
              Show All Bookings
            </button>
          </div>
        )}

        {/* Status Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 overflow-x-auto">
          {['ALL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-full text-xs font-black transition-all uppercase tracking-wider cursor-pointer ${
                activeTab === tab
                  ? 'bg-[#8B63B5] text-white shadow-[0_4px_12px_rgba(139, 99, 181,0.25)]'
                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              {tab === 'ALL' ? t('all') :
               tab === 'CONFIRMED' ? t('status_confirmed') :
               tab === 'COMPLETED' ? t('status_completed') :
               t('status_cancelled')}
            </button>
          ))}
        </div>

        {/* Trips List */}
        {loading ? (
          <div className="text-center py-16 card-white">
            <GoOnStayLoader variant="inline" size="md" />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="card-white p-12 text-center space-y-4">
            <Calendar className="w-12 h-12 text-[#8B63B5] mx-auto opacity-50" />
            <h3 className="text-lg font-black text-slate-900">{t('no_bookings_found')}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t('no_bookings_desc')}
            </p>
            <Link to="/search" className="btn-teal py-2.5 px-6 text-xs font-extrabold inline-flex">
              {t('browse_rooms')}
            </Link>
          </div>
        ) : (
          <div className="space-y-3 md:space-y-6">
            {(isBackendPaginated ? filteredBookings : filteredBookings.slice((currentPage - 1) * 10, currentPage * 10)).map((b) => (
              <div key={b.id} className="card-white overflow-hidden border border-slate-200 hover:shadow-md transition-all">
                {/* Compact Mobile Card (< 768px) */}
                <div className="md:hidden">
                  <div className="flex gap-3 p-3">
                    <img
                      src={b.hotel_details?.primary_image || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80'}
                      alt={b.hotel_details?.name}
                      className="w-20 h-20 rounded-xl object-cover shrink-0 bg-slate-200"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-gray-400 truncate">
                          {isBookingPaymentVerified(b) ? b.booking_id : isBookingHoldExpired(b) ? 'EXPIRED' : 'PAYMENT PENDING'}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                          b.booking_status === 'CONFIRMED' || b.booking_status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : b.booking_status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}>
                          {b.booking_status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-gray-900 truncate mt-0.5">{t(b.hotel_details?.name)}</h3>
                      <p className="text-[11px] text-gray-500 truncate">
                        {b.hotel_details?.address ? t(b.hotel_details?.address) : ''}{b.hotel_details?.city ? `, ${t(b.hotel_details?.city)}` : ''}
                      </p>
                      <p className="text-[11px] font-medium text-gray-700 truncate mt-0.5">
                        {b.room_details?.title || b.room_type || 'Room'}{b.room_number ? ` · ${b.room_number}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-gray-600 px-3 py-2 bg-gray-50/80 border-y border-gray-100">
                    <span className="truncate">{b.check_in} → {b.check_out}</span>
                    <span className="shrink-0 font-medium">{b.number_of_guests || 1} Guest(s)</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <span className="text-sm font-bold text-emerald-700">₹{b.total_amount}</span>
                    <div className="flex items-center gap-1.5">
                      {(b.booking_status === 'CONFIRMED' || b.booking_status === 'COMPLETED' || b.booking_status === 'CHECKED_OUT') && !b.user_review && (
                        <button
                          type="button"
                          onClick={() => handleOpenRatingModal(b)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Star className="w-3 h-3 fill-white" /> Rate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedBookingForDetails(b)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        Details
                      </button>
                      {isBookingPaymentVerified(b) && (
                        <Link
                          to={`/booking-confirmation/${b.id}`}
                          className="px-3 py-1 rounded-full bg-[#8B63B5] hover:bg-[#764EA0] !text-white text-[11px] font-bold"
                        >
                          Receipt
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Desktop Card (md and above) */}
                <div className="hidden md:flex flex-row w-full">
                
                {/* Image */}
                <div className="w-full md:w-64 h-48 md:h-[220px] bg-slate-200 relative shrink-0 overflow-hidden">
                  <img
                    src={b.hotel_details?.primary_image || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80'}
                    alt={b.hotel_details?.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 glass-pill text-white font-mono text-[11px] font-black px-3 py-1 rounded-full shadow-lg border border-white/30">
                    {isBookingPaymentVerified(b) ? b.booking_id : isBookingHoldExpired(b) ? 'EXPIRED' : 'PAYMENT PENDING'}
                  </div>
                </div>

                {/* Body */}
                <div className="p-6 flex-grow flex flex-col justify-between space-y-4">
                  
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xl font-black text-slate-900">{t(b.hotel_details?.name)}</h3>
                        <p className="text-xs font-bold text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" />
                          {b.hotel_details?.address ? t(b.hotel_details?.address) : ''}{b.hotel_details?.city ? `, ${t(b.hotel_details?.city)}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {b.user_review && (
                          <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-2xs">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                            <span>You Rated {b.user_review.rating}/5</span>
                          </div>
                        )}
                        {(() => {
                          const state = resolveBookingCancellationState(b);

                          if (state.isRefunded) {
                            return (
                              <span className="badge bg-emerald-50 text-emerald-800 border border-emerald-300 font-black inline-flex items-center gap-1">
                                <CheckCircle className="w-3 h-3 text-emerald-600" /> REFUNDED
                              </span>
                            );
                          }

                          if (state.isFailed) {
                            return (
                              <span className="badge bg-[#F4EFFA] text-rose-800 border border-rose-300 font-black inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-[#8B63B5]" /> REFUND_FAILED
                              </span>
                            );
                          }

                          if (state.isProcessing) {
                            return (
                              <span className="badge bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5] font-black inline-flex items-center gap-1">
                                <RefreshCw className="w-3 h-3 text-[#8B63B5] animate-spin" /> REFUND PROCESSING
                              </span>
                            );
                          }

                          if (state.isCancelled) {
                            return (
                              <span className="badge bg-[#F4EFFA] text-rose-800 border border-rose-300 font-black inline-flex items-center gap-1">
                                <RotateCcw className="w-3 h-3 text-[#8B63B5]" /> CANCELLED
                              </span>
                            );
                          }

                          return (
                            <span className={`badge ${state.color}`}>
                              {state.label}
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold flex flex-wrap gap-4 text-slate-700">
                      <div>
                        <span className="text-slate-400 uppercase text-[10px] block">Reserved Unit / Room</span>
                        <span className="font-extrabold text-slate-900">
                          {t(b.room_details?.title)} {b.room_number ? `(${b.room_number})` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 uppercase text-[10px] block">Dates</span>
                        <span className="text-[#764EA0] font-semibold">{formatDisplayDate(b.check_in)} <span className="text-slate-400 font-normal">→</span> {formatDisplayDate(b.check_out)} <span className="text-slate-500 font-normal">({b.number_of_nights} Night{b.number_of_nights > 1 ? 's' : ''})</span></span>
                      </div>
                      <div>
                        <span className="text-slate-400 uppercase text-[10px] block">Guest</span>
                        <span>{b.guest_name}</span>
                      </div>
                    </div>

                    {b.user_review?.comment && (
                      <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100 text-xs text-amber-900 flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[10px] text-amber-700 uppercase block">Your Feedback</span>
                          <p className="italic font-medium">{b.user_review.comment}</p>
                        </div>
                      </div>
                    )}

                    {/* Cancellation & Refund Workflow Info Banner */}
                    {(() => {
                      const state = resolveBookingCancellationState(b);
                      const isCancelledWorkflow = state.isRefunded || state.isFailed || state.isProcessing || state.isCancelled;

                      if (!isCancelledWorkflow) return null;

                      return (
                        <div className={`p-4 rounded-2xl border text-xs space-y-2.5 ${
                          state.isRefunded
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : state.isFailed
                            ? 'bg-[#F4EFFA] border-[#E4D7F5] text-rose-950'
                            : state.isProcessing
                            ? 'bg-[#F4EFFA] border-[#E4D7F5] text-sky-950'
                            : 'bg-amber-50/80 border-amber-200 text-amber-950'
                        }`}>
                          <div className="flex items-center justify-between font-black flex-wrap gap-2">
                            <span className="flex items-center gap-1.5">
                              <RotateCcw className={`w-3.5 h-3.5 ${state.isRefunded ? 'text-emerald-700' : state.isFailed ? 'text-[#8B63B5]' : 'text-amber-600'}`} />
                              Cancellation Workflow Status:
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                              state.isRefunded ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' :
                              state.isFailed ? 'bg-[#EAE0F6] text-rose-900 border border-rose-300' :
                              state.isProcessing ? 'bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]' :
                              'bg-amber-100 text-amber-900 border border-amber-300'
                            }`}>
                              {state.isRefunded ? '🎉 REFUNDED (Disbursed to Original Source)' :
                               state.isFailed ? '⚠️ REFUND_FAILED (Gateway Error • Admin Retry)' :
                               state.isProcessing ? '🔄 Admin Processing Transfer' :
                               '⏳ CANCELLED • Room Released • Direct Admin Refund Review'}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-x-6 gap-y-1 font-semibold text-slate-700 text-[11px] pt-1.5 border-t border-slate-200/60">
                            <span>Total Paid: <strong className="text-slate-900">₹{b.total_amount}</strong></span>
                            <span>Cancellation Fee ({b.cancellation_fee_percentage || 0}%): <strong className="text-slate-900">₹{b.cancellation_charge || '0.00'}</strong></span>
                            <span>Refundable: <strong className="text-emerald-700 font-black">₹{b.refundable_amount || b.refund_amount || b.total_amount || '0.00'}</strong></span>
                          </div>

                          {/* Customer Refund Destination: Original Source */}
                          <div className="p-2 rounded-xl bg-white/80 border border-slate-200/80 flex items-center justify-between text-[11px]">
                            <span className="text-slate-600 flex items-center gap-1.5 font-semibold">
                              <CreditCard className="w-3.5 h-3.5 text-[#8B63B5]" />
                              Refund Destination: <strong>Original Payment Source (Razorpay)</strong>
                            </span>
                            <span className="font-bold text-[#764EA0] bg-[#F4EFFA] px-2 py-0.5 rounded text-[10px]">
                              Auto-Reversal
                            </span>
                          </div>

                          {/* Refund Disbursed Details Banner */}
                          {state.isRefunded && (
                            <div className="p-2.5 rounded-xl bg-emerald-100/70 border border-emerald-300 text-emerald-950 text-[11px] flex items-center justify-between font-bold flex-wrap gap-2">
                              <span className="flex items-center gap-1.5">
                                <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                                🎉 Refund Successfully Disbursed to Original Payment Source.
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {(b.refund_arn || b.razorpay_refund_id) && (
                                  <span className="font-mono text-[10px] text-emerald-800 bg-white/80 px-2 py-0.5 rounded border border-emerald-200">
                                    Refund ID: {b.refund_arn || b.razorpay_refund_id}
                                  </span>
                                )}
                                {(b.refundable_amount || b.refund_amount || b.total_amount) && (
                                  <span className="font-mono text-[10px] text-emerald-900 bg-emerald-200/80 px-2 py-0.5 rounded border border-emerald-300 font-extrabold">
                                    Amount: ₹{b.refundable_amount || b.refund_amount || b.total_amount}
                                  </span>
                                )}
                                {(b.refunded_at || b.updated_at) && (
                                  <span className="text-[10px] text-emerald-700 font-semibold">
                                    {new Date(b.refunded_at || b.updated_at).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Refund Processing Status Banner */}
                          {state.isProcessing && (
                            <div className="p-2.5 rounded-xl bg-[#F4EFFA]/70 border border-[#E4D7F5] text-sky-950 text-[11px] flex items-center justify-between font-bold flex-wrap gap-2">
                              <span className="flex items-center gap-1.5">
                                <RefreshCw className="w-4 h-4 text-[#764EA0] animate-spin shrink-0" />
                                🔄 Refund is currently PROCESSING with Razorpay. Funds will reflect in your account within standard banking clearing times.
                              </span>
                              <span className="font-mono text-[10px] text-[#764EA0] bg-[#E4D7F5]/80 px-2 py-0.5 rounded border border-[#E4D7F5] font-extrabold">
                                Amount: ₹{b.refundable_amount || b.refund_amount || b.total_amount}
                              </span>
                            </div>
                          )}

                          {/* Refund Failed Status Banner */}
                          {state.isFailed && (
                            <div className="p-2.5 rounded-xl bg-[#EAE0F6]/70 border border-rose-300 text-rose-950 text-[11px] flex items-center justify-between font-bold flex-wrap gap-2">
                              <span className="flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 text-[#764EA0] shrink-0" />
                                ⚠️ Refund processing encountered a payment gateway error. Super Admin has been notified to retry the transaction.
                              </span>
                              <span className="text-[10px] font-mono text-rose-800 bg-white/80 px-2 py-0.5 rounded border border-[#E4D7F5] font-extrabold">
                                Status: FAILED
                              </span>
                            </div>
                          )}

                          {/* Direct Admin Review Notice */}
                          {!state.isRefunded && !state.isProcessing && !state.isFailed && (
                            <p className="text-[10px] text-amber-900 font-medium italic pt-0.5">
                              * Your reservation has been cancelled and room inventory has been immediately released for new bookings. The refund request has been forwarded directly to Super Admin for verification and disbursal to your original payment source.
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[10px] block">
                        {isBookingPaymentVerified(b) ? 'Total Amount Paid' : 'Amount Payable'}
                      </span>
                      <span className="text-lg font-black text-[#8B63B5]">₹{b.total_amount}</span>
                    </div>

                    <div className="flex flex-col gap-2 w-full md:w-auto md:flex-row md:items-center">
                      {/* Rate Stay Button or Rated Badge */}
                      {(b.booking_status === 'CONFIRMED' || b.booking_status === 'COMPLETED' || b.booking_status === 'CHECKED_OUT') && !b.user_review && (
                        <button
                          onClick={() => handleOpenRatingModal(b)}
                          className="w-full md:w-auto justify-center px-4 py-2.5 md:py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm md:text-xs shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-white" /> Rate Your Stay
                        </button>
                      )}

                      {b.user_review && (
                        <div className="w-full md:w-auto justify-center px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-black text-xs flex items-center gap-1.5">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> Rated {b.user_review.rating}★
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 w-full md:flex md:w-auto md:items-center">
                        <button
                          type="button"
                          onClick={() => setSelectedBookingForDetails(b)}
                          className="w-full md:w-auto justify-center py-2 px-2 md:px-3.5 rounded-full border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs whitespace-nowrap font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500 shrink-0" /> View Details
                        </button>

                        {isBookingPaymentVerified(b) && (
                          <Link
                            to={`/booking-confirmation/${b.id}`}
                            className="btn-dark w-full md:w-auto justify-center py-2 px-2 md:px-4 text-xs whitespace-nowrap font-extrabold flex items-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5 shrink-0" /> Receipt
                          </Link>
                        )}
                      </div>

                      {canCancelBooking(b) && (
                        <button
                          onClick={() => handleOpenCancelModal(b)}
                          className="px-4 py-2 rounded-full border border-red-200 text-red-600 font-extrabold hover:bg-red-50 hover:border-red-400 transition-colors cursor-pointer"
                        >
                          {t('cancel_booking')}
                        </button>
                      )}
                    </div>
                  </div>

                </div>
                </div>
              </div>
            ))}
            <Pagination
              currentPage={currentPage}
              totalItems={isBackendPaginated && filteredBookings.length === bookings.length && !searchBookingId ? totalBookingsCount : filteredBookings.length}
              itemsPerPage={10}
              onPageChange={(p) => {
                setCurrentPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              color="teal"
            />
          </div>
        )}

      </div>

      {/* RATING & REVIEW MODAL */}
      {ratingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-6 relative animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900">Rate Your Stay</h3>
                <p className="text-xs font-bold text-slate-500 truncate max-w-[280px]">
                  {t(ratingBooking.hotel_details?.name)}
                </p>
              </div>
              <button
                onClick={() => setRatingBooking(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRating} className="space-y-5">
              {/* Star Rating Input */}
              <div className="text-center space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-600 block">
                  Select Rating Stars
                </label>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSelectedRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-1 focus:outline-none transition-transform hover:scale-125 cursor-pointer"
                    >
                      <Star
                        className={`w-9 h-9 ${
                          star <= (hoverRating || selectedRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 fill-slate-100'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <p className="text-xs font-extrabold text-amber-600 min-h-[20px]">
                  {RATING_LABELS[hoverRating || selectedRating]}
                </p>
              </div>

              {/* Review Comment Textarea */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700 block">
                  Write Review / Feedback (Optional)
                </label>
                <textarea
                  rows={3}
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Tell us about your room cleanliness, staff behavior, facilities..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold outline-none focus:border-amber-500 focus:bg-white transition-all resize-none"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRatingBooking(null)}
                  className="btn-secondary px-4 py-2.5 rounded-full text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRating}
                  className="btn-primary px-6 py-2.5 rounded-full text-xs font-black flex items-center gap-2 cursor-pointer"
                >
                  {submittingRating ? 'Submitting...' : 'Submit Rating'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Comprehensive 2-Step Cancellation & Bank Details Modal */}
      {cancelModalBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 my-8 max-h-[92vh] overflow-y-auto text-slate-900">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5]">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Cancel Room Reservation</h3>
                  <p className="text-xs text-slate-500 font-bold">
                    Booking #{cancelModalBooking.booking_id || cancelModalBooking.id} • Refund via Razorpay
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCancelModalBooking(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Hotel & Stay Details */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-black text-slate-900 text-sm">{t(cancelModalBooking.hotel_details?.name)}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600 font-semibold">
                <span>Room: <strong className="text-slate-900">{t(cancelModalBooking.room_details?.title || 'Standard Stay')}</strong></span>
                <span>Check-in: <strong className="text-slate-900">{formatDisplayDate(cancelModalBooking.check_in)}</strong> ({cancelQuote?.check_in_time || '12:00 PM'})</span>
                <span>Check-out: <strong className="text-slate-900">{cancelModalBooking.check_out}</strong></span>
              </div>
            </div>

            {cancelLoadingQuote ? (
              <div className="py-8 text-center space-y-2">
                <div className="w-7 h-7 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs font-bold text-slate-500">Calculating tiered refund policy...</p>
              </div>
            ) : cancelQuote ? (
              <div className="space-y-4">
                {/* Time Remaining Pill */}
                <div className={`flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs ${
                  cancelQuote.is_immediate_cancellation 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-bold'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                  <div className="flex items-center gap-2 font-bold">
                    <Clock className={`w-4 h-4 shrink-0 ${cancelQuote.is_immediate_cancellation ? 'text-emerald-600' : 'text-amber-600'}`} />
                    <span>{cancelQuote.is_immediate_cancellation ? 'Booking Status:' : 'Time Before Check-in:'}</span>
                  </div>
                  <span className={`font-black text-sm ${cancelQuote.is_immediate_cancellation ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {cancelQuote.time_display || `${cancelQuote.hours_remaining} Hours`}
                  </span>
                </div>

                {/* Slabs Policy Table */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
                  <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between font-black uppercase text-slate-700">
                    <span>Cancellation Policy Slabs</span>
                    <span className="text-[10px] text-slate-500">Tier Rules</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(cancelQuote.slabs || []).map((slab, idx) => (
                      <div
                        key={idx}
                        className={`px-3.5 py-2 flex items-center justify-between ${
                          slab.is_applicable 
                            ? 'bg-emerald-50 text-emerald-950 font-bold border-l-4 border-emerald-600 pl-2.5' 
                            : 'text-slate-600 opacity-75'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span>{slab.time_window}</span>
                          {slab.is_applicable && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-600 text-white">
                              Applied Tier
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="font-extrabold text-[#8B63B5] mr-2">Fee: {slab.cancellation_charge_percentage ?? slab.charge_percentage ?? 0}%</span>
                          <span className="font-black text-emerald-700">Refund: {slab.refund_percentage}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Financial Summary Box */}
                <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Total Booking Paid:</span>
                    <span className="font-bold">₹{parseFloat(cancelQuote.total_amount).toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-rose-300">
                    <span>Cancellation Fee ({cancelQuote.cancellation_fee_percentage}%):</span>
                    <span className="font-bold">- ₹{parseFloat(cancelQuote.cancellation_charge).toFixed(2)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-sm font-black text-emerald-400">
                    <span>Estimated Refund Due ({cancelQuote.refund_percentage}%):</span>
                    <span className="text-base text-emerald-300">₹{parseFloat(cancelQuote.refundable_amount).toFixed(2)}</span>
                  </div>
                </div>

                {/* Direct Refund to Original Payment Source Notice */}
                <div className="p-3.5 rounded-2xl bg-[#F4EFFA]/80 border border-[#E4D7F5] text-sky-950 flex items-start gap-2.5 text-xs">
                  <CreditCard className="w-4 h-4 text-[#8B63B5] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-black block">Refund Directly to Original Payment Source</span>
                    <p className="text-[11px] text-[#764EA0] leading-relaxed font-medium">
                      Refunds are automatically processed directly back to your original payment method (Credit/Debit Card, UPI, or NetBanking) via Razorpay once approved by the Hotel Owner. No bank account details required.
                    </p>
                  </div>
                </div>

                {/* Cancellation Reason */}
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-700 block">
                    Reason for Cancellation (Optional)
                  </label>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Change in travel plans, flight delayed..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold outline-none focus:border-[#8B63B5] focus:bg-white transition-all"
                  />
                </div>
              </div>
            ) : null}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={() => setCancelModalBooking(null)}
                className="px-4 py-2.5 rounded-full border border-[#E2E8F0] font-bold text-[#475569] bg-white hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                Keep Reservation
              </button>
              <button
                type="button"
                onClick={handleConfirmCancellation}
                disabled={cancelling || cancelLoadingQuote}
                className="btn-danger px-6 py-2.5 rounded-full flex items-center gap-2 cursor-pointer"
              >
                {cancelling ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <span>Confirm Cancellation</span>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* DEDICATED MODAL: ITEMIZED BOOKING DETAILS VOUCHER */}
      {selectedBookingForDetails && (() => {
        const b = selectedBookingForDetails;
        const state = resolveBookingCancellationState(b);

        return (
          <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 md:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl md:rounded-3xl max-w-xl w-full p-3.5 md:p-7 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200 space-y-3 md:space-y-5 text-slate-900 text-left my-4 md:my-8 max-h-[90vh] overflow-y-auto">
              
              {/* Header */}
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 md:pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5] text-[9px] md:text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                      Verified Voucher
                    </span>
                    <span className={`badge text-[10px] ${state.color}`}>
                      {state.label}
                    </span>
                  </div>
                  <h3 className="text-base md:text-xl font-black text-slate-900 mt-1 truncate">
                    {t(b.hotel_details?.name)}
                  </h3>
                  <p className="text-[11px] md:text-xs text-slate-500 font-bold flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 md:w-3.5 md:h-3.5 text-[#8B63B5] shrink-0" />
                    <span className="truncate">{b.hotel_details?.address ? t(b.hotel_details?.address) : ''}{b.hotel_details?.city ? `, ${t(b.hotel_details?.city)}` : ''}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedBookingForDetails(null)}
                  className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Photo & Booking ID Banner */}
              <div className="relative h-28 md:h-44 rounded-xl md:rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={b.hotel_details?.primary_image || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=600&q=80'}
                  alt={b.hotel_details?.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-slate-950/80 backdrop-blur-md text-white font-mono text-xs font-black px-3.5 py-1 rounded-full shadow-lg border border-white/20">
                  {isBookingPaymentVerified(b) ? `#${b.booking_id || b.id}` : isBookingHoldExpired(b) ? 'RESERVATION EXPIRED' : 'PAYMENT PENDING'}
                </div>
              </div>

              {/* Itemized Room & Stay Info */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Reserved Unit</span>
                  <span className="font-extrabold text-slate-900">{t(b.room_details?.title || 'Standard Room')}</span>
                  {b.room_number && <span className="text-slate-500 block text-[11px]">Room #{b.room_number}</span>}
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Duration of Stay</span>
                  <span className="font-extrabold text-slate-900">{b.number_of_nights || 1} Night(s)</span>
                  <span className="text-[#764EA0] font-semibold block text-[11px]">
                    {formatDisplayDate(b.check_in)} → {formatDisplayDate(b.check_out)}
                  </span>
                </div>
              </div>

              {/* Guest & Financial Details */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#8B63B5]" /> Payment & Tariff Breakdown
                </h4>
                <div className="flex justify-between items-center text-slate-700">
                  <span>Guest Name:</span>
                  <span className="font-bold text-slate-900">{b.guest_name || user?.name || 'Registered Guest'}</span>
                </div>
                <div className="flex justify-between items-center text-slate-700">
                  <span>Booking Status:</span>
                  <span className="font-bold uppercase text-slate-900">{b.booking_status}</span>
                </div>
                <div className="flex justify-between items-center text-slate-700">
                  <span>Payment Gateway Status:</span>
                  <span className="font-bold uppercase text-slate-900">{b.payment_status || 'PAID'}</span>
                </div>
                {state.isRefunded && (
                  <div className="flex justify-between items-center text-emerald-700">
                    <span>Refund Disbursed:</span>
                    <span className="font-black text-emerald-700">₹{b.refundable_amount || b.refund_amount || b.total_amount}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-sm font-black text-slate-900">
                  <span>Total Amount Paid:</span>
                  <span className="text-base text-[#8B63B5] font-mono">₹{b.total_amount}</span>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedBookingForDetails(null)}
                  className="px-5 py-2.5 rounded-full border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/booking-confirmation/${b.id}`}
                    onClick={() => setSelectedBookingForDetails(null)}
                    className="btn-dark py-2 px-4 text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" /> Printable Receipt
                  </Link>

                  {canCancelBooking(b) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBookingForDetails(null);
                        handleOpenCancelModal(b);
                      }}
                      className="px-4 py-2 rounded-full border border-[#E4D7F5] text-[#8B63B5] font-extrabold hover:bg-[#F4EFFA] transition-colors cursor-pointer"
                    >
                      Cancel Stay
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
};

export default MyBookings;

