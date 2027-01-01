import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  CreditCard, ShieldCheck, Lock, ArrowLeft, RefreshCw, AlertOctagon, X,
  CheckCircle, HelpCircle, Clock, AlertTriangle, Search
} from 'lucide-react';
import api from '../services/api';
import { paymentService, bookingService, roomService } from '../services';
import { useAuth } from '../context/AuthContext';
import { loadRazorpay } from '../utils/loadRazorpay';
import { checkoutKeyError } from '../utils/checkoutKey';
import { useLanguage } from '../context/LanguageContext';
import { parseApiError } from '../utils/errorHandler';
import GoOnStayLoader from '../components/GoOnStayLoader';

const PaymentPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const { t } = useLanguage();

  const bookingIdFromUrl = searchParams.get('booking_id');

  const [paymentOrder, setPaymentOrder] = useState(null);
  const [bookingDetails, setBookingDetails] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [verifying, setVerifying] = useState(false);

  // 5-Minute Hold Countdown State (sourced strictly from backend hold_expires_at)
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);
  const [secondsRemaining, setSecondsRemaining] = useState(null);
  const [holdExpired, setHoldExpired] = useState(false);
  const [errorState, setErrorState] = useState(null);

  // Payment Failure Modal State
  const [showFailModal, setShowFailModal] = useState(false);
  const [failureMessage, setFailureMessage] = useState('');
  const [failureCode, setFailureCode] = useState('');
  const [retrying, setRetrying] = useState(false);

  const hasInitiatedRef = useRef(false);
  const hasHandledExpiryRef = useRef(false);

  const isBookingPaid = (b) =>
    ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes((b?.payment_status || '').toUpperCase()) ||
    ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes((b?.booking_status || '').toUpperCase());

  const isBookingExpired = (b, order = null) => {
    const bStatus = (b?.booking_status || '').toUpperCase();
    const hStatus = (order?.hold_status || b?.hold_status || '').toUpperCase();
    const exp = order?.hold_expires_at || b?.hold_expires_at;
    if (bStatus === 'EXPIRED' || hStatus === 'EXPIRED' || bStatus === 'CANCELLED') return true;
    if (exp && new Date(exp).getTime() <= Date.now()) return true;
    return false;
  };

  const formatCountdown = (totalSeconds) => {
    if (totalSeconds === null || totalSeconds === undefined) return '--:--';
    const clamped = Math.max(0, totalSeconds);
    const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
    const secs = String(clamped % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const refreshRoomAvailability = async (b) => {
    const roomId = b?.room || b?.room_details?.id;
    const checkIn = b?.check_in;
    const checkOut = b?.check_out;
    if (!roomId || !checkIn || !checkOut) return;
    try {
      await roomService.checkAvailability({
        room_id: roomId,
        check_in: checkIn,
        check_out: checkOut,
        rooms: 1,
      });
      window.dispatchEvent(new CustomEvent('room:availability_refreshed', { detail: { roomId, checkIn, checkOut } }));
    } catch (err) {
      console.warn('Availability refresh after hold expiry failed:', err);
    }
  };

  const handleHoldTimerExpired = async () => {
    if (hasHandledExpiryRef.current) return;
    hasHandledExpiryRef.current = true;
    setShowFailModal(false);
    setHoldExpired(true);
    setSecondsRemaining(0);

    try {
      const latest = await bookingService.getBookingById(bookingIdFromUrl);
      setBookingDetails(latest);
      if (isBookingPaid(latest)) {
        navigate(`/booking-confirmation/${latest.booking_id}`, { replace: true });
        return;
      }
      await refreshRoomAvailability(latest);
    } catch (err) {
      console.warn('Failed to re-fetch booking status on hold expiry:', err);
      await refreshRoomAvailability(bookingDetails);
    }
  };

  useEffect(() => {
    hasInitiatedRef.current = false;
    hasHandledExpiryRef.current = false;
    setHoldExpired(false);
    setHoldExpiresAt(null);
    setSecondsRemaining(null);
    setErrorState(null);
    if (bookingIdFromUrl && !hasInitiatedRef.current) {
      hasInitiatedRef.current = true;
      initiatePaymentOrder(bookingIdFromUrl);
    } else if (!bookingIdFromUrl) {
      setLoadingOrder(false);
    }
  }, [bookingIdFromUrl]);

  useEffect(() => {
    if (!holdExpiresAt || holdExpired) return;

    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000));
      setSecondsRemaining(diff);
      if (diff <= 0) {
        handleHoldTimerExpired();
      }
    };

    tick();
    const timerId = setInterval(tick, 1000);
    return () => clearInterval(timerId);
  }, [holdExpiresAt, holdExpired]);

  const initiatePaymentOrder = async (bId) => {
    setLoadingOrder(true);
    setShowFailModal(false);
    setErrorState(null);
    let bookingData = null;

    try {
      bookingData = await bookingService.getBookingById(bId);
      setBookingDetails(bookingData);

      if (isBookingPaid(bookingData)) {
        navigate(`/booking-confirmation/${bookingData.booking_id}`, { replace: true });
        return;
      }

      if (isBookingExpired(bookingData)) {
        hasHandledExpiryRef.current = true;
        setHoldExpired(true);
        setHoldExpiresAt(bookingData.hold_expires_at || null);
        setSecondsRemaining(0);
        await refreshRoomAvailability(bookingData);
        return;
      }
    } catch (bookingErr) {
      const status = bookingErr.response?.status;
      if (status === 401) {
        setErrorState({
          type: 'SESSION',
          title: 'Session Expired',
          message: 'Your login session has expired. Please log in again to complete your payment.',
        });
        setLoadingOrder(false);
        return;
      }
      if (status === 404) {
        setErrorState({
          type: 'INVALID',
          title: 'Invalid Booking',
          message: 'We could not find this booking reservation. It may have been removed or is invalid.',
        });
        setLoadingOrder(false);
        return;
      }
      if (!bookingErr.response) {
        setErrorState({
          type: 'NETWORK',
          title: 'Network Connection Error',
          message: 'Unable to reach the server. Please check your internet connection and try again.',
        });
        setLoadingOrder(false);
        return;
      }
    }

    try {
      const orderData = await paymentService.createOrder(bId);
      const expiresAt = orderData?.hold_expires_at || bookingData?.hold_expires_at || null;

      if (isBookingExpired(bookingData, orderData)) {
        hasHandledExpiryRef.current = true;
        setHoldExpired(true);
        setHoldExpiresAt(expiresAt);
        setSecondsRemaining(0);
        await refreshRoomAvailability(bookingData);
        return;
      }

      setPaymentOrder(orderData);
      if (expiresAt) {
        setHoldExpiresAt(expiresAt);
        setSecondsRemaining(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
      }
    } catch (err) {
      console.error('Failed to create Razorpay payment order:', err);
      const status = err.response?.status;
      const msg = err.response?.data?.error || err.response?.data?.detail || 'Failed to initialize payment gateway order.';
      const lowerMsg = msg.toLowerCase();

      if (status === 401) {
        setErrorState({
          type: 'SESSION',
          title: 'Session Expired',
          message: 'Your login session has expired. Please log in again to complete your payment.',
        });
      } else if (status === 404) {
        setErrorState({
          type: 'INVALID',
          title: 'Invalid Booking',
          message: 'We could not find this booking reservation.',
        });
      } else if (status === 410 || lowerMsg.includes('expired') || lowerMsg.includes('hold')) {
        hasHandledExpiryRef.current = true;
        setHoldExpired(true);
        setSecondsRemaining(0);
        await refreshRoomAvailability(bookingData);
      } else if (status === 409 && lowerMsg.includes('already') && lowerMsg.includes('paid')) {
        navigate(`/booking-confirmation/${bId}`, { replace: true });
      } else if (!err.response) {
        setErrorState({
          type: 'NETWORK',
          title: 'Network Connection Error',
          message: 'Unable to connect to the payment service. Please check your internet connection and retry.',
        });
      } else {
        showToast(msg, 'error');
        setFailureMessage(msg);
        setFailureCode('ORDER_INIT_FAILED');
        setShowFailModal(true);
      }
    } finally {
      setLoadingOrder(false);
    }
  };

  const handleOpenRazorpayCheckout = async () => {
    if (holdExpired || (holdExpiresAt && new Date(holdExpiresAt).getTime() <= Date.now())) {
      await handleHoldTimerExpired();
      return;
    }
    if (!paymentOrder) {
      showToast('Payment order details not ready.', 'error');
      return;
    }

    const keyError = checkoutKeyError(paymentOrder.key_id, paymentOrder.order_id);
    if (keyError) {
      showToast(keyError, 'error');
      return;
    }
    const sdkLoaded = await loadRazorpay();
    if (!sdkLoaded || !window.Razorpay) {
      const msg = 'Razorpay Checkout SDK script failed to load. Please check your internet connection.';
      showToast(msg, 'error');
      setFailureMessage(msg);
      setFailureCode('SDK_MISSING');
      setShowFailModal(true);
      return;
    }

    const prefillData = {
      name: paymentOrder.customer?.name || user?.first_name || 'Guest User',
      email: paymentOrder.customer?.email || user?.email || '',
      contact: paymentOrder.customer?.phone || user?.phone_number || '9876543210',
    };

    const options = {
      key: paymentOrder.key_id,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      name: "Book My Room",
      description: `Stay Reservation - ${paymentOrder.booking_id}`,
      image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=120&q=80",
      order_id: paymentOrder.order_id,
      prefill: prefillData,
      handler: async function (response) {
        // Razorpay successful checkout callback - Verify server-side signature
        setVerifying(true);
        try {
          const verifyData = await paymentService.verifyPayment({
            booking_id: paymentOrder.booking_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });

          showToast('Payment verified successfully! Reservation confirmed.');
          // Redirect directly to booking confirmation page with autoPrint in state
          navigate(`/booking-confirmation/${verifyData.booking_id}`, {
            state: { autoPrint: true }
          });
        } catch (err) {
          console.error('Signature verification error:', err);
          const status = err.response?.status;
          const msg = err.response?.data?.error || err.response?.data?.detail || 'Server-side payment verification failed. Security signature invalid.';
          const lowerMsg = msg.toLowerCase();

          if (status === 409 && (lowerMsg.includes('already') || lowerMsg.includes('duplicate'))) {
            showToast('Payment already verified! Redirecting to your booking confirmation...');
            navigate(`/booking-confirmation/${paymentOrder.booking_id || bookingIdFromUrl}`, { replace: true });
            return;
          }
          if (status === 410 || lowerMsg.includes('expired')) {
            await handleHoldTimerExpired();
            return;
          }

          showToast(msg, 'error');
          setFailureMessage(msg);
          setFailureCode(status === 401 ? 'SESSION_EXPIRED' : 'SIGNATURE_MISMATCH');
          setShowFailModal(true);
        } finally {
          setVerifying(false);
        }
      },
      notes: {
        booking_id: paymentOrder.booking_id,
      },
      theme: {
        color: '#8B63B5',
      },
      modal: {
        ondismiss: function () {
          const msg = 'Payment checkout was cancelled or closed before completing transaction.';
          setFailureMessage(msg);
          setFailureCode('USER_CANCELLED');
          setShowFailModal(true);
        }
      }
    };

    try {
      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', function (response) {
        console.error('Razorpay payment.failed event:', response);
        const reason = response.error?.description || 'Transaction declined by bank or card issuer.';
        const code = response.error?.code || 'PAYMENT_FAILED';
        setFailureMessage(reason);
        setFailureCode(code);
        setShowFailModal(true);
      });

      rzp.open();
    } catch (err) {
      console.error('Error opening Razorpay modal:', err);
      const msg = 'Could not launch Razorpay secure checkout window.';
      setFailureMessage(msg);
      setFailureCode('MODAL_LAUNCH_ERROR');
      setShowFailModal(true);
    }
  };

  const handleRetryPayment = async () => {
    if (!bookingIdFromUrl) return;
    if (holdExpired || (holdExpiresAt && new Date(holdExpiresAt).getTime() <= Date.now())) {
      setShowFailModal(false);
      await handleHoldTimerExpired();
      return;
    }
    setRetrying(true);
    try {
      const orderData = await paymentService.retryPayment(bookingIdFromUrl);
      if (isBookingExpired(bookingDetails, orderData)) {
        setShowFailModal(false);
        await handleHoldTimerExpired();
        return;
      }
      setPaymentOrder(orderData);
      // Never reset or extend the original 5-minute countdown
      if (!holdExpiresAt && orderData?.hold_expires_at) {
        setHoldExpiresAt(orderData.hold_expires_at);
      }
      setShowFailModal(false);
      setFailureMessage('');
      setFailureCode('');
      showToast('Payment session ready. Complete payment before the timer expires.');
    } catch (err) {
      console.error('Retry order failed:', err);
      const status = err.response?.status;
      const parsed = parseApiError(err, 'Failed to retry payment order.');
      if (status === 410 || status === 400 || status === 409) {
        if ((parsed.message || '').toLowerCase().includes('expired')) {
          setShowFailModal(false);
          await handleHoldTimerExpired();
          return;
        }
      }
      showToast(parsed.message, 'error');
    } finally {
      setRetrying(false);
    }
  };

  if (loadingOrder) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <GoOnStayLoader variant="inline" size="lg" />
      </div>
    );
  }

  if (errorState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="card-white p-8 max-w-md w-full text-center space-y-4 border border-slate-200 shadow-xl">
          <AlertOctagon className="w-14 h-14 text-rose-500 mx-auto" />
          <h2 className="text-xl font-black text-slate-900">{errorState.title}</h2>
          <p className="text-xs text-slate-600 font-medium leading-relaxed">{errorState.message}</p>
          <div className="space-y-2 pt-2">
            {errorState.type === 'SESSION' ? (
              <button onClick={() => navigate('/login')} className="btn-teal text-xs py-3 px-6 w-full font-bold cursor-pointer">
                Log In Again
              </button>
            ) : errorState.type === 'NETWORK' ? (
              <button onClick={() => initiatePaymentOrder(bookingIdFromUrl)} className="btn-teal text-xs py-3 px-6 w-full font-bold cursor-pointer">
                Retry Connection
              </button>
            ) : (
              <button onClick={() => navigate('/search')} className="btn-teal text-xs py-3 px-6 w-full font-bold cursor-pointer">
                Browse Hotel Rooms
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (holdExpired) {
    const hotelId = bookingDetails?.hotel || bookingDetails?.hotel_details?.id;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-900 p-6">
        <div className="card-white p-8 max-w-lg w-full text-center space-y-5 border border-rose-200 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black uppercase tracking-wider border border-rose-200">
              RESERVATION EXPIRED
            </span>
            <h2 className="text-2xl font-black text-slate-900">Your 5-Minute Room Hold Has Expired</h2>
            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Payment was not completed within the 5-minute reservation window, so the temporary room hold has been released for other guests. No amount was charged.
            </p>
          </div>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate(hotelId ? `/hotels/${hotelId}` : '/search')}
              className="w-full py-3.5 px-6 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#8B63B5]/25 cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4" /> Search & Book Available Rooms
            </button>
            <button
              type="button"
              onClick={() => navigate('/my-bookings')}
              className="w-full btn-secondary py-2.5 px-6 text-xs font-bold cursor-pointer"
            >
              View My Bookings
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!bookingIdFromUrl || !paymentOrder) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="card-white p-8 max-w-md text-center space-y-4">
          <AlertOctagon className="w-14 h-14 text-[#8B63B5] mx-auto" />
          <h2 className="text-xl font-black text-slate-900">No Active Checkout Session</h2>
          <p className="text-xs text-slate-500">Please select a hotel room reservation to initiate secure checkout.</p>
          <button onClick={() => navigate('/search')} className="btn-teal text-xs py-3 px-6 w-full font-bold">
            Browse Hotel Rooms
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 md:pb-16 relative bg-[#F8FAFC] text-slate-900">
      
      {/* SSL Encryption Security Header */}
      <div className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 py-3 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back to previous page"
            className="text-xs font-extrabold text-slate-700 hover:text-[#8B63B5] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B63B5]" aria-hidden="true" /> Back
          </button>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#764EA0] bg-[#F4EFFA] px-2.5 sm:px-3 py-1 rounded-full border border-[#E4D7F5] truncate">
            <Lock className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" aria-hidden="true" /> <span className="truncate">Razorpay 256-Bit SSL Encrypted Verification</span>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        
        <div className="border-b border-slate-200 pb-4 text-center">
          <h1 className="text-3xl font-black text-slate-900">Razorpay Secure Checkout</h1>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            Complete your stay reservation payment safely using Razorpay gateway
          </p>
        </div>

        {/* 5-Minute Temporary Hold Countdown Banner */}
        <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm ${
          secondsRemaining !== null && secondsRemaining <= 60
            ? 'bg-rose-50 border-rose-200 text-rose-950'
            : 'bg-[#F4EFFA] border-[#E4D7F5] text-slate-900'
        }`}>
          <div className="flex items-start gap-3 text-left">
            <div className={`p-2.5 rounded-xl shrink-0 ${
              secondsRemaining !== null && secondsRemaining <= 60
                ? 'bg-rose-100 text-rose-600'
                : 'bg-[#8B63B5]/10 text-[#8B63B5]'
            }`}>
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                  PENDING PAYMENT
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                Your selected room is temporarily reserved for 5 minutes. Complete payment before the timer expires.
              </p>
            </div>
          </div>
          {holdExpiresAt && (
            <div className={`px-4 py-2 rounded-xl border font-mono text-2xl font-black tracking-wider shrink-0 ${
              secondsRemaining !== null && secondsRemaining <= 60
                ? 'bg-white border-rose-300 text-rose-600'
                : 'bg-white border-[#E4D7F5] text-[#8B63B5]'
            }`}>
              {formatCountdown(secondsRemaining)}
            </div>
          )}
        </div>

        <div className="card-white p-8 border border-slate-200 shadow-xl space-y-6">
          
          <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
            {paymentOrder?.hotel_name && (
              <div className="border-b border-slate-200 pb-3">
                <span className="text-xs font-extrabold uppercase text-slate-500 block mb-1">Stay Reservation</span>
                <span className="text-sm font-black text-slate-900 block">{t(paymentOrder?.hotel_name)}</span>
                {paymentOrder?.room_title && (
                  <span className="text-xs font-semibold text-[#764EA0] block">{t(paymentOrder?.room_title)}</span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-xs font-extrabold uppercase text-slate-500">Primary Guest</span>
              <span className="text-xs font-bold text-slate-900">{paymentOrder?.customer?.name}</span>
            </div>

            {/* Itemized Price Breakdown */}
            {paymentOrder?.room_subtotal !== undefined && (
              <div className="border-b border-slate-200 pb-3 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600 font-medium">
                  <span>Room Tariff ({paymentOrder.number_of_nights || 1}N × {paymentOrder.number_of_rooms || 1}R)</span>
                  <span className="font-bold text-slate-900">₹{parseFloat(paymentOrder.room_subtotal).toFixed(2)}</span>
                </div>

                {paymentOrder.meal_subtotal > 0 && (
                  <div className="flex items-center justify-between text-[#764EA0] font-semibold bg-[#F4EFFA]/60 p-2 rounded-lg border border-[#E4D7F5]/50">
                    <span>Meal Plan ({paymentOrder.meal_plan?.replace('_', ' ')})</span>
                    <span className="font-black text-[#764EA0]">+₹{parseFloat(paymentOrder.meal_subtotal).toFixed(2)}</span>
                  </div>
                )}

                {paymentOrder.taxes > 0 && (
                  <div className="flex items-center justify-between text-slate-600 font-medium">
                    <span>Estimated Taxes (18% GST)</span>
                    <span className="font-bold text-slate-900">+₹{parseFloat(paymentOrder.taxes).toFixed(2)}</span>
                  </div>
                )}

                {paymentOrder.discount > 0 && (
                  <div className="flex items-center justify-between text-[#8B63B5] font-bold">
                    <span>Discount Applied</span>
                    <span>-₹{parseFloat(paymentOrder.discount).toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-sm font-black uppercase text-slate-900">Total Amount Payable</span>
              <span className="text-2xl font-black text-[#8B63B5]">
                ₹{(paymentOrder?.amount / 100).toFixed(2)}
              </span>
            </div>
          </div>

          {/* Razorpay Standard Checkout Action */}
          <div className="pt-4 space-y-4">
            <button
              type="button"
              onClick={handleOpenRazorpayCheckout}
              disabled={verifying}
              aria-label={verifying ? "Verifying HMAC Signature Server-Side" : `Pay ₹${((paymentOrder?.amount || 0) / 100).toFixed(2)} via Razorpay`}
              className="btn-teal w-full py-4 text-sm font-black uppercase tracking-wider shadow-lg shadow-[#8B63B5]/30 flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
            >
              {verifying ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Verifying HMAC Signature Server-Side...</span>
                </>
              ) : (
                <>
                  <Lock className="w-5 h-5" aria-hidden="true" />
                  <span>Pay ₹{(paymentOrder?.amount / 100).toFixed(2)} via Razorpay</span>
                </>
              )}
            </button>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-1.5">
              <p className="text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#8B63B5]" />
                Razorpay Standard 256-Bit SSL Checkout
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed max-w-md mx-auto">
                Supports UPI, Credit/Debit Cards, NetBanking (50+ banks), and Wallets with 256-bit encryption.
              </p>
            </div>
          </div>

        </div>

      </div>

      {/* ======================================================== */}
      {/* 🔴 PAYMENT FAILED POPUP MODAL (भुगतान विफल पॉपअप)      */}
      {/* ======================================================== */}
      {showFailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-[#E4D7F5] rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden transform transition-all animate-in zoom-in-95 duration-200">
            
            {/* Modal Header Banner */}
            <div className="bg-gradient-to-r from-rose-600 to-red-600 p-6 text-white text-center relative">
              <button
                onClick={() => setShowFailModal(false)}
                className="absolute top-4 right-4 text-white/80 hover:text-white bg-black/20 p-1.5 rounded-full transition-colors"
                aria-label="Close popup"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 bg-white text-[#8B63B5] rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
                <AlertOctagon className="w-9 h-9 stroke-[2.5]" />
              </div>
              <h2 className="text-2xl font-black tracking-tight">
                {failureCode === 'USER_CANCELLED' ? 'Payment Cancelled' : 'Payment Failed!'}
              </h2>
              <p className="text-xs text-rose-100 font-medium mt-1">
                {failureCode === 'USER_CANCELLED'
                  ? 'Payment window was closed before completing the transaction'
                  : 'भुगतान प्रक्रिया विफल हो गई (Payment Not Completed)'}
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5">
              
              <div className="bg-[#F4EFFA] border border-[#E4D7F5] rounded-2xl p-4 space-y-2 text-center">
                <span className="text-[11px] font-extrabold uppercase text-[#764EA0] tracking-wider">Failure Reason / कारण:</span>
                <p className="text-sm font-bold text-slate-800 leading-relaxed">
                  {failureMessage || "Transaction was declined by bank or user closed payment window."}
                </p>
                {failureCode && (
                  <span className="inline-block px-2.5 py-0.5 rounded-md bg-rose-200 text-rose-900 font-mono text-[10px] font-bold">
                    CODE: {failureCode}
                  </span>
                )}
              </div>

              {/* Transaction Summary Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Stay</span>
                  <span className="font-black text-slate-900 truncate block">{paymentOrder?.hotel_name || 'Hotel Reservation'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Primary Guest</span>
                  <span className="font-bold text-slate-700 truncate block">{paymentOrder?.customer?.name || user?.first_name || 'Guest'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Amount Due</span>
                  <span className="font-black text-slate-900 text-sm">₹{(paymentOrder?.amount / 100).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Booking Status</span>
                  <span className="font-bold text-amber-600">
                    {holdExpired ? 'Reservation Expired' : 'Pending Payment'}
                    {!holdExpired && holdExpiresAt && ` (${formatCountdown(secondsRemaining)})`}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 font-semibold text-center flex items-center justify-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                No money will be deducted from your account. You can retry paying safely.
              </p>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-2">
                <button
                  onClick={handleRetryPayment}
                  disabled={retrying}
                  className="w-full btn-teal py-3.5 px-6 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#8B63B5]/30"
                >
                  {retrying ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Creating New Payment Session...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" /> Retry Payment Now (पुनः प्रयास करें)
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleOpenRazorpayCheckout}
                    className="w-full btn-secondary py-2.5 px-4 text-xs font-extrabold cursor-pointer"
                  >
                    Re-open Razorpay Modal
                  </button>

                  <button
                    onClick={() => navigate('/my-bookings')}
                    className="w-full btn-dark py-2.5 px-4 text-xs font-extrabold"
                  >
                    View My Bookings
                  </button>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default PaymentPage;
