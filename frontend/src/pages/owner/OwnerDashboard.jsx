import React, { useState, useEffect, useRef } from 'react';
import { checkoutKeyError } from "../../utils/checkoutKey";
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../../utils/urlManager';
import {
  Building2, BedDouble, CalendarCheck, IndianRupee, Plus,
  MapPin, Star, Edit, Trash2, Image, Layers, Sparkles, ChevronRight, Wallet, CheckCircle2,
  Clock, User, Check, X, XCircle, ShieldAlert, DoorClosed, Menu, CreditCard, Settings, Save, Landmark, Bell, Lock, ShieldCheck,
  TrendingUp, BarChart3, PieChart, ArrowUpRight, ArrowDownRight, Percent, Award, Calendar as CalendarIcon,
  Eye, Phone, Mail, FileText, Search, ExternalLink, RotateCcw, MessageSquare, CornerDownRight,
  UserX, Download, Globe, Languages, Crown, Filter, Camera,
  ClipboardList, CheckSquare, Users, LayoutDashboard
} from 'lucide-react';
import api from '../../services/api';
import {
  ownerDashboardService,
  ownerHotelService,
  ownerRoomService,
  ownerBookingService,
  ownerEarningService,
  ownerPayoutService,
  ownerSubscriptionService,
  notificationService,
  profileService,
  supportService,
  authService
} from '../../services';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDisplayDate, formatSubscriptionDateTime, formatSubscriptionDate } from '../../utils/dateUtils';
import {
  generateSettlementStatementPdf,
  generateReservationStatementPdf,
  triggerPdfBlobDownload,
} from '../../utils/pdfStatementGenerator';
import OwnerSidebar from '../../components/owner/OwnerSidebar';
import OwnerOverviewBento from '../../components/owner/OwnerOverviewBento';
import OwnerHeaderProfileDropdown from '../../components/owner/OwnerHeaderProfileDropdown';
import NotificationBell from '../../components/NotificationBell';
import Pagination from '../../components/Pagination';
import OwnerSupportTickets from '../../components/OwnerSupportTickets';
import OwnerTaskManagement from '../../components/owner/OwnerTaskManagement';

const TAB_TO_SLUG = {
  OVERVIEW: 'overview',
  PROPERTIES: 'properties',
  SUBSCRIPTION: 'manage-plan',
  SETTLEMENTS: 'settlements',
  ANALYTICS: 'analytics',
  BOOKED_ROOMS: 'reservations',
  ROOM_OCCUPANCY: 'rooms',
  REVIEWS: 'reviews',
  TICKETS: 'tickets',
  TASKS: 'tasks',
  SETTINGS: 'profile',
  SETTING_PROFILE: 'profile',
  SETTING_PAYOUT: 'payout',
  SETTING_RAZORPAY: 'payout',
  SETTING_NOTIFICATIONS: 'notifications',
};

const SLUG_TO_TAB = {
  overview: 'OVERVIEW',
  dashboard: 'OVERVIEW',
  home: 'OVERVIEW',
  properties: 'PROPERTIES',
  'manage-plan': 'SUBSCRIPTION',
  subscription: 'SUBSCRIPTION',
  'my-subscription': 'SUBSCRIPTION',
  plan: 'SUBSCRIPTION',
  plans: 'SUBSCRIPTION',
  settlements: 'SETTLEMENTS',
  escrow: 'SETTLEMENTS',
  analytics: 'ANALYTICS',
  revenue: 'ANALYTICS',
  reservations: 'BOOKED_ROOMS',
  bookings: 'BOOKED_ROOMS',
  'booked-rooms': 'BOOKED_ROOMS',
  rooms: 'ROOM_OCCUPANCY',
  occupancy: 'ROOM_OCCUPANCY',
  reviews: 'REVIEWS',
  ratings: 'REVIEWS',
  tickets: 'TICKETS',
  support: 'TICKETS',
  tasks: 'TASKS',
  task: 'TASKS',
  operations: 'TASKS',
  profile: 'SETTING_PROFILE',
  settings: 'SETTING_PROFILE',
  language: 'SETTING_PROFILE',
  payout: 'SETTING_PAYOUT',
  bank: 'SETTING_PAYOUT',
  notifications: 'SETTING_NOTIFICATIONS',
};

const OwnerDashboard = () => {
  const { user, showToast } = useAuth();
  const { currentLang, changeLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { subTab } = useParams();

  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());
  const incomingState = location.state || {};

  const [hotels, setHotels] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingRefundId, setProcessingRefundId] = useState(null);

  // Subscription & Plan Management State
  const [subscriptionData, setSubscriptionData] = useState(null);
  const [subscriptionError, setSubscriptionError] = useState(false);
  const [loadingSubscription, setLoadingSubscription] = useState(false);
  const [purchasingPlanId, setPurchasingPlanId] = useState(null);

  // Tab State: initialized and synchronized with URL param
  const [activeTab, setActiveTab] = useState(() => {
    if (subTab) {
      return SLUG_TO_TAB[subTab.toLowerCase()] || 'OVERVIEW';
    }
    const tabParam = incomingState.tab || extractedUrlParams.tab;
    if (tabParam) {
      return SLUG_TO_TAB[tabParam.toLowerCase()] || 'OVERVIEW';
    }
    return 'OVERVIEW';
  });

  const [selectedHotelFilter, setSelectedHotelFilter] = useState('ALL');
  const [dashboardDate, setDashboardDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const hotelQuery = selectedHotelFilter && selectedHotelFilter !== 'ALL'
    ? { hotel_id: selectedHotelFilter }
    : {};
  const [taskCreateTrigger, setTaskCreateTrigger] = useState(0);

  // Reviews & Guest Ratings State
  const [reviews, setReviews] = useState([]);
  const [selectedReviewHotelFilter, setSelectedReviewHotelFilter] = useState('ALL');
  const [selectedStarFilter, setSelectedStarFilter] = useState('ALL');
  const [respondingReviewId, setRespondingReviewId] = useState(null);
  const [responseText, setResponseText] = useState('');
  const [submittingResponse, setSubmittingResponse] = useState(false);

  // Modals for Hotel Guest Bookings & Comprehensive Reservation Info
  const [selectedHotelForBookings, setSelectedHotelForBookings] = useState(null);
  const [hotelBookingSearch, setHotelBookingSearch] = useState('');
  const [selectedBookingForDetails, setSelectedBookingForDetails] = useState(null);
  const [reservationTabFilter, setReservationTabFilter] = useState('ALL'); // 'ALL' | 'CONFIRMED' | 'CANCELLATIONS' | 'CHECKED_IN' | 'CHECKED_OUT'
  const [reservationFromDate, setReservationFromDate] = useState('');
  const [reservationToDate, setReservationToDate] = useState('');
  const [downloadingReservationPdf, setDownloadingReservationPdf] = useState(false);
  const [occupancyDate, setOccupancyDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });

  // Pagination States (Strict 10 items per page)
  const [bookingPage, setBookingPage] = useState(1);
  const [settlementPage, setSettlementPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [hotelPage, setHotelPage] = useState(1);
  const [modalBookingPage, setModalBookingPage] = useState(1);
  const [ownerPageSize, setOwnerPageSize] = useState(10);
  const [bookingsTotalCount, setBookingsTotalCount] = useState(0);
  const [isBookingsPaginated, setIsBookingsPaginated] = useState(false);
  const [hotelsTotalCount, setHotelsTotalCount] = useState(0);
  const [reviewsTotalCount, setReviewsTotalCount] = useState(0);

  // Owner Portal Settings Form State
  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone_number: user?.phone_number || '',
    dob: user?.dob || '',
    bio: user?.bio || '',
    preferred_language: user?.preferred_language || 'en',
    preferred_currency: user?.preferred_currency || 'INR',
    email_notifications: true,
    sms_notifications: true,
  });
  const [profileMeta, setProfileMeta] = useState({
    username: user?.username || '',
    avatar: user?.avatar || user?.profile_picture || '',
    role: user?.role || 'HOTEL_OWNER',
    is_email_verified: Boolean(user?.is_email_verified),
    is_active: user?.is_active !== false,
    is_blocked: Boolean(user?.is_blocked),
    created_at: user?.created_at || '',
    updated_at: user?.updated_at || '',
  });
  const [profileAvatarError, setProfileAvatarError] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [changingPassword, setChangingPassword] = useState(false);
  const avatarInputRef = useRef(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Platform-Managed Settlement & Payout Destination State
  const [settlementData, setSettlementData] = useState({ summary: {}, results: [] });
  const [payoutAccount, setPayoutAccount] = useState(null);
  const [selectedStatement, setSelectedStatement] = useState(null);
  const [settlementFilter, setSettlementFilter] = useState('ALL');
  const [showSettlementFilters, setShowSettlementFilters] = useState(false);
  const [settlementFromDate, setSettlementFromDate] = useState('');
  const [settlementToDate, setSettlementToDate] = useState('');
  const [settlementSearch, setSettlementSearch] = useState('');

  const isFirstMountRef = useRef(true);
  const roomsCacheRef = useRef({});
  const loadedTabsRef = useRef(new Set());

  const isFetchingSubscriptionRef = useRef(false);
  const lastSubscriptionFetchRef = useRef(0);

  const loadSubscriptionData = async (force = false) => {
    const now = Date.now();
    if (isFetchingSubscriptionRef.current) return;
    if (!force && now - lastSubscriptionFetchRef.current < 4000) return;
    isFetchingSubscriptionRef.current = true;
    lastSubscriptionFetchRef.current = now;

    setSubscriptionError(false);
    setLoadingSubscription(true);
    try {
      const data = await ownerSubscriptionService.getSubscriptionData();
      setSubscriptionData(data);
    } catch (err) {
      setSubscriptionData(null);
      setSubscriptionError(true);
    } finally {
      isFetchingSubscriptionRef.current = false;
      setLoadingSubscription(false);
    }
  };

  // Requirement 8: Refresh subscription details when user revisits page after backgrounding
  useEffect(() => {
    const handleRevisit = () => {
      const now = Date.now();
      if (activeTab === 'SUBSCRIPTION' && document.visibilityState === 'visible' && user?.id && (now - lastSubscriptionFetchRef.current > 15000)) {
        loadSubscriptionData();
      }
    };
    window.addEventListener('visibilitychange', handleRevisit);
    return () => {
      window.removeEventListener('visibilitychange', handleRevisit);
    };
  }, [user?.id, activeTab]);

  // Requirement 8: Auto-refresh subscription details immediately after current plan expires
  useEffect(() => {
    if (!subscriptionData?.currentPlan?.expiry_date) return;
    const expiryMs = new Date(subscriptionData.currentPlan.expiry_date).getTime();
    const nowMs = Date.now();
    const delay = expiryMs - nowMs;
    if (delay > 0 && delay < 2147483647) {
      const timer = setTimeout(() => {
        loadSubscriptionData();
      }, delay + 1000); // 1s after expiry
      return () => clearTimeout(timer);
    }
  }, [subscriptionData?.currentPlan?.expiry_date]);

  const disabledPlanStyle = "w-full py-2.5 px-4 rounded-xl border border-slate-100 bg-slate-50 text-slate-600! font-medium text-xs text-center cursor-not-allowed flex items-center justify-center gap-2";
  const subscriptionPlans = ownerSubscriptionService.getAvailablePlans(subscriptionData);
  const currentRate = subscriptionPlans.find(plan => plan.id === subscriptionData?.currentPlan?.id)?.price
    ?? subscriptionData?.currentPlan?.annualPrice;
  const [checkoutError, setCheckoutError] = useState(null);
  const [paymentsByPlan, setPaymentsByPlan] = useState({});
  useEffect(() => { setPaymentsByPlan({}); }, [user?.id]);

  const pendingPayments = Object.fromEntries(Object.entries(paymentsByPlan).filter(([, payment]) =>
    !subscriptionData?.history?.some(row =>
      payment.subscriptionId != null && String(row.subscription_id ?? row.id) === String(payment.subscriptionId)
    )
  ));
  const isSubscriptionQueueFull = ownerSubscriptionService.hasScheduledPlan(subscriptionData) ||
    Object.values(pendingPayments).some(payment => payment.scheduled);

  const handlePurchasePlan = async (plan) => {
    if (loadingSubscription) {
      showToast('Checking subscription status. Please wait...', 'info');
      return;
    }
    if (!subscriptionData) {
      showToast('Unable to verify subscription status. Please refresh and try again.', 'error');
      return;
    }
    if (purchasingPlanId) return;
    if (isSubscriptionQueueFull) {
      showToast('You already have a scheduled subscription.', 'warning');
      return;
    }
    if (pendingPayments[plan.id]) {
      await loadSubscriptionData(true);
      return;
    }
    const planState = ownerSubscriptionService.getPlanState(subscriptionData, plan.id);
    if (planState === 'scheduled' || planState === 'unavailable') return;
    try {
      setCheckoutError(null);
      setPurchasingPlanId(plan.id);
      showToast(`Initializing Razorpay checkout for ${plan.name}...`, 'info');

      const scriptLoaded = await ownerSubscriptionService.loadRazorpayScript();
      if (!scriptLoaded) throw new Error('Razorpay could not load. Check your connection and try again.');

      const latest = await ownerSubscriptionService.getSubscriptionData();
      setSubscriptionData(latest);
      if (ownerSubscriptionService.hasScheduledPlan(latest)) {
        throw new Error('You already have a scheduled subscription.');
      }
      const latestPlanState = ownerSubscriptionService.getPlanState(latest, plan.id);
      if (latestPlanState === 'scheduled' || latestPlanState === 'unavailable') {
        throw new Error('This plan cannot be purchased right now.');
      }
      const latestPlan = ownerSubscriptionService.getAvailablePlans(latest).find(item => item.id === plan.id);
      if (latestPlan?.price !== plan.price) throw new Error('The plan price changed. Review the new price before continuing.');
      const orderRes = await ownerSubscriptionService.createSubscriptionOrder(plan.id, plan.price);
      const body = orderRes.data || orderRes;
      const payload = body.data ?? body;
      const orderData = payload.order ?? payload;
      const orderId = orderData.order_id || orderData.razorpay_order_id || orderData.id;
      const key = payload.key_id || payload.razorpay_key_id || body.key_id || orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (body.success === false || payload.success === false || orderData.success === false || !orderId) {
        throw new Error(payload.error?.message || payload.message || body.message || 'Subscription checkout is unavailable.');
      }
      const keyError = checkoutKeyError(key, orderId);
      if (keyError) throw new Error(keyError);
      const amount = ownerSubscriptionService.getCheckoutAmount(payload, plan);
      if (amount !== plan.price * 100) {
        const format = value => value.toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
        const confirmed = window.confirm([
          plan.name,
          'Annual list price: ' + format(plan.price),
          'Amount due now: ' + format(amount / 100),
          '',
          'Continue to Razorpay for ' + format(amount / 100) + '?'
        ].join('\n'));
        if (!confirmed) {
          setPurchasingPlanId(null);
          return;
        }
      }

      const options = {
        key,
        amount,
        currency: 'INR',
        name: 'GoOnStay Host Subscription',
        description: `${plan.name} Subscription`,
        order_id: orderId,
        handler: async (response) => {
          try {
            setPaymentsByPlan(previous => ({ ...previous, [plan.id]: { amount: amount / 100 } }));
            showToast('Payment received! Verifying subscription...', 'info');
            const verifyRes = await ownerSubscriptionService.verifySubscriptionPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            const result = verifyRes?.data || verifyRes;
            const verification = result?.data ? { ...result, ...result.data } : result;
            const isSuccess = Boolean(
              verification?.success === true ||
              String(verification?.status || '').toLowerCase() === 'success'
            );
            if (result?.success === false || verification?.success === false || !isSuccess || verification.verified === false ||
              ['FAILED', 'REJECTED', 'PENDING'].includes(String(verification.status).toUpperCase())) {
              throw new Error(verification?.message || 'Verification was not confirmed.');
            }
            setPaymentsByPlan(previous => ({
              ...previous,
              [plan.id]: { amount: amount / 100, scheduled: verification.is_scheduled === true, subscriptionId: verification.subscription_id },
            }));
            const activationNote = verification.is_scheduled && verification.formatted_activation_date
              ? ` Activates on ${verification.formatted_activation_date}.`
              : '';
            showToast(
              `${verification.message || `${plan.name} subscription updated successfully!`}${activationNote}`,
              'success'
            );
            await loadSubscriptionData(true);
          } catch (verErr) {
            showToast(verErr.response?.data?.message || 'Could not confirm payment. Check your payment status before retrying.', 'warning');
            await loadSubscriptionData(true);
          } finally {
            setPurchasingPlanId(null);
          }
        },
        prefill: {
          name: user?.name || user?.username || 'Hotel Owner',
          email: user?.email || '',
          contact: user?.phone || ''
        },
        theme: {
          color: '#8B63B5'
        },
        modal: {
          ondismiss: () => {
            setPurchasingPlanId(null);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        showToast(`Payment failed: ${resp.error.description || resp.error.reason}`, 'error');
        setPurchasingPlanId(null);
      });
      rzp.open();
    } catch (err) {
      const message = err.response?.data?.error?.message || err.response?.data?.message ||
        err.response?.data?.detail || err.message || 'Failed to initialize subscription checkout.';
      setCheckoutError({ id: plan.id, message: String(message) });
      showToast(String(message), 'error');
      setPurchasingPlanId(null);
    }
  };

  useEffect(() => {
    if (subTab) {
      const targetTab = SLUG_TO_TAB[subTab.toLowerCase()] || 'OVERVIEW';
      if (targetTab !== activeTab) {
        setActiveTab(targetTab);
      }
    } else {
      const tabParam = incomingState.tab || extractedUrlParams.tab;
      if (tabParam) {
        const targetTab = SLUG_TO_TAB[tabParam.toLowerCase()] || 'OVERVIEW';
        if (targetTab !== activeTab) {
          setActiveTab(targetTab);
        }
      } else if (activeTab !== 'OVERVIEW') {
        setActiveTab('OVERVIEW');
      }
    }
  }, [subTab]);

  // Synchronize search params / state (e.g. from Notification "View Details →")
  useEffect(() => {
    const searchQ = incomingState.search || extractedUrlParams.search;
    const bookingIdParam = incomingState.bookingId || incomingState.highlight || extractedUrlParams.bookingId || extractedUrlParams.highlight;
    const filterParam = incomingState.filter || extractedUrlParams.filter;

    if (activeTab === 'SETTLEMENTS') {
      const targetQuery = bookingIdParam || searchQ;
      if (targetQuery) {
        setSettlementSearch(targetQuery);
        setSettlementFilter('ALL');
      } else if (filterParam) {
        setSettlementFilter(filterParam.toUpperCase());
      }
      // If settlement data has loaded, automatically open statement modal for this booking
      if (targetQuery && settlementData?.results?.length > 0) {
        const cleanTarget = String(targetQuery).replace(/^#/, '').toLowerCase().trim();
        const found = settlementData.results.find(s => {
          const bId = String(s.booking_id || '').replace(/^#/, '').toLowerCase().trim();
          const rawId = String(s.id || '').toLowerCase().trim();
          const bNum = String(s.booking || '').toLowerCase().trim();
          return bId === cleanTarget || bId.includes(cleanTarget) || cleanTarget.includes(bId) || rawId === cleanTarget || bNum === cleanTarget;
        });
        if (found) {
          setSelectedStatement(found);
        }
      }
    } else if (activeTab === 'BOOKED_ROOMS') {
      const targetQuery = bookingIdParam || searchQ;
      if (targetQuery) {
        setHotelBookingSearch(targetQuery);
        setReservationTabFilter('ALL');
      }
      if (targetQuery && bookings.length > 0) {
        const cleanTarget = String(targetQuery).replace(/^#/, '').toLowerCase().trim();
        const found = bookings.find(b => {
          const bId = String(b.booking_id || '').replace(/^#/, '').toLowerCase().trim();
          const numId = String(b.id || '').toLowerCase().trim();
          return bId === cleanTarget || bId.includes(cleanTarget) || cleanTarget.includes(bId) || numId === cleanTarget;
        });
        if (found) {
          setSelectedBookingForDetails(found);
        }
      }
    }
  }, [activeTab, bookings, settlementData]);

  const getApiErrorMessage = (err, fallback) => {
    const status = err?.response?.status;
    const detail = err?.response?.data?.detail || err?.response?.data?.message || err?.response?.data?.error || err?.message;
    if (status && detail) return `Error ${status}: ${detail}`;
    if (status) return `Request failed with status ${status}`;
    return detail || fallback;
  };

  useEffect(() => {
    if (activeTab === 'OVERVIEW') {
      const dashParams = { ...hotelQuery };
      if (selectedHotelFilter && selectedHotelFilter !== 'ALL') {
        const matched = hotels.find((h) => String(h.id) === String(selectedHotelFilter));
        if (matched?.name) dashParams.hotel_name = matched.name;
      }
      if (dashboardDate) dashParams.date = toDDMMYYYY(dashboardDate);
      ownerDashboardService
        .getAggregatedOwnerDashboard(dashParams)
        .then((res) => {
          const d = res?.data ?? res;
          if (!d || typeof d !== 'object') return;
          if (Array.isArray(d.hotels_overview)) setHotels(d.hotels_overview);
          else if (Array.isArray(d.hotels)) setHotels(d.hotels);
          if (Array.isArray(d.recent_bookings)) setBookings(d.recent_bookings);
          else if (Array.isArray(d.bookings)) setBookings(d.bookings);
          if (Array.isArray(d.reviews)) setReviews(d.reviews);
          if (d.subscription && typeof d.subscription === 'object') {
            setSubscriptionData((prev) => ({
              ...(prev || {}),
              currentPlan: d.subscription.current_plan ?? d.subscription.current_subscription ?? d.subscription,
            }));
          }
          if (d.owner && typeof d.owner === 'object') {
            setProfileForm((prev) => ({
              ...prev,
              first_name: d.owner.first_name ?? prev.first_name,
              last_name: d.owner.last_name ?? prev.last_name,
              email: d.owner.email ?? prev.email,
            }));
            setProfileMeta((prev) => ({
              ...prev,
              username: d.owner.username ?? prev.username,
              avatar: d.owner.avatar ?? d.owner.profile_picture ?? prev.avatar,
            }));
          }
        })
        .catch(() => {});
    } else if (activeTab === 'PROPERTIES') {
      fetchHotelsAndRooms();
    } else if (activeTab === 'SUBSCRIPTION') {
      loadSubscriptionData(true);
    } else if (activeTab === 'SETTING_NOTIFICATIONS') {
      fetchOwnerNotifications();
    } else if (activeTab === 'SETTING_PAYOUT') {
      fetchPayoutAccount();
    } else if (activeTab === 'SETTING_PROFILE' || activeTab === 'SETTINGS') {
      fetchOwnerProfile();
    } else if (activeTab === 'SETTLEMENTS') {
      fetchSettlements();
    } else if (activeTab === 'REVIEWS') {
      fetchOwnerReviews();
    } else if (activeTab === 'TICKETS') {
      fetchTickets();
    } else if (activeTab === 'ROOM_OCCUPANCY') {
      ensureRoomsLoaded();
    }
  }, [activeTab, selectedHotelFilter, dashboardDate]);

  const handleViewHotelBookings = async (hotel) => {
    setSelectedHotelForBookings(hotel);
    try {
      const res = await ownerBookingService.getOwnerBookings();
      const list = res?.results || res || [];
      if (Array.isArray(list)) {
        setBookings(list);
      }
    } catch (err) {
      console.error('Failed to fetch latest bookings for hotel:', err);
    }
  };

  useEffect(() => {
    if (activeTab !== 'TASKS' && taskCreateTrigger !== 0) {
      setTaskCreateTrigger(0);
    }
  }, [activeTab, selectedHotelFilter, dashboardDate]);

  // Auto-reset pagination to page 1 on filter changes
  useEffect(() => {
    setBookingPage(1);
  }, [selectedHotelFilter, reservationTabFilter, hotelBookingSearch, reservationFromDate, reservationToDate]);

  useEffect(() => {
    setSettlementPage(1);
  }, [settlementFilter, settlementSearch, settlementFromDate, settlementToDate]);

  useEffect(() => {
    setReviewPage(1);
  }, [selectedReviewHotelFilter, selectedStarFilter]);

  useEffect(() => {
    setModalBookingPage(1);
  }, [hotelBookingSearch, selectedHotelForBookings]);

  const hasBookingPageMountedRef = useRef(false);
  useEffect(() => {
    if (!hasBookingPageMountedRef.current) {
      hasBookingPageMountedRef.current = true;
      return;
    }
    if (isBookingsPaginated) {
      fetchOwnerBookings(bookingPage);
    }
  }, [bookingPage]);

  const hasHotelPageMountedRef = useRef(false);
  useEffect(() => {
    if (!hasHotelPageMountedRef.current) {
      hasHotelPageMountedRef.current = true;
      return;
    }
    fetchHotelsAndRooms(hotelPage);
  }, [hotelPage]);

  const hasReviewPageMountedRef = useRef(false);
  useEffect(() => {
    if (!hasReviewPageMountedRef.current) {
      hasReviewPageMountedRef.current = true;
      return;
    }
    fetchOwnerReviews(reviewPage);
  }, [reviewPage]);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    account_type: 'BANK_ACCOUNT',
    account_holder_name: '',
    bank_name: '',
    account_number: '',
    confirm_account_number: '',
    ifsc_code: '',
    upi_id: '',
    current_password: '',
  });
  const [savingPayout, setSavingPayout] = useState(false);

  // In-portal Notifications State
  const [ownerNotifications, setOwnerNotifications] = useState([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm((prev) => ({
        ...prev,
        first_name: user.first_name || prev.first_name,
        last_name: user.last_name || prev.last_name,
        email: user.email || prev.email,
        phone_number: user.phone_number || prev.phone_number,
        bio: user.bio || prev.bio,
        email_notifications: typeof user.email_notifications === 'boolean' ? user.email_notifications : prev.email_notifications,
        sms_notifications: typeof user.sms_notifications === 'boolean' ? user.sms_notifications : prev.sms_notifications,
      }));
    }
  }, [user]);

  const isReservationsTab = ['BOOKED_ROOMS', 'RESERVATIONS', 'BOOKINGS'].includes(activeTab);

  useEffect(() => {
    if (activeTab === 'OVERVIEW') return;
    // The reservation filter effect owns the initial list, including direct page loads.
    fetchOwnerData(false, { skipBookings: isReservationsTab });
  }, []);

  const isFetchingOwnerDataRef = useRef(false);
  const lastOwnerDataFetchRef = useRef(0);

  const fetchOwnerData = async (force = false, { skipBookings = false } = {}) => {
    const now = Date.now();
    if (isFetchingOwnerDataRef.current) return;
    if (!force && now - lastOwnerDataFetchRef.current < 3000) return;
    isFetchingOwnerDataRef.current = true;
    lastOwnerDataFetchRef.current = now;

    setLoading(true);
    try {
      const isOverviewOrSync = activeTab === 'OVERVIEW' || force;
      const needHotels = isOverviewOrSync || ['PROPERTIES', 'HOTELS', 'RESORTS', 'ROOMS', 'ROOM_OCCUPANCY', 'BOOKED_ROOMS', 'RESERVATIONS', 'BOOKINGS', 'ANALYTICS'].includes(activeTab);
      const needBookings = !skipBookings && (isOverviewOrSync || isReservationsTab || ['ROOM_OCCUPANCY', 'ANALYTICS'].includes(activeTab));
      const needReviews = isOverviewOrSync;

      const bookingFilterParams = { ...hotelQuery };
      if (selectedHotelFilter && selectedHotelFilter !== 'ALL') {
        const matchedHotel = hotels.find((h) => String(h.id) === String(selectedHotelFilter));
        if (matchedHotel?.name) {
          bookingFilterParams.hotel_name = matchedHotel.name;
        }
      }
      if (reservationFromDate) {
        bookingFilterParams.start_date = toDDMMYYYY(reservationFromDate);
      }
      if (reservationToDate) {
        bookingFilterParams.end_date = toDDMMYYYY(reservationToDate);
      }
      if (reservationTabFilter && reservationTabFilter !== 'ALL') {
        bookingFilterParams.status = reservationTabFilter;
      }

      const [hotelsRes, bookingsRes, reviewsRes] = await Promise.allSettled([
        needHotels ? ownerDashboardService.getOwnerHotels() : Promise.reject({ __skipped: true }),
        needBookings
          ? (activeTab === 'OVERVIEW'
            ? ownerBookingService.getOwnerBookings({ ...bookingFilterParams, page: 1, page_size: 100 })
            : ownerBookingService.getAllOwnerBookings(bookingFilterParams))
          : Promise.reject({ __skipped: true }),
        needReviews ? ownerDashboardService.getOwnerReviews({ page: 1, page_size: 100 }) : Promise.reject({ __skipped: true })
      ]);
      if (hotelsRes.status === 'fulfilled') {
        const rawHotels = hotelsRes.value?.results || hotelsRes.value || [];
        setHotels(rawHotels);
        loadedTabsRef.current.add('PROPERTIES');
        if ((activeTab === 'OVERVIEW' || activeTab === 'ROOM_OCCUPANCY') && rawHotels.length > 0) {
          ensureRoomsLoaded(rawHotels);
        }
      } else if (!hotelsRes.reason?.__skipped) {
        showToast(getApiErrorMessage(hotelsRes.reason, 'Failed to load hotels.'), 'error');
      }
      if (bookingsRes.status === 'fulfilled') {
        const payload = bookingsRes.value;
        const rawBookings = payload?.results || (Array.isArray(payload) ? payload : []);
        setBookings(rawBookings);
        setBookingsTotalCount(payload?.count ?? rawBookings.length);
        setIsBookingsPaginated(false);
        loadedTabsRef.current.add('BOOKED_ROOMS');
      } else if (!bookingsRes.reason?.__skipped) {
        showToast(getApiErrorMessage(bookingsRes.reason, 'Failed to load bookings.'), 'error');
      }
      if (reviewsRes.status === 'fulfilled') {
        const revPayload = reviewsRes.value;
        const revList = revPayload?.results || (Array.isArray(revPayload) ? revPayload : []);
        setReviews(revList);
        setReviewsTotalCount(revPayload?.count ?? revList.length);
        loadedTabsRef.current.add('REVIEWS');
      }
    } catch (err) {
      console.error('Failed to load owner data:', err);
      showToast(getApiErrorMessage(err, 'Failed to load dashboard data.'), 'error');
    } finally {
      isFetchingOwnerDataRef.current = false;
      setLoading(false);
    }
  };

  // An unfinished date range must not block a change of hotel.
  const completeRange = [reservationFromDate, reservationToDate].every(
    date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number(date.slice(0, 4)) >= 2000
  );
  const queryStart = completeRange ? reservationFromDate : '';
  const queryEnd = completeRange ? reservationToDate : '';

  useEffect(() => {
    if (!isReservationsTab) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = { ...hotelQuery };
      if (queryStart) params.start_date = toDDMMYYYY(queryStart);
      if (queryEnd) params.end_date = toDDMMYYYY(queryEnd);
      if (reservationTabFilter && reservationTabFilter !== 'ALL') params.status = reservationTabFilter;
      ownerBookingService.getAllOwnerBookings(params, { signal: controller.signal })
        .then((payload) => {
          if (controller.signal.aborted) return;
          const rawBookings = payload?.results || (Array.isArray(payload) ? payload : []);
          setBookings(rawBookings);
          setBookingsTotalCount(payload?.count ?? rawBookings.length);
          setIsBookingsPaginated(false);
          loadedTabsRef.current.add('BOOKED_ROOMS');
        })
        .catch((err) => {
          if (!controller.signal.aborted) showToast(getApiErrorMessage(err, 'Failed to load reservations.'), 'error');
        });
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedHotelFilter, queryStart, queryEnd, reservationTabFilter, isReservationsTab]);

  const fetchTickets = async () => {
    try {
      const res = await supportService.getTickets();
      const tList = res?.results || res || [];
      setTickets(Array.isArray(tList) ? tList : []);
    } catch (err) {
      console.warn('Failed to load tickets:', err);
      showToast(getApiErrorMessage(err, 'Failed to load support tickets.'), 'error');
    }
  };

  const ensureRoomsLoaded = async (hotelsOverride = null, dateOverride = null) => {
    try {
      let targetHotels = hotelsOverride || hotels;
      if (!targetHotels || targetHotels.length === 0) {
        const hotelsRes = await ownerDashboardService.getOwnerHotels();
        targetHotels = hotelsRes?.results || (Array.isArray(hotelsRes) ? hotelsRes : []);
      }
      if (!targetHotels || targetHotels.length === 0) return;
      const selectedDate = dateOverride || occupancyDate || '';
      const requestConfig = selectedDate ? { params: { date: toDDMMYYYY(selectedDate) } } : {};
      const updated = await Promise.all(targetHotels.map(async (h) => {
        try {
          const rData = await ownerRoomService.getRoomsByHotel(h.id, requestConfig);
          const rList = rData?.results || rData || [];
          roomsCacheRef.current[h.id] = rList;
          return { ...h, rooms: rList };
        } catch (e) {
          showToast(getApiErrorMessage(e, `Failed to load rooms for ${h.name || 'hotel'}.`), 'error');
          return h;
        }
      }));
      setHotels(updated);
    } catch (e) {
      console.warn('Failed to ensure rooms loaded:', e);
      showToast(getApiErrorMessage(e, 'Failed to load room status.'), 'error');
    }
  };

  const fetchOwnerNotifications = async () => {
    try {
      setLoadingNotifications(true);
      const data = await notificationService.getNotifications();
      const list = data.results || data || [];
      setOwnerNotifications(list);
      setUnreadNotificationsCount(list.filter(n => !n.is_read).length);
    } catch (err) {
      console.error('Failed to load notifications:', err);
      showToast(getApiErrorMessage(err, 'Failed to load notifications.'), 'error');
    } finally {
      setLoadingNotifications(false);
    }
  };

  const fetchPayoutAccount = async () => {
    try {
      const res = await ownerPayoutService.getPayoutAccount();
      const acc = res?.account || res;
      if (acc && (acc.masked_account_number || acc.masked_upi_id || acc.account_holder_name)) {
        setPayoutAccount(acc);
        setPayoutForm((prev) => ({
          ...prev,
          account_type: acc.account_type || acc.payout_method || 'BANK_ACCOUNT',
          account_holder_name: acc.account_holder_name || '',
          bank_name: acc.bank_name || '',
          ifsc_code: acc.ifsc_code || '',
          upi_id: acc.upi_id || '',
        }));
      }
    } catch (err) {
      console.error('Failed to load payout account:', err);
      showToast(getApiErrorMessage(err, 'Failed to load payout account.'), 'error');
    }
  };

  const fetchOwnerProfile = async () => {
    setLoadingProfile(true);
    setProfileError('');
    try {
      const raw = await profileService.getProfile();
      const data = raw?.user ?? raw?.data?.user ?? raw?.data ?? raw;
      if (data && typeof data === 'object') {
        setProfileForm((prev) => ({
          ...prev,
          first_name: data.first_name ?? '',
          last_name: data.last_name ?? '',
          email: data.email ?? '',
          phone_number: data.phone_number ?? '',
          dob: data.dob ?? '',
          bio: data.bio ?? '',
          preferred_language: data.preferred_language || 'en',
          preferred_currency: data.preferred_currency || 'INR',
          email_notifications: typeof data.email_notifications === 'boolean' ? data.email_notifications : prev.email_notifications,
          sms_notifications: typeof data.sms_notifications === 'boolean' ? data.sms_notifications : prev.sms_notifications,
        }));
        setProfileMeta({
          username: data.username || '',
          avatar: data.avatar || data.profile_picture || '',
          role: data.role || 'HOTEL_OWNER',
          is_email_verified: Boolean(data.is_email_verified),
          is_active: data.is_active !== false,
          is_blocked: Boolean(data.is_blocked),
          created_at: data.created_at || '',
          updated_at: data.updated_at || '',
        });
        setProfileAvatarError(false);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
      const msg = getApiErrorMessage(err, 'Failed to load profile.');
      setProfileError(msg);
      showToast(msg, 'error');
    } finally {
      setLoadingProfile(false);
    }
  };

  const isFetchingBookingsRef = useRef(false);
  const lastBookingsFetchRef = useRef(0);

  const fetchOwnerBookings = async () => {
    const now = Date.now();
    if (isFetchingBookingsRef.current || now - lastBookingsFetchRef.current < 1500) return;
    isFetchingBookingsRef.current = true;
    lastBookingsFetchRef.current = now;
    try {
      const res = await ownerBookingService.getAllOwnerBookings(hotelQuery);
      const list = res?.results || (Array.isArray(res) ? res : []);
      setBookings(list);
      setBookingsTotalCount(res?.count ?? list.length);
      setIsBookingsPaginated(false);
    } catch (err) {
      console.error('Failed to load guest reservations:', err);
      showToast(getApiErrorMessage(err, 'Failed to load reservations.'), 'error');
    } finally {
      isFetchingBookingsRef.current = false;
    }
  };

  const toDDMMYYYY = (dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return dateStr;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    return match ? `${match[3]}-${match[2]}-${match[1]}` : dateStr;
  };

  const fetchSettlements = async (overrides = {}) => {
    try {
      const params = {};
      const st = overrides.status !== undefined ? overrides.status : settlementFilter;
      const fromD = overrides.start_date !== undefined ? overrides.start_date : settlementFromDate;
      const toD = overrides.end_date !== undefined ? overrides.end_date : settlementToDate;
      if (st && st !== 'ALL') params.status = st;
      if (fromD) params.start_date = toDDMMYYYY(fromD);
      if (toD) params.end_date = toDDMMYYYY(toD);
      const data = await ownerEarningService.getSettlements({ params });
      setSettlementData(data || { summary: {}, results: [] });
    } catch (err) {
      console.error('Failed to load settlements:', err);
      showToast(getApiErrorMessage(err, 'Failed to load settlements.'), 'error');
    }
  };

  useEffect(() => {
    if (activeTab !== 'SETTLEMENTS') return;
    const isCompleteDate = (d) => !d || (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number(d.slice(0, 4)) >= 2000);
    if (!isCompleteDate(settlementFromDate) || !isCompleteDate(settlementToDate)) return;
    if (Boolean(settlementFromDate) !== Boolean(settlementToDate)) return;

    const timer = setTimeout(() => {
      fetchSettlements();
    }, 400);
    return () => clearTimeout(timer);
  }, [settlementFilter, settlementFromDate, settlementToDate, activeTab]);

  const fetchOwnerReviews = async (page = reviewPage) => {
    try {
      const params = { page: page || 1, page_size: 10 };
      if (selectedReviewHotelFilter && selectedReviewHotelFilter !== 'ALL') {
        params.hotel = selectedReviewHotelFilter;
      }
      if (selectedStarFilter && selectedStarFilter !== 'ALL') {
        params.rating = selectedStarFilter;
      }
      const data = await ownerDashboardService.getOwnerReviews(params);
      const list = data?.results || (Array.isArray(data) ? data : []);
      setReviews(list);
      setReviewsTotalCount(data?.count ?? list.length);
    } catch (err) {
      console.error('Failed to load reviews:', err);
      showToast(getApiErrorMessage(err, 'Failed to load reviews.'), 'error');
    }
  };

  useEffect(() => {
    if (activeTab !== 'REVIEWS') return;
    fetchOwnerReviews(1);
  }, [selectedStarFilter, selectedReviewHotelFilter, activeTab]);

  const fetchHotelsAndRooms = async (page = hotelPage) => {
    try {
      const rawHotels = await ownerDashboardService.getOwnerHotels({ page: page || 1, page_size: 10 });
      const hotelsList = rawHotels?.results || (Array.isArray(rawHotels) ? rawHotels : []);
      setHotelsTotalCount(rawHotels?.count ?? hotelsList.length);
      const hotelsWithRooms = await Promise.all(hotelsList.map(async (h) => {
        if (roomsCacheRef.current[h.id]) {
          return { ...h, rooms: roomsCacheRef.current[h.id] };
        }
        try {
          const rData = await ownerRoomService.getRoomsByHotel(h.id);
          const rList = rData?.results || rData || [];
          roomsCacheRef.current[h.id] = rList;
          return { ...h, rooms: rList };
        } catch (e) {
          return h;
        }
      }));
      setHotels(hotelsWithRooms);
    } catch (err) {
      console.error('Failed to load hotels and rooms:', err);
    }
  };

  const handleMarkNotificationRead = async (notifId, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.markAsRead(notifId);
      setOwnerNotifications(prev => prev.map(n => n.id === notifId ? { ...n, is_read: true } : n));
      setUnreadNotificationsCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setOwnerNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadNotificationsCount(0);
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleOwnerProcessRefund = async (booking) => {
    const guest = booking.guest_name || booking.customer_name || 'Guest';
    const amountVal = parseFloat(booking.refundable_amount || booking.total_amount || 0).toFixed(2);
    const feeVal = parseFloat(booking.cancellation_charge || 0).toFixed(2);
    if (!window.confirm(`⚠️ CONFIRM REFUND TO GUEST:\n\nGuest Name: ${guest}\nBooking ID: #${booking.booking_id || booking.id}\nHotel: ${booking.hotel_details?.name || 'Your Hotel'}\n\nRefundable Amount to Customer: ₹${amountVal}\n(Cancellation fee retained by you: ₹${feeVal})\n\nProcess live Razorpay refund to customer's account now?`)) return;

    setProcessingRefundId(booking.id);
    try {
      const res = await api.post('/payments/refund/', {
        booking_id: booking.booking_id,
        amount: parseFloat(booking.refundable_amount || booking.total_amount),
        reason: 'Hotel Owner approved cancellation refund'
      });
      showToast(res.data.message || `Refund of ₹${amountVal} processed successfully!`, 'success');
      fetchOwnerData();
      if (selectedBookingForDetails && selectedBookingForDetails.id === booking.id) {
        setSelectedBookingForDetails(prev => ({
          ...prev,
          payment_status: 'REFUNDED',
          booking_status: 'CANCELLED'
        }));
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Failed to process refund.';
      showToast(errorMsg, 'error');
    } finally {
      setProcessingRefundId(null);
    }
  };

  const maskBankAcc = (acc) => {
    if (!acc) return '';
    const clean = String(acc).replace(/\s/g, '');
    if (clean.length <= 4) return clean;
    return 'XXXXXX' + clean.slice(-4);
  };

  const isCancellationBooking = (b) => {
    if (!b) return false;
    const bStatus = (b.booking_status || b.status || '').toUpperCase();
    const pStatus = (b.payment_status || '').toUpperCase();
    const cStatus = (b.cancellation_status || '').toUpperCase();
    return (
      bStatus === 'CANCEL_REQUESTED' ||
      bStatus === 'CANCELLATION_REQUESTED' ||
      bStatus === 'OWNER_APPROVED' ||
      bStatus === 'OWNER_REJECTED' ||
      bStatus === 'CANCELLED' ||
      cStatus === 'CANCEL_REQUESTED' ||
      cStatus === 'CANCELLATION_REQUESTED' ||
      cStatus === 'OWNER_APPROVED' ||
      cStatus === 'OWNER_REJECTED' ||
      cStatus === 'CANCELLED' ||
      pStatus === 'REFUND_PENDING' ||
      pStatus === 'REFUND_PROCESSING' ||
      pStatus === 'REFUNDED'
    );
  };

  const checkOwnerApprovalStatus = (b) => {
    if (!b) return 'PENDING';
    const bStatus = (b.booking_status || b.status || '').toUpperCase();
    const cStatus = (b.cancellation_status || '').toUpperCase();
    const oStatus = (b.owner_approval_status || b.cancellation_breakdown?.owner_approval?.status || '').toUpperCase();

    if (oStatus === 'APPROVED' || oStatus === 'APPROVE' || bStatus === 'OWNER_APPROVED' || cStatus === 'OWNER_APPROVED') return 'APPROVED';
    if (oStatus === 'REJECTED' || oStatus === 'REJECT' || bStatus === 'OWNER_REJECTED' || cStatus === 'OWNER_REJECTED') return 'REJECTED';
    return 'PENDING';
  };

  const [markingNoShowId, setMarkingNoShowId] = useState(null);
  const [downloadingStatement, setDownloadingStatement] = useState(false);

  const handleMarkNoShow = async (booking) => {
    if (markingNoShowId) return; // Prevent duplicate requests
    const bId = booking.booking_id || booking.id;
    const cleanId = String(bId).replace(/^#/, '');

    if (!window.confirm(`⚠️ Confirm Guest No-Show for Booking #${cleanId}?\n\nGuest: ${booking.guest_name || booking.customer_name || 'Guest'}\nCheck-in Date: ${formatDisplayDate(booking.check_in)}\n\nMarking this booking as NO_SHOW indicates the guest failed to arrive for their reservation and releases the room.`)) {
      return;
    }

    setMarkingNoShowId(bId);
    try {
      const data = await ownerBookingService.markNoShow(cleanId);
      if (data?.success === false) throw new Error(data.message || 'Unable to mark no-show.');
      const newStatus = data?.booking_status || data?.data?.booking_status || 'NO_SHOW';
      const matchesBooking = b => b && (booking.id != null ? b.id === booking.id : b.booking_id === booking.booking_id);
      showToast(data?.message || `Booking #${cleanId} marked as No-Show.`, 'success');
      setBookings(prev => prev.map(b => matchesBooking(b) ? { ...b, booking_status: newStatus, status: newStatus } : b));
      setSelectedBookingForDetails(prev => matchesBooking(prev) ? { ...prev, booking_status: newStatus, status: newStatus } : prev);
      await fetchOwnerData();
    } catch (err) {
      console.error('Failed to mark booking as no-show:', err);
      const msg = err.response?.data?.message || err.response?.data?.detail || err.message || 'Failed to mark as No-Show.';
      showToast(msg, 'error');
    } finally {
      setMarkingNoShowId(null);
    }
  };

  const isCancelledSettlementItem = (item) =>
    item?.status === 'REVERSED' || item?.booking_status === 'CANCELLED' || item?.status === 'CANCELLED';

  const filterSettlementItems = (items = [], { ignoreStatusAndSearch = false } = {}) => {
    return items.filter((item) => {
      if (!ignoreStatusAndSearch) {
        if (settlementFilter === 'ON_HOLD' && (item.status !== 'ON_HOLD' || isCancelledSettlementItem(item))) return false;
        if (settlementFilter === 'ELIGIBLE' && (item.status !== 'ELIGIBLE' || isCancelledSettlementItem(item))) return false;
        if (settlementFilter === 'PAID' && item.status !== 'PAID') return false;
        if (settlementFilter === 'DISPUTED' && !item.is_disputed && item.status !== 'DISPUTED') return false;
        if (settlementFilter === 'CANCELLED' && !isCancelledSettlementItem(item)) return false;

        if (settlementSearch.trim()) {
          const q = settlementSearch.toLowerCase().trim();
          const matchedSearch =
            (item.booking_id && item.booking_id.toLowerCase().includes(q)) ||
            (item.hotel_name && item.hotel_name.toLowerCase().includes(q)) ||
            (item.guest_name && item.guest_name.toLowerCase().includes(q)) ||
            (item.destination_summary && item.destination_summary.toLowerCase().includes(q));
          if (!matchedSearch) return false;
        }
      }

      if (settlementFromDate || settlementToDate) {
        const refDate = (item.created_at || item.settled_at || item.check_in || '').slice(0, 10);
        if (!refDate) return false;
        if (settlementFromDate && refDate < settlementFromDate) return false;
        if (settlementToDate && refDate > settlementToDate) return false;
      }

      return true;
    });
  };

  const handleDownloadStatementPdf = async (settlementIdArg = null) => {
    if (downloadingStatement) return; // Prevent duplicate downloads
    // Ignore React SyntheticEvent when attached directly to onClick
    const cleanSettlementId =
      settlementIdArg && (typeof settlementIdArg === 'string' || typeof settlementIdArg === 'number')
        ? settlementIdArg
        : null;

    setDownloadingStatement(true);
    try {
      const queryParams = cleanSettlementId ? { settlement_id: cleanSettlementId } : {};

      // Request authoritative statement payload AND fresh settlements ledger in parallel
      const [stmtRes, ledgerRes] = await Promise.allSettled([
        ownerEarningService.downloadStatementPdf(queryParams),
        ownerEarningService.getSettlements(cleanSettlementId ? {} : { skipDedupe: true }),
      ]);

      // If backend returns an actual binary PDF directly, verify header & trigger download
      if (stmtRes.status === 'fulfilled') {
        const res = stmtRes.value;
        const contentType = res.headers?.['content-type'] || res.data?.type || '';
        if (contentType.includes('application/pdf') && res.data && res.data.size > 0) {
          let filename = 'GoOnStay_Settlement_Statement.pdf';
          const disposition = res.headers?.['content-disposition'] || '';
          if (disposition && disposition.includes('filename=')) {
            const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            if (match && match[1]) {
              filename = match[1].replace(/['"]/g, '').trim();
            }
          }
          triggerPdfBlobDownload(new Blob([res.data], { type: 'application/pdf' }), filename);
          showToast('Settlement statement PDF downloaded successfully!', 'success');
          return;
        }
      }

      // Parse structured JSON returned by /api/payments/settlement-statement/
      let statementJson = {};
      if (stmtRes.status === 'fulfilled' && stmtRes.value?.data) {
        try {
          if (stmtRes.value.data instanceof Blob) {
            const text = await stmtRes.value.data.text();
            if (text) statementJson = JSON.parse(text);
          } else if (typeof stmtRes.value.data === 'object') {
            statementJson = stmtRes.value.data;
          }
        } catch (parseErr) {
          console.warn('Could not parse settlement-statement Blob JSON:', parseErr);
        }
      } else if (stmtRes.status === 'rejected' && ledgerRes.status === 'rejected') {
        throw stmtRes.reason || ledgerRes.reason;
      }

      const freshLedger = ledgerRes.status === 'fulfilled' && ledgerRes.value
        ? ledgerRes.value
        : settlementData;
      if (ledgerRes.status === 'fulfilled' && ledgerRes.value) {
        setSettlementData(ledgerRes.value);
      }

      const ledgerResults = Array.isArray(freshLedger?.results) ? freshLedger.results : [];
      const activeLedgerSubset = cleanSettlementId
        ? ledgerResults
        : filterSettlementItems(ledgerResults);

      const filterLabelMap = {
        ALL: 'All Settlements',
        ON_HOLD: '7-Day Escrow Hold',
        ELIGIBLE: 'Ready / Eligible Payout',
        PAID: 'Disbursed Payouts',
        DISPUTED: 'Disputed / Held',
        CANCELLED: 'Cancelled / Reversed',
      };
      const activeFilterLabel = !cleanSettlementId && settlementSearch.trim()
        ? `${filterLabelMap[settlementFilter] || settlementFilter} (Search: "${settlementSearch.trim()}")`
        : (filterLabelMap[settlementFilter] || 'All Settlements');

      await generateSettlementStatementPdf({
        statementData: statementJson,
        settlements: activeLedgerSubset,
        summary: freshLedger?.summary || {},
        hotels,
        owner: user || profileForm,
        payoutAccount,
        filterLabel: cleanSettlementId ? `Single Settlement #${cleanSettlementId}` : activeFilterLabel,
        fromDate: cleanSettlementId ? '' : settlementFromDate,
        toDate: cleanSettlementId ? '' : settlementToDate,
        settlementId: cleanSettlementId,
        filename: 'GoOnStay_Settlement_Statement.pdf',
      });

      showToast('GoOnStay Settlement Statement PDF downloaded successfully!', 'success');
    } catch (err) {
      console.error('Failed to download settlement statement PDF:', err);
      let errorMsg = 'Failed to generate settlement statement PDF.';
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          errorMsg = json.error || json.detail || json.message || errorMsg;
        } catch (e) { /* ignore non-JSON error blob */ }
      } else if (err.response?.data?.error || err.response?.data?.detail || err.message) {
        errorMsg = err.response?.data?.error || err.response?.data?.detail || err.message;
      }
      showToast(errorMsg, 'error');
    } finally {
      setDownloadingStatement(false);
    }
  };

  const handleDownloadReservationStatementPdf = async () => {
    if (downloadingReservationPdf) return;
    setDownloadingReservationPdf(true);
    try {
      // Fetch ALL matching paginated reservation records from the backend (never just the visible page slice)
      const allRes = await ownerBookingService.getAllOwnerBookings(hotelQuery);
      const rawAll = allRes?.results || (Array.isArray(allRes) ? allRes : []);
      const allBookings = rawAll;
      const matchingReservations = allBookings.filter(matchesReservationFilters);

      const selectedHotelObj = selectedHotelFilter === 'ALL'
        ? null
        : hotels.find((h) => String(h.id) === String(selectedHotelFilter));
      const hotelFilterLabel = selectedHotelObj?.name || 'All Properties';

      const statusLabelMap = {
        ALL: 'All Reservations',
        CONFIRMED: 'Confirmed / Checked-In / Out',
        PENDING: 'Pending Payment',
        CANCELLATIONS: 'Cancellations & Refunds',
      };

      await generateReservationStatementPdf({
        reservations: matchingReservations,
        owner: user || profileForm,
        hotelFilterLabel,
        statusFilterLabel: statusLabelMap[reservationTabFilter] || reservationTabFilter || 'All Reservations',
        searchQuery: hotelBookingSearch,
        fromDate: reservationFromDate,
        toDate: reservationToDate,
        filename: 'GoOnStay_Reservation_Statement.pdf',
      });

      showToast(
        matchingReservations.length > 0
          ? `Reservation statement downloaded (${matchingReservations.length} record${matchingReservations.length === 1 ? '' : 's'}).`
          : 'Empty reservation statement PDF downloaded for the selected filters.',
        'success'
      );
    } catch (err) {
      console.error('Failed to generate reservation statement PDF:', err);
      const errorMsg =
        err.response?.data?.error ||
        err.response?.data?.detail ||
        err.message ||
        'Failed to generate reservation statement PDF.';
      showToast(errorMsg, 'error');
    } finally {
      setDownloadingReservationPdf(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || uploadingAvatar) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await profileService.updateProfile(formData);
      if (res?.success === false) throw new Error(res.message || 'Could not update profile photo.');
      await fetchOwnerProfile();
      showToast('Profile photo updated successfully!', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not update profile photo.'), 'error');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (changingPassword) return;
    if (!passwordForm.old_password || !passwordForm.new_password) {
      showToast('Please fill in both current and new password fields.', 'error');
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await authService.changePassword({
        old_password: passwordForm.old_password,
        new_password: passwordForm.new_password,
      });
      if (res?.data?.success === false) throw new Error(res.data.message || 'Could not change password.');
      setPasswordForm({ old_password: '', new_password: '', confirm_password: '' });
      setShowPasswordModal(false);
      showToast('Password changed successfully!', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to change password.'), 'error');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const payload = {
        first_name: profileForm.first_name,
        last_name: profileForm.last_name,
        phone_number: profileForm.phone_number,
        bio: profileForm.bio,
        preferred_language: profileForm.preferred_language,
        preferred_currency: profileForm.preferred_currency,
        email_notifications: profileForm.email_notifications,
        sms_notifications: profileForm.sms_notifications,
      };
      if (profileForm.dob) payload.dob = profileForm.dob;
      const res = await profileService.updateProfile(payload);
      if (res?.success === false) throw new Error(res.message || 'Could not save settings.');
      await fetchOwnerProfile();
      showToast('🎉 Host profile & portal settings saved successfully!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Could not save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSavePayoutAccount = async (e) => {
    e.preventDefault();
    if (!payoutForm.current_password) {
      showToast('🔒 Security Requirement: Please enter your login password to authorize payout destination changes.', 'error');
      return;
    }

    if (payoutForm.account_type === 'BANK_ACCOUNT') {
      if (!payoutForm.account_holder_name.trim() || !payoutForm.bank_name.trim() || !payoutForm.account_number.trim() || !payoutForm.ifsc_code.trim()) {
        showToast('Please fill all required bank account details.', 'error');
        return;
      }
      if (payoutForm.account_number !== payoutForm.confirm_account_number) {
        showToast('❌ Account numbers do not match. Please re-enter carefully.', 'error');
        return;
      }
    } else {
      if (!payoutForm.upi_id.trim()) {
        showToast('Please enter your valid UPI ID (e.g. owner@okhdfcbank).', 'error');
        return;
      }
      if (!payoutForm.account_holder_name.trim()) {
        showToast('Please enter the name on the UPI account.', 'error');
        return;
      }
    }

    setSavingPayout(true);
    try {
      const res = await api.post('/payments/payout-account/', {
        account_type: payoutForm.account_type,
        payout_method: payoutForm.account_type,
        account_holder_name: payoutForm.account_holder_name.trim(),
        bank_name: payoutForm.bank_name.trim(),
        account_number: payoutForm.account_number.trim(),
        confirm_account_number: payoutForm.confirm_account_number.trim(),
        ifsc_code: payoutForm.ifsc_code.trim().toUpperCase(),
        upi_id: payoutForm.upi_id.trim().toLowerCase(),
        username: user?.username || 'owner_rahul',
        email: user?.email || '',
        current_password: payoutForm.current_password,
      });

      // Seamlessly sync freshly issued token if user re-authenticated via login password
      if (res.data?.access) {
        localStorage.setItem('accessToken', res.data.access);
        if (res.data.refresh) {
          localStorage.setItem('refreshToken', res.data.refresh);
        }
      }

      showToast(res.data.message || '🎉 Payout destination verified and saved successfully!', 'success');
      setPayoutAccount(res.data.account);
      setShowPayoutModal(false);
      setPayoutForm(prev => ({
        ...prev,
        account_number: '',
        confirm_account_number: '',
        current_password: '',
      }));
      fetchOwnerData();
    } catch (err) {
      console.error('Save payout destination error:', err);
      let msg = err.response?.data?.error || err.response?.data?.detail;
      if (!msg && err.response?.data && typeof err.response.data === 'object') {
        const firstKey = Object.keys(err.response.data)[0];
        if (firstKey) {
          const val = err.response.data[firstKey];
          msg = Array.isArray(val) ? val[0] : String(val);
        }
      }
      if (!msg || msg === 'Authentication credentials were not provided.') {
        msg = '🔒 Authentication failed. Please verify your login password and try again.';
      }
      showToast(msg, 'error');
    } finally {
      setSavingPayout(false);
    }
  };

  const handleDeleteHotel = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      await api.delete(`/hotels/${id}/`);
      showToast(`Hotel "${name}" deleted successfully.`);
      setHotels(hotels.filter((h) => h.id !== id));
    } catch (err) {
      showToast('Failed to delete hotel.', 'error');
    }
  };

  const totalRooms = hotels.reduce((acc, h) => {
    const roomList = Array.isArray(h.rooms) ? h.rooms : [];
    const hotelUnitSum = roomList.reduce((sum, r) => {
      const units = Number(r.total_rooms) || (Array.isArray(r.all_room_numbers) ? r.all_room_numbers.length : 1);
      return sum + units;
    }, 0);
    return acc + (hotelUnitSum > 0 ? hotelUnitSum : (Number(h.total_rooms) || 0));
  }, 0);

  const getOwnerApproval = (bookingOrId) => {
    if (!bookingOrId) return null;
    if (typeof bookingOrId === 'object') {
      const oStatus = bookingOrId.owner_approval_status || bookingOrId.cancellation_breakdown?.owner_approval?.status;
      if (oStatus) return { status: String(oStatus).toUpperCase() };
    }
    return null;
  };

  const isCancelledOrRefundedBooking = (b) => {
    if (!b) return false;
    const bStatus = (b.booking_status || b.status || '').toUpperCase();
    const pStatus = (b.payment_status || '').toUpperCase();
    const cStatus = (b.cancellation_status || '').toUpperCase();
    const rStatus = (b.refund_status || '').toUpperCase();
    const approval = checkOwnerApprovalStatus(b);
    return (
      bStatus === 'CANCELLED' ||
      bStatus === 'CANCELLATION_REQUESTED' ||
      bStatus === 'OWNER_APPROVED' ||
      bStatus === 'OWNER_REJECTED' ||
      cStatus === 'CANCELLED' ||
      cStatus === 'OWNER_APPROVED' ||
      pStatus === 'REFUNDED' ||
      pStatus === 'REFUND_PENDING' ||
      pStatus === 'REFUND_PROCESSING' ||
      rStatus === 'REFUNDED' ||
      rStatus === 'REFUND_PENDING' ||
      approval === 'APPROVED' ||
      isCancellationBooking(b)
    );
  };

  // Exclude bookings that are paid, reversed, cancelled or marked ineligible by backend
  const nonPayableSettlementBookingIds = new Set(
    (settlementData.results || [])
      .filter((s) => s.status === 'PAID' || s.status === 'REVERSED' || s.booking_status === 'CANCELLED' || s.is_eligible === false)
      .map((s) => String(s.booking_id || s.booking))
  );

  const activeConfirmedBookings = bookings.filter((b) => {
    if (isCancelledOrRefundedBooking(b)) return false;
    const bStatus = (b.booking_status || b.status || '').toUpperCase();
    return bStatus === 'CONFIRMED' || bStatus === 'CHECKED_IN' || bStatus === 'CHECKED_OUT';
  });
  const confirmedBookings = activeConfirmedBookings;

  const grossRevenue = settlementData.summary?.total_gross !== undefined && settlementData.summary?.total_gross !== null
    ? parseFloat(settlementData.summary.total_gross)
    : activeConfirmedBookings.reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);
  const platformFee = settlementData.summary?.total_platform_commission !== undefined && settlementData.summary?.total_platform_commission !== null
    ? parseFloat(settlementData.summary.total_platform_commission)
    : grossRevenue * 0.10; // 10% platform commission

  const payableBookings = activeConfirmedBookings.filter(
    (b) => !nonPayableSettlementBookingIds.has(String(b.id)) && !nonPayableSettlementBookingIds.has(String(b.booking_id))
  );
  const payableGrossRevenue = payableBookings.reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);
  const payablePlatformFee = payableGrossRevenue * 0.10;

  // Prioritize backend-provided eligibility field without inventing local rules
  const backendEligible = settlementData.summary?.total_eligible !== undefined && settlementData.summary?.total_eligible !== null
    ? parseFloat(settlementData.summary.total_eligible)
    : null;
  const netEarnings = backendEligible !== null
    ? backendEligible
    : Math.max(0, payableGrossRevenue - payablePlatformFee);

  const matchesReservationFilters = (b) => {
    if (hotelBookingSearch && hotelBookingSearch.trim()) {
      const q = hotelBookingSearch.toLowerCase().trim();
      const matchSearch =
        String(b.id) === q ||
        String(b.booking_id || '').toLowerCase().includes(q) ||
        String(b.guest_name || '').toLowerCase().includes(q) ||
        String(b.hotel_details?.name || '').toLowerCase().includes(q) ||
        String(b.room_details?.title || '').toLowerCase().includes(q);
      if (!matchSearch) return false;
    }
    if (selectedHotelFilter !== 'ALL') {
      const matchHotel = b.hotel?.toString() === selectedHotelFilter.toString() ||
        b.hotel_details?.id?.toString() === selectedHotelFilter.toString() ||
        b.hotel_id?.toString() === selectedHotelFilter.toString();
      if (!matchHotel) return false;
    }
    if (reservationFromDate || reservationToDate) {
      const refDate = (b.check_in || b.created_at || '').slice(0, 10);
      if (!refDate) return false;
      if (reservationFromDate && refDate < reservationFromDate) return false;
      if (reservationToDate && refDate > reservationToDate) return false;
    }
    if (reservationTabFilter === 'CANCELLATIONS') {
      return isCancellationBooking(b);
    }
    if (reservationTabFilter === 'CONFIRMED') {
      const bStatus = (b.booking_status || b.status || '').toUpperCase();
      return (bStatus === 'CONFIRMED' || bStatus === 'CHECKED_IN' || bStatus === 'CHECKED_OUT') && !isCancellationBooking(b);
    }
    if (reservationTabFilter === 'PENDING') {
      const bStatus = (b.booking_status || b.status || '').toUpperCase();
      return bStatus === 'PENDING_PAYMENT' && !isCancellationBooking(b);
    }
    return true;
  };

  const filteredBookings = bookings.filter(matchesReservationFilters);
  const hasReservationClientFilters = Boolean(
    selectedHotelFilter !== 'ALL' ||
    reservationTabFilter !== 'ALL' ||
    (hotelBookingSearch && hotelBookingSearch.trim()) ||
    reservationFromDate ||
    reservationToDate
  );
  // Server pagination already returns <=10 rows per page; slice only when more than 10 rows are loaded in memory
  const visibleReservations = filteredBookings.length > 10
    ? filteredBookings.slice((bookingPage - 1) * ownerPageSize, bookingPage * ownerPageSize)
    : filteredBookings;
  const reservationsTotalForPagination =
    !hasReservationClientFilters && isBookingsPaginated && bookingsTotalCount > filteredBookings.length
      ? bookingsTotalCount
      : filteredBookings.length;

  // Analytics Calculations
  const [analyticsTimeframe, setAnalyticsTimeframe] = useState('6M');

  useEffect(() => {
    if (activeTab !== 'ANALYTICS') return;
    ownerBookingService.getAllOwnerBookings({ timeframe: analyticsTimeframe })
      .then((payload) => {
        const rawBookings = payload?.results || (Array.isArray(payload) ? payload : []);
        setBookings(rawBookings);
        setBookingsTotalCount(payload?.count ?? rawBookings.length);
      })
      .catch((err) => console.warn('Failed to load analytics bookings:', err));
  }, [analyticsTimeframe, activeTab]);
  const [hoveredBarIndex, setHoveredBarIndex] = useState(null);

  // Generate chart data dynamically: Daily for 30D, Monthly for 6M / 1Y
  const chartAnalyticsData = React.useMemo(() => {
    const now = new Date();

    if (analyticsTimeframe === '30D') {
      const days = [];
      // Generate last 30 days up to today
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const y = d.getFullYear();
        const m = d.getMonth();
        const dt = d.getDate();
        const monthShort = d.toLocaleString('en-US', { month: 'short' });
        const isToday = i === 0;

        const dayBookings = bookings.filter((b) => {
          if (isCancelledOrRefundedBooking(b)) return false;
          if (!b.created_at) return false;
          const bDate = new Date(b.created_at);
          return (
            bDate.getFullYear() === y &&
            bDate.getMonth() === m &&
            bDate.getDate() === dt
          );
        });

        const confirmedInDay = dayBookings.filter(b => {
          const bStatus = (b.booking_status || b.status || '').toUpperCase();
          return ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(bStatus);
        });

        const rev = confirmedInDay.reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);

        // Show date label on every 5th day, on today, or if day has revenue
        const showLabel = i % 5 === 0 || isToday || rev > 0;

        days.push({
          label: isToday ? 'Today' : `${dt} ${monthShort}`,
          shortLabel: `${dt}`,
          fullLabel: `${dt} ${monthShort} ${y}${isToday ? ' (Today)' : ''}`,
          revenue: rev,
          bookingsCount: dayBookings.length,
          confirmedCount: confirmedInDay.length,
          showLabel,
          isToday,
        });
      }

      const maxRev = Math.max(...days.map(d => d.revenue), 0);
      return days.map(d => ({
        ...d,
        heightPercent: maxRev > 0 && d.revenue > 0 ? Math.max(16, Math.round((d.revenue / maxRev) * 100)) : 0
      }));
    }

    if (analyticsTimeframe === '1Y') {
      // Year 2026: 12 calendar months
      const months = [];
      const currentYear = now.getFullYear();
      for (let m = 0; m < 12; m++) {
        const d = new Date(currentYear, m, 1);
        const monthKey = d.toLocaleString('en-US', { month: 'short' });

        const monthBookings = bookings.filter((b) => {
          if (isCancelledOrRefundedBooking(b)) return false;
          if (!b.created_at) return false;
          const bDate = new Date(b.created_at);
          return bDate.getMonth() === m && bDate.getFullYear() === currentYear;
        });

        const confirmedInMonth = monthBookings.filter((b) => {
          const bStatus = (b.booking_status || b.status || '').toUpperCase();
          return ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(bStatus);
        });

        const rev = confirmedInMonth.reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);

        months.push({
          label: monthKey,
          shortLabel: monthKey,
          fullLabel: `${d.toLocaleString('en-US', { month: 'long' })} ${currentYear}`,
          revenue: rev,
          bookingsCount: monthBookings.length,
          confirmedCount: confirmedInMonth.length,
          showLabel: true,
          isToday: m === now.getMonth(),
        });
      }

      const maxRev = Math.max(...months.map(m => m.revenue), 0);
      return months.map(m => ({
        ...m,
        heightPercent: maxRev > 0 && m.revenue > 0 ? Math.max(16, Math.round((m.revenue / maxRev) * 100)) : 0
      }));
    }

    // Default: '6M' (Last 6 Months)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = d.toLocaleString('en-US', { month: 'short' });
      const year = d.getFullYear();
      const monthIndex = d.getMonth();

      const monthBookings = bookings.filter((b) => {
        if (isCancelledOrRefundedBooking(b)) return false;
        if (!b.created_at) return false;
        const bDate = new Date(b.created_at);
        return bDate.getMonth() === monthIndex && bDate.getFullYear() === year;
      });

      const confirmedInMonth = monthBookings.filter((b) => {
        const bStatus = (b.booking_status || b.status || '').toUpperCase();
        return ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(bStatus);
      });

      const rev = confirmedInMonth.reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);

      months.push({
        label: monthKey,
        shortLabel: monthKey,
        fullLabel: `${d.toLocaleString('en-US', { month: 'long' })} ${year}`,
        revenue: rev,
        bookingsCount: monthBookings.length,
        confirmedCount: confirmedInMonth.length,
        showLabel: true,
        isToday: i === 0,
      });
    }

    const maxRev = Math.max(...months.map(m => m.revenue), 0);
    return months.map(m => ({
      ...m,
      heightPercent: maxRev > 0 && m.revenue > 0 ? Math.max(16, Math.round((m.revenue / maxRev) * 100)) : 0
    }));
  }, [bookings, analyticsTimeframe]);

  // Status Breakdown
  const statusCounts = React.useMemo(() => {
    const total = bookings.length || 1;
    const confirmed = bookings.filter(b => b.booking_status === 'CONFIRMED').length;
    const checkedIn = bookings.filter(b => b.booking_status === 'CHECKED_IN').length;
    const completed = bookings.filter(b => ['CHECKED_OUT', 'COMPLETED'].includes(b.booking_status)).length;
    const pending = bookings.filter(b => b.booking_status === 'PENDING_PAYMENT').length;
    const cancelled = bookings.filter(b => b.booking_status === 'CANCELLED').length;

    const successful = confirmed + checkedIn + completed;

    return {
      total: bookings.length,
      confirmed,
      checkedIn,
      completed,
      pending,
      cancelled,
      successPct: Math.round((successful / total) * 100) || 0,
      cancelledPct: Math.round((cancelled / total) * 100) || 0,
      pendingPct: Math.round((pending / total) * 100) || 0,
    };
  }, [bookings]);

  // Hotel performance list
  const hotelPerformanceList = React.useMemo(() => {
    return hotels.map((h) => {
      const hBookings = bookings.filter(b => (b?.hotel != null && h?.id != null && b.hotel.toString() === h.id.toString()) || (b?.hotel_details?.id != null && h?.id != null && b.hotel_details.id.toString() === h.id.toString()) || (b?.hotel_id != null && h?.id != null && b.hotel_id.toString() === h.id.toString()));
      const confirmed = hBookings.filter(b => ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(b.booking_status));
      const rev = confirmed.reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);
      const totalR = h.rooms?.length || 1;
      const occRate = (confirmed.length > 0 && totalR > 0)
        ? Math.min(100, Math.round(((confirmed.length * 2) / Math.max(1, totalR * 10)) * 100))
        : 0;

      return {
        id: h.id,
        name: h.name,
        city: h.city,
        star_rating: h.star_rating,
        primary_image: h.primary_image,
        totalBookings: hBookings.length,
        confirmedCount: confirmed.length,
        revenue: rev,
        occupancyRate: occRate
      };
    }).sort((a, b) => b.revenue - a.revenue);
  }, [hotels, bookings]);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const ownerMenuGroups = [
    {
      id: 'dashboard_home',
      title: '',
      items: [
        { id: 'OVERVIEW', label: 'Dashboard', icon: LayoutDashboard },
      ]
    },
    {
      id: 'property_management',
      title: 'PROPERTY MANAGEMENT',
      icon: Building2,
      items: [
        { id: 'PROPERTIES', label: 'Hotel Properties', icon: Building2 },
        { id: 'ROOM_OCCUPANCY', label: 'Room Status', icon: DoorClosed },
        { id: 'TASKS', label: 'Task Management', icon: ClipboardList },
      ]
    },
    {
      id: 'booking_guests',
      title: 'BOOKING & GUESTS',
      icon: Users,
      items: [
        { id: 'BOOKED_ROOMS', label: 'Reservations', icon: CalendarCheck },
        { id: 'REVIEWS', label: 'Reviews', icon: Star },
        { id: 'TICKETS', label: 'Support Tickets', icon: MessageSquare },
      ]
    },
    {
      id: 'finance_performance',
      title: 'FINANCE & PERFORMANCE',
      icon: Wallet,
      items: [
        { id: 'SETTLEMENTS', label: 'Settlements & Escrow', icon: Wallet },
        { id: 'SUBSCRIPTION', label: 'Subscription', icon: Crown },
      ]
    },
    {
      id: 'account_settings',
      title: 'ACCOUNT & SETTINGS',
      icon: Settings,
      items: [
        { id: 'SETTING_PROFILE', label: 'My Profile', icon: User },
        { id: 'SETTING_PAYOUT', label: 'Bank & Payouts', icon: Landmark },
        { id: 'SETTING_NOTIFICATIONS', label: 'Notifications', icon: Bell },
      ]
    }
  ];

  const handleSelectTab = (tabId, filter) => {
    setActiveTab(tabId);
    if (filter) {
      setSelectedHotelFilter(filter);
    }
    const slug = TAB_TO_SLUG[tabId] || 'overview';
    navigate(`/owner/dashboard/${slug}`);
  };

  const handleSendResponse = async (reviewId) => {
    if (!responseText.trim()) return;
    setSubmittingResponse(true);
    try {
      const res = await api.post(`/reviews/${reviewId}/respond/`, { response: responseText });
      showToast('Your official response to guest review has been posted!');
      const updatedReview = res.data.review || res.data;
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? updatedReview : r)));
      setRespondingReviewId(null);
      setResponseText('');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to submit response.', 'error');
    } finally {
      setSubmittingResponse(false);
    }
  };

  return (
    <div className="hotel-owner-panel min-h-screen overflow-x-clip bg-[#F8F9FB] text-slate-900 flex font-sans">

      {/* Dedicated Hotel Owner Sidebar */}
      <OwnerSidebar
        menuGroups={ownerMenuGroups}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onHeaderClick={() => handleSelectTab('OVERVIEW')}
        title="GoOnStay"
        badgeText="HOTEL OWNER"
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
      />

      {/* Main Right Content Panel */}
      <div className="flex-1 min-w-0 min-h-screen overflow-x-hidden flex flex-col py-2.5 sm:py-5 px-2 sm:px-6 lg:px-7 gap-3 sm:gap-5">

        {/* Floating Rounded Header Card */}
        {(() => {
          const currentTabLabel =
            activeTab === 'OVERVIEW' ? 'Hotel Owner Dashboard' :
              activeTab === 'PROPERTIES' ? 'Hotel Properties' :
                activeTab === 'ROOM_OCCUPANCY' ? 'Room Status' :
                  activeTab === 'TASKS' ? 'Task Management' :
                    activeTab === 'BOOKED_ROOMS' ? 'Reservations' :
                      activeTab === 'REVIEWS' ? 'Reviews' :
                        activeTab === 'TICKETS' ? 'Support Tickets' :
                          activeTab === 'SETTLEMENTS' ? 'Settlements & Escrow' :
                            activeTab === 'ANALYTICS' ? 'Revenue & Analytics' :
                              activeTab === 'SUBSCRIPTION' ? 'Subscription' :
                                (activeTab === 'SETTING_PROFILE' || activeTab === 'SETTINGS') ? 'My Profile' :
                                  (activeTab === 'SETTING_PAYOUT' || activeTab === 'SETTING_RAZORPAY') ? 'Bank & Payouts' :
                                    activeTab === 'SETTING_NOTIFICATIONS' ? 'Notifications' : 'Hotel Owner Dashboard';

          const tabMeta = {
            OVERVIEW: { icon: TrendingUp, subtitle: 'Monitor live bookings, properties, and partner earnings at a glance.' },
            PROPERTIES: { icon: Building2, subtitle: 'Manage your listed properties, rooms, and live availability.' },
            ROOM_OCCUPANCY: { icon: BedDouble, subtitle: 'Track room unit status and occupancy across your properties.' },
            TASKS: { icon: ClipboardList, subtitle: 'Assign and track housekeeping, maintenance, and staff tasks.' },
            BOOKED_ROOMS: { icon: CalendarCheck, subtitle: 'View and manage guest reservations, check-ins, and statements.' },
            REVIEWS: { icon: Star, subtitle: 'Monitor guest ratings, feedback, and respond to reviews.' },
            TICKETS: { icon: MessageSquare, subtitle: 'Track and resolve guest and partner support tickets.' },
            SETTLEMENTS: { icon: Wallet, subtitle: 'Review gross bookings, platform fees, escrow, and payouts.' },
            ANALYTICS: { icon: TrendingUp, subtitle: 'Analyze revenue trends, occupancy, and booking performance.' },
            SETTING_PROFILE: { icon: User, subtitle: 'Update your personal profile and contact information.' },
            SETTINGS: { icon: User, subtitle: 'Update your personal profile and account preferences.' },
            SETTING_PAYOUT: { icon: Landmark, subtitle: 'Configure your verified bank or UPI payout destination.' },
            SETTING_RAZORPAY: { icon: Landmark, subtitle: 'Configure your verified bank or UPI payout destination.' },
            SETTING_NOTIFICATIONS: { icon: Bell, subtitle: 'Manage email, SMS, and push notification preferences.' },
          };
          const ActiveTabIcon = tabMeta[activeTab]?.icon || Building2;
          const activeTabSubtitle = tabMeta[activeTab]?.subtitle || 'Manage your hotel partner portal.';

          return activeTab === 'SUBSCRIPTION' ? null : (
            <div className="bg-white border border-slate-100 px-3 sm:px-5 py-2 sm:py-2.5 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-slate-50 text-slate-600 hover:text-[#8B63B5] hover:bg-[#F4EFFA] border border-slate-200/80 transition-colors cursor-pointer shrink-0"
                  title="Open menu"
                  aria-label="Open menu"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="hidden sm:flex w-8 h-8 rounded-xl bg-[#F4EFFA] border border-[#E4D7F5] items-center justify-center text-[#8B63B5] shrink-0">
                  <ActiveTabIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-[14px] sm:text-lg font-black text-slate-900 tracking-tight leading-tight truncate">
                    {currentTabLabel}
                  </h1>
                  {activeTab === 'ROOM_OCCUPANCY' && (
                    <p className="text-[11px] text-slate-500 font-semibold leading-tight mt-0.5 whitespace-nowrap">
                      🔴 BOOKED / RESERVED  🟢 AVAILABLE
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {activeTab === 'BOOKED_ROOMS' && (
                  <button
                    type="button"
                    onClick={handleDownloadReservationStatementPdf}
                    disabled={downloadingReservationPdf}
                    className="px-3.5 py-1.5 rounded-full bg-[#F4EFFA] hover:bg-[#E4D7F5] text-[#764EA0] border border-[#D6C3EE] text-xs font-black flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                    title="Download PDF Statement for all matching reservations"
                  >
                    <Download className="w-3.5 h-3.5 text-[#8B63B5]" />
                    <span>{downloadingReservationPdf ? 'Generating PDF...' : 'Download Statement PDF'}</span>
                  </button>
                )}
                {activeTab === 'REVIEWS' && (
                  <div className="flex items-center gap-2">
                    {hotels.length > 1 && (
                      <select
                        value={selectedReviewHotelFilter}
                        onChange={(e) => setSelectedReviewHotelFilter(e.target.value)}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-bold text-slate-700 outline-none focus:border-[#8B63B5]"
                      >
                        <option value="ALL">All Properties ({hotels.length})</option>
                        {hotels.map((h) => (
                          <option key={h.id} value={h.id}>{h.name}</option>
                        ))}
                      </select>
                    )}
                    <select
                      value={selectedStarFilter}
                      onChange={(e) => setSelectedStarFilter(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-bold text-slate-700 outline-none focus:border-[#8B63B5]"
                    >
                      <option value="ALL">All Stars ({reviews.length})</option>
                      <option value="5">5 Stars ({reviews.filter((r) => Math.round(Number(r.rating || 5)) === 5).length})</option>
                      <option value="4">4 Stars ({reviews.filter((r) => Math.round(Number(r.rating || 5)) === 4).length})</option>
                      <option value="3">3 Stars ({reviews.filter((r) => Math.round(Number(r.rating || 5)) === 3).length})</option>
                      <option value="2">2 Stars ({reviews.filter((r) => Math.round(Number(r.rating || 5)) === 2).length})</option>
                      <option value="1">1 Star ({reviews.filter((r) => Math.round(Number(r.rating || 5)) === 1).length})</option>
                    </select>
                  </div>
                )}
                {activeTab === 'SETTLEMENTS' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadStatementPdf()}
                      disabled={downloadingStatement}
                      className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-[#8B63B5]/25 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      title="Download Official Settlement Statement PDF"
                    >
                      <Download className="w-3.5 h-3.5 text-white" />
                      <span>{downloadingStatement ? 'Generating PDF...' : 'Download Statement PDF'}</span>
                    </button>
                    {payoutAccount?.is_verified ? (
                      <button
                        type="button"
                        onClick={() => setShowPayoutModal(true)}
                        className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{payoutAccount.destination_summary}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowPayoutModal(true)}
                        className="px-3.5 py-1.5 rounded-full bg-[#F4EFFA] text-[#8B63B5] border border-[#E4D7F5] text-xs font-bold flex items-center gap-1.5 hover:bg-[#EAE0F6] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Landmark className="w-4 h-4 text-[#8B63B5]" />
                        <span>Register Payout Destination</span>
                      </button>
                    )}
                  </div>
                )}
                {activeTab === 'OVERVIEW' && (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <NotificationBell />
                    <OwnerHeaderProfileDropdown
                      avatarUrl={profileMeta.avatar}
                      fullNameOverride={`${profileForm.first_name || ''} ${profileForm.last_name || ''}`.trim()}
                      onOpenProfile={() => handleSelectTab('SETTING_PROFILE')}
                    />
                  </div>
                )}
                {activeTab === 'ROOM_OCCUPANCY' && (
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs shrink-0">
                    <span className="text-[11px] font-bold text-slate-500">Date:</span>
                    <input
                      type="date"
                      value={occupancyDate}
                      onKeyDown={(e) => e.preventDefault()}
                      onPaste={(e) => e.preventDefault()}
                      onDrop={(e) => e.preventDefault()}
                      onClick={(e) => {
                        try {
                          e.currentTarget.showPicker?.();
                        } catch {
                          // showPicker may throw if not supported or blocked
                        }
                      }}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setOccupancyDate(nextDate);
                        if (activeTab === 'ROOM_OCCUPANCY') {
                          ensureRoomsLoaded(null, nextDate);
                        }
                      }}
                      className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer select-none caret-transparent"
                    />
                  </div>
                )}
                {activeTab === 'PROPERTIES' && (
                  <Link
                    to="/owner/hotels/new"
                    style={{ color: '#ffffff' }}
                    className="bg-[#8B63B5] hover:bg-[#764EA0] text-white !text-white font-black text-[11px] sm:text-xs py-2 sm:py-2.5 px-3 sm:px-4.5 rounded-full shadow-md shadow-[#8B63B5]/25 inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 leading-none"
                  >
                    <Plus className="w-4 h-4 stroke-[3] text-white shrink-0" />
                    <span className="text-white !text-white font-black" style={{ color: '#ffffff' }}>Add New Hotel</span>
                  </Link>
                )}
                {activeTab === 'TASKS' && (
                  <button
                    type="button"
                    onClick={() => setTaskCreateTrigger(prev => prev + 1)}
                    style={{ color: '#ffffff' }}
                    className="bg-[#8B63B5] hover:bg-[#764EA0] text-white !text-white font-black text-xs py-2.5 px-4.5 rounded-full shadow-md shadow-[#8B63B5]/25 inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 leading-none cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[3] text-white shrink-0" />
                    <span className="text-white !text-white font-black" style={{ color: '#ffffff' }}>Add Task</span>
                  </button>
                )}
                {(activeTab === 'SETTINGS' || activeTab === 'SETTING_PROFILE') && (
                  <button
                    type="submit"
                    form="owner-settings-form"
                    disabled={savingSettings}
                    className="bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold text-xs py-2.5 px-5 rounded-full shadow-md shadow-[#8B63B5]/25 inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 leading-none cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>{t('loading')}</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>{t('save_changes', 'Save Changes')}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Dashboard Home Overview — Modern Blue SaaS Bento Grid */}
        {activeTab === 'OVERVIEW' && (
          (() => {
            const isFiltered = selectedHotelFilter && selectedHotelFilter !== 'ALL';
            const filteredHotels = isFiltered
              ? hotels.filter((h) => String(h.id) === String(selectedHotelFilter))
              : hotels;
            const matchesHotel = (b) =>
              !isFiltered ||
              String(b.hotel) === String(selectedHotelFilter) ||
              String(b.hotel_details?.id) === String(selectedHotelFilter) ||
              String(b.room_details?.hotel) === String(selectedHotelFilter);
            const filteredBookings = bookings.filter(matchesHotel);
            const filteredConfirmed = confirmedBookings.filter(matchesHotel);
            const filteredTotalRooms = isFiltered
              ? filteredHotels.reduce(
                (acc, h) =>
                  acc +
                  ((h.rooms || []).reduce((s, r) => s + Number(r.total_rooms ?? r.quantity ?? 1), 0) ||
                    Number(h.total_rooms || 0)),
                0
              )
              : totalRooms;
            const filteredNetEarnings = (() => {
              const summaryGross = parseFloat(
                settlementData?.summary?.total_gross ??
                settlementData?.summary?.gross_bookings ??
                NaN
              );
              if (selectedHotelFilter === 'ALL' && Number.isFinite(summaryGross) && summaryGross >= 0) {
                return summaryGross;
              }
              return filteredBookings
                .filter((b) => {
                  const st = String(b.booking_status || b.status || '').toUpperCase();
                  const pay = String(b.payment_status || '').toUpperCase();
                  return (
                    st !== 'CANCELLED' &&
                    st !== 'REFUNDED' &&
                    (pay === 'PAID' || pay === 'CONFIRMED' || pay === 'CAPTURED')
                  );
                })
                .reduce((acc, b) => acc + (parseFloat(b.total_amount || b.total_price || 0) || 0), 0);
            })();
            return (
              <OwnerOverviewBento
                hotels={hotels}
                totalRooms={filteredTotalRooms}
                bookings={bookings}
                confirmedBookings={filteredConfirmed}
                netEarnings={filteredNetEarnings}
                reviews={reviews}
                subscriptionData={subscriptionData}
                ownerName={`${profileForm.first_name || user?.first_name || ''} ${profileForm.last_name || user?.last_name || ''}`.trim() || user?.username || 'Hotel Owner'}
                selectedHotelFilter={selectedHotelFilter}
                onSelectHotel={setSelectedHotelFilter}
                selectedDateProp={dashboardDate}
                onDateChange={setDashboardDate}
                onSelectTab={handleSelectTab}
                onSelectBooking={setSelectedBookingForDetails}
              />
            );
          })()
        )}

        {/* Tab Content 1: Hotel Properties */}
        {activeTab === 'PROPERTIES' && (
          <div className="space-y-6">
            {/* Filter Notice Banner if filtered from notification/search */}
            {hotelBookingSearch && (
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                  <span>
                    Showing filtered reservation for Booking: <strong className="font-mono text-slate-900">#{hotelBookingSearch}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHotelBookingSearch('');
                  }}
                  className="text-xs font-black text-rose-600 hover:text-rose-800 underline cursor-pointer ml-3 whitespace-nowrap"
                >
                  Show All Reservations
                </button>
              </div>
            )}

            {loading ? (
              <div className="text-center py-16 card-white">
                <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-xs font-bold text-slate-500">Loading your hotel properties...</p>
              </div>
            ) : hotels.length === 0 ? (
              <div className="card-white p-12 text-center space-y-4">
                <Building2 className="w-12 h-12 text-[#8B63B5] mx-auto opacity-50" />
                <h3 className="text-lg font-black text-slate-900">No Hotels Registered Yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  You haven't listed any hotel property yet. Click below to add your first hotel and start receiving room reservations!
                </p>
                <Link
                  to="/owner/hotels/new"
                  style={{ color: '#ffffff' }}
                  className="bg-[#8B63B5] hover:bg-[#764EA0] text-white !text-white font-black text-xs py-2.5 px-6 rounded-full shadow-md shadow-[#8B63B5]/25 inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap leading-none"
                >
                  <Plus className="w-4 h-4 stroke-[3] text-white shrink-0" />
                  <span className="text-white !text-white font-black" style={{ color: '#ffffff' }}>Add Your First Hotel</span>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col min-h-[calc(100vh-110px)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {hotels.slice((hotelPage - 1) * ownerPageSize, hotelPage * ownerPageSize).map((hotel) => (
                    <div key={hotel.id} className="card-white overflow-hidden flex flex-col group hover:shadow-lg transition-all border border-slate-200">

                      {/* Image Header */}
                      <div className="relative h-32 sm:h-40 bg-slate-200">
                        <img
                          src={hotel.primary_image || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80'}
                          alt={hotel.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-3 right-3 glass-pill px-3 py-1 rounded-full text-xs font-black text-white flex items-center gap-1 shadow-lg border border-white/30">
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span>{hotel.star_rating} Star</span>
                        </div>
                        <div className={`absolute top-3 left-3 glass-pill px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-lg border ${hotel.is_approved || hotel.status === 'APPROVED'
                          ? 'border-emerald-400/40 text-emerald-300'
                          : ['REJECTED', 'CANCELLED'].includes(String(hotel.status || '').toUpperCase()) || hotel.is_rejected
                            ? 'border-rose-400/40 text-rose-300'
                            : 'border-amber-400/40 text-amber-300 animate-pulse'
                          }`}>
                          {hotel.is_approved || hotel.status === 'APPROVED'
                            ? '✓ LIVE & APPROVED'
                            : ['REJECTED', 'CANCELLED'].includes(String(hotel.status || '').toUpperCase()) || hotel.is_rejected
                              ? '✕ APPROVAL CANCELLED / REJECTED'
                              : '⏳ PENDING SUPER ADMIN APPROVAL'}
                        </div>
                      </div>

                      {/* Body Content */}
                      <div className="p-5 flex flex-col flex-grow space-y-3">
                        <h3 className="text-lg font-extrabold text-slate-900 line-clamp-1">{hotel.name}</h3>

                        {!hotel.is_approved && hotel.status !== 'APPROVED' && (
                          ['REJECTED', 'CANCELLED'].includes(String(hotel.status || '').toUpperCase()) || hotel.is_rejected ? (
                            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-bold flex items-center gap-1.5">
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>
                                Hotel approval has been cancelled/rejected by Super Admin.
                                {hotel.rejection_reason ? ` Reason: ${hotel.rejection_reason}` : ''}
                              </span>
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>Under Review by Super Admin. Hotel will be published live once approved.</span>
                            </div>
                          )
                        )}

                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                          <MapPin className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" />
                          <span className="truncate">{hotel.address}, {hotel.city}</span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {hotel.description}
                        </p>

                        <div className="mt-auto pt-3 flex items-center justify-between text-xs border-t border-slate-100 font-bold">
                          <span className="text-slate-500">Starting Price:</span>
                          <span className="text-[#8B63B5] font-black text-sm">₹{hotel.starting_price}/night</span>
                        </div>
                      </div>

                      {/* Action Bar */}
                      <div className="p-2.5 sm:p-4 bg-slate-50 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2">
                        <Link
                          to={`/owner/hotels/${hotel.id}/rooms`}
                          className="bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold rounded-full shadow-sm shadow-[#8B63B5]/25 py-2.5 px-2 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 leading-none"
                        >
                          <BedDouble className="w-3.5 h-3.5 shrink-0" />
                          Rooms
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleViewHotelBookings(hotel)}
                          className="py-2.5 px-2 rounded-xl bg-[#F4EFFA] hover:bg-[#8B63B5] text-[#8B63B5] hover:text-white border border-[#E4D7F5] hover:border-[#8B63B5] text-[11px] font-extrabold transition-all inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap leading-none shadow-2xs"
                          title="View Guest Bookings"
                        >
                          <User className="w-3.5 h-3.5 shrink-0" />
                          Bookings
                        </button>

                        <div className="flex items-center gap-1">
                          <Link
                            to={`/owner/hotels/${hotel.id}/edit`}
                            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-[#8B63B5] hover:border-[#8B63B5] transition-colors flex-1 inline-flex items-center justify-center text-center font-bold text-xs shrink-0 leading-none min-h-[36px]"
                            title="Edit Hotel"
                          >
                            Edit
                          </Link>

                          <button
                            onClick={() => handleDeleteHotel(hotel.id, hotel.name)}
                            className="p-2 rounded-xl bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 transition-colors inline-flex items-center justify-center shrink-0 min-h-[36px] min-w-[36px] cursor-pointer"
                            title="Delete Hotel"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" />
                          </button>
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
                <div className="mt-auto pt-4">
                  <Pagination
                    currentPage={hotelPage}
                    totalItems={hotels.length}
                    itemsPerPage={ownerPageSize}
                    onPageChange={setHotelPage}
                    onPageSizeChange={(sz) => { setOwnerPageSize(sz); setHotelPage(1); }}
                    color="teal"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab Content: My Subscription / Manage Plan */}
        {activeTab === 'SUBSCRIPTION' && (
          <div className="space-y-6">

            {/* Header Strip & Plan Status Overview */}
            <div className="card-white px-4 py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-slate-50 text-slate-600 hover:text-[#8B63B5] hover:bg-[#F4EFFA] border border-slate-200/80 transition-colors cursor-pointer shrink-0"
                  title="Open menu"
                  aria-label="Open menu"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="w-9 h-9 rounded-xl bg-[#F4EFFA] border border-[#F4EFFA] flex items-center justify-center text-[#8B63B5] shrink-0">
                  <Crown className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                    <span>My Subscription / Manage Plan</span>
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase border ${subscriptionData?.currentPlan?.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : subscriptionData?.currentPlan?.status === 'EXPIRED'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                      {subscriptionData?.currentPlan?.status || (loadingSubscription ? 'Loading' : subscriptionError ? 'Unavailable' : 'No plan')}
                    </span>
                  </h2>
                </div>
              </div>
            </div>

            {!subscriptionData?.currentPlan && (
              <div role="status" className="card-white p-5 rounded-2xl text-sm text-slate-700">
                {loadingSubscription ? 'Loading subscription...' : subscriptionError
                  ? 'Unable to load the subscription.'
                  : 'No current plan was returned by the server.'}
                {!loadingSubscription && <button type="button" className="ml-3 underline" onClick={() => loadSubscriptionData(true)}>Refresh</button>}
              </div>
            )}
            {subscriptionData?.currentPlan && (
              <div className="card-white p-4 sm:p-5 rounded-2xl border-2 border-[#8B63B5]/30 bg-gradient-to-br from-white via-white to-[#F4EFFA]/30 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#8B63B5]/5 rounded-bl-full pointer-events-none" />

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#8B63B5] text-white">
                        {['ACTIVE', 'CURRENT'].includes(subscriptionData.currentPlan.status) ? 'Current Plan' : 'Subscription Plan'}
                      </span>
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${subscriptionData?.currentPlan?.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : subscriptionData?.currentPlan?.status === 'EXPIRED'
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}>
                        {subscriptionData.currentPlan.status}
                      </span>
                    </div>
                    <h3 className="text-2xl font-black text-slate-900">
                      {subscriptionData.currentPlan.name}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Provides verified host benefits, property slots, and reduced commission tariffs.
                    </p>
                  </div>

                  <div className="text-left md:text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Annual list price</span>
                    <div className="flex items-baseline md:justify-end gap-1">
                      <span className="text-3xl font-black text-slate-900 font-mono">
                        {currentRate == null ? 'Unavailable' : '\u20b9' + Number(currentRate).toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-bold text-slate-500">/ year</span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 mt-1 flex items-center md:justify-end gap-1.5">
                      <span className="text-[#8B63B5] font-black">Billed Annually</span>
                      <span>•</span>
                      <span className="bg-[#F4EFFA] text-[#8B63B5] px-2 py-0.5 rounded font-black text-[10px] border border-[#E4D7F5]">12 Months Validity</span>
                    </div>
                  </div>
                </div>

                {/* Current Plan Key Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-6 border-b border-slate-100">
                  <div className="p-3.5 bg-[#F4EFFA]/60 rounded-xl border border-[#F4EFFA]">
                    <span className="text-[10px] font-bold text-[#764EA0] uppercase tracking-wider block mb-1">Plan Name</span>
                    <p className="text-xs font-black text-[#8B63B5] flex items-center gap-1.5 truncate">
                      <Crown className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" />
                      <span className="truncate">{subscriptionData.currentPlan.name}</span>
                    </p>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">{subscriptionData.currentPlan.purchase_date ? 'Plan Purchased Date' : 'Plan Start Date'}</span>
                    <p className="text-xs font-black text-slate-800 flex items-center gap-1.5" title="Plan purchase / activation date">
                      <CalendarIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{formatSubscriptionDate(subscriptionData.currentPlan.purchase_date || subscriptionData.currentPlan.activation_date, 'Not provided')}</span>
                    </p>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Plan Expiry Date</span>
                    <p className="text-xs font-black text-slate-800 flex items-center gap-1.5" title="Accurate expiration date in Asia/Kolkata">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">{formatSubscriptionDate(subscriptionData.currentPlan.expiry_date, 'Not provided')}</span>
                    </p>
                  </div>

                  <div className={`p-3.5 rounded-xl border ${subscriptionData?.currentPlan?.status === 'ACTIVE'
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : subscriptionData?.currentPlan?.status === 'EXPIRED'
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-amber-50/70 border-amber-200'
                    }`}>
                    <span className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${subscriptionData?.currentPlan?.status === 'ACTIVE'
                      ? 'text-emerald-800'
                      : subscriptionData?.currentPlan?.status === 'EXPIRED'
                        ? 'text-rose-800'
                        : 'text-amber-800'
                      }`}>Subscription Status</span>
                    <p className={`text-xs font-black flex items-center gap-1.5 ${subscriptionData?.currentPlan?.status === 'ACTIVE'
                      ? 'text-emerald-800'
                      : subscriptionData?.currentPlan?.status === 'EXPIRED'
                        ? 'text-rose-800'
                        : 'text-amber-800'
                      }`}>
                      <span className={`w-2 h-2 rounded-full ${subscriptionData?.currentPlan?.status === 'ACTIVE'
                        ? 'bg-emerald-500 animate-pulse'
                        : subscriptionData?.currentPlan?.status === 'EXPIRED'
                          ? 'bg-rose-500'
                          : 'bg-amber-500'
                        }`}></span>
                      <span>{subscriptionData.currentPlan.status}</span>
                    </p>
                  </div>
                </div>

                {/* Plan Features Checklist */}
                <div className="pt-6">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-3">
                    Plan Features
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {(subscriptionData.currentPlan.features).map((feat, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            )}

            {/* 2. UPCOMING SUBSCRIPTION QUEUE (Conditional Display) */}
            {(() => {
              const queueItems = Array.isArray(subscriptionData?.queuedPlans) && subscriptionData.queuedPlans.length > 0
                ? subscriptionData.queuedPlans
                : (subscriptionData?.upcomingPlan ? [subscriptionData.upcomingPlan] : []);
              if (queueItems.length === 0) return null;
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-black text-slate-900">Upcoming Subscription Queue</h3>
                      <p className="text-xs text-slate-500 font-medium">
                        Your next subscription will automatically activate when your current subscription expires.
                      </p>
                    </div>
                    <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      {queueItems.length} Scheduled
                    </span>
                  </div>
                  {queueItems.map((nextPlan, qIdx) => {
                    const activationDate = nextPlan.formatted_activation_date || (nextPlan.scheduled_activation_date || nextPlan.activation_date ? formatDisplayDate(nextPlan.scheduled_activation_date || nextPlan.activation_date) : 'Not provided');
                    const expiryDate = nextPlan.formatted_expiration_date || (nextPlan.expiry_date ? formatDisplayDate(nextPlan.expiry_date) : 'Not provided');
                    const purchaseDate = nextPlan.purchase_date ? formatDisplayDate(nextPlan.purchase_date) : 'Not provided';
                    const refId = nextPlan.transaction_id || 'Not provided';
                    const paymentStatus = String(nextPlan.payment_status || 'Not provided').toUpperCase();
                    const subStatus = String(nextPlan.status || 'SCHEDULED').toUpperCase();
                    return (
                      <div
                        key={nextPlan.subscription_id ?? qIdx}
                        className="card-white p-5 sm:p-6 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-50/40 via-white to-amber-50/20 shadow-sm space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                              <Clock className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-white">
                                  Queue #{nextPlan.queue_position || qIdx + 1}
                                </span>
                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border bg-amber-100 text-amber-900 border-amber-300">
                                  {subStatus}
                                </span>
                              </div>
                              <h4 className="text-lg font-black text-slate-900 mt-1">{nextPlan.name}</h4>
                            </div>
                          </div>
                          <div className="text-left sm:text-right">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Amount Paid</span>
                            <span className="text-xl font-black text-slate-900 font-mono">
                              ₹{Number(nextPlan.amount ?? nextPlan.price ?? 0).toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs font-bold text-slate-500"> / {nextPlan.period || 'year'}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                          <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Purchased</span>
                            <span className="font-bold text-slate-800">{purchaseDate}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Activates On</span>
                            <span className="font-bold text-amber-800">{activationDate}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Expires On</span>
                            <span className="font-bold text-slate-800">{expiryDate}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Payment</span>
                            <span className="font-bold text-slate-800">{paymentStatus}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Validity</span>
                            <span className="font-bold text-slate-800">{nextPlan.validity || '12 Months'}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Reference ID</span>
                            <span className="font-mono font-bold text-slate-800 truncate block" title={String(refId)}>{String(refId)}</span>
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2">
                          {activationDate !== 'Not provided'
                            ? `This plan is scheduled to activate automatically on ${activationDate}, once your current active plan expires.`
                            : 'Activation date will appear here once provided by the server. Your current plan remains active until expiry.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
            {false && subscriptionData?.upcomingPlan && (
              <div className="card-white p-6 sm:p-8 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-50/40 via-white to-amber-50/20 shadow-md space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center font-bold">
                      <Clock className="w-5 h-5 text-amber-700" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-white">
                          Upcoming Purchased Plan
                        </span>
                        <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${String(subscriptionData.upcomingPlan.status).toUpperCase() === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}>
                          Status: {String(subscriptionData.upcomingPlan.status || 'SCHEDULED').toUpperCase()}
                        </span>

                      </div>
                      <h3 className="text-xl font-black text-slate-900 mt-1">
                        {subscriptionData.upcomingPlan.name}
                      </h3>
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Plan Amount</span>
                    <div className="flex items-baseline sm:justify-end gap-1">
                      <span className="text-2xl font-black text-slate-900 font-mono">
                        ₹{Number(subscriptionData.upcomingPlan.amount || subscriptionData.upcomingPlan.price || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-bold text-slate-500">/ year</span>
                    </div>
                    <span className="text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 mt-1 inline-block">
                      Billed Annually (12 Months Validity)
                    </span>
                  </div>
                </div>

                {/* PROMINENT SCHEDULED ACTIVATION DATE BANNER */}
                {(() => {
                  const scheduledIso = subscriptionData.upcomingPlan.scheduled_activation_date || subscriptionData.upcomingPlan.activation_date;
                  const scheduledMs = scheduledIso ? new Date(scheduledIso).getTime() : null;
                  const activeFromIso = scheduledMs ? new Date(scheduledMs).toISOString() : null;
                  return (
                    <div className="p-4 sm:p-5 rounded-xl bg-amber-100/70 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                      <div className="flex items-start sm:items-center gap-3">
                        <CalendarIcon className="w-7 h-7 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
                        <div>
                          <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider block">
                            Scheduled Activation Date
                          </span>
                          <p className="text-base sm:text-lg font-black text-slate-900">
                            {formatSubscriptionDate(scheduledIso)}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span className="text-xs font-bold text-amber-950 bg-amber-200/80 px-2 py-0.5 rounded-md border border-amber-300">
                              New Plan Active From: {formatSubscriptionDate(activeFromIso)}
                            </span>

                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-amber-900 font-medium max-w-xs sm:text-right leading-relaxed">
                        Activation follows the subscription schedule confirmed by GoOnStay.
                      </div>
                    </div>
                  );
                })()}

                {/* Upcoming Plan Features */}
                {Array.isArray(subscriptionData.upcomingPlan.features) && subscriptionData.upcomingPlan.features.length > 0 && (
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                      Features to unlock on activation
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {subscriptionData.upcomingPlan.features.map((feat, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs font-bold text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. AVAILABLE PLANS SECTION */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Available Subscription Plans</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {isSubscriptionQueueFull
                      ? 'You already have a scheduled plan. You can buy or renew once no plans are waiting to activate.'
                      : 'You can have one active plan and schedule one additional plan. It starts when your current plan expires.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {subscriptionPlans.map((plan) => {
                  const state = ownerSubscriptionService.getPlanState(subscriptionData, plan.id);
                  const isCurrentActive = state === 'current';
                  const isUpcoming = state === 'scheduled';
                  const paymentPending = pendingPayments[plan.id];
                  const isPurchasing = purchasingPlanId === plan.id;

                  return (
                    <div
                      key={plan.id}
                      className={`card-white rounded-2xl border p-6 flex flex-col justify-between transition-all duration-200 relative ${isCurrentActive
                        ? 'border-2 border-emerald-500 ring-4 ring-emerald-500/15 shadow-lg bg-emerald-50/15'
                        : isUpcoming
                          ? 'border-amber-400 ring-2 ring-amber-400/20 shadow-md bg-amber-50/10'
                          : plan.isPopular
                            ? 'border-slate-300 shadow-md hover:border-[#8B63B5]'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                    >
                      {/* Plan Header */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${plan.badgeColor}`}>
                            {plan.badge}
                          </span>
                          {isCurrentActive && (
                            <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-md border border-emerald-300 uppercase inline-flex items-center gap-1 shadow-2xs">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Current Plan
                            </span>
                          )}
                          {isUpcoming && (
                            <span className="text-[10px] font-black text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 uppercase">
                              Scheduled
                            </span>
                          )}
                        </div>

                        <div>
                          <h4 className="text-xl font-black text-slate-900">{plan.name}</h4>
                          <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">{plan.description}</p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 space-y-1.5">
                          <div className="flex items-baseline gap-1">
                            <span className="text-3xl font-black text-slate-900 font-mono">
                              ₹{plan.price.toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs font-bold text-slate-500">/ year</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 pt-0.5">
                            <span className="text-[#8B63B5] font-black">Billed Annually</span>
                            <span className="bg-[#F4EFFA] text-[#8B63B5] px-2 py-0.5 rounded font-black text-[10px] border border-[#E4D7F5]">
                              12 Months Validity
                            </span>
                          </div>
                        </div>

                        {/* Feature List */}
                        <div className="space-y-2 pt-3 border-t border-slate-100">
                          {plan.features.map((feat, fIdx) => (
                            <div key={fIdx} className="flex items-start gap-2 text-xs font-medium text-slate-700">
                              <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isCurrentActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Action Button */}
                      <div className="pt-6 mt-6 border-t border-slate-100">
                        {checkoutError?.id === plan.id && (
                          <p role="alert" className="mb-2 text-xs text-red-700">{checkoutError.message}</p>
                        )}
                        {isCurrentActive && isSubscriptionQueueFull ? (
                          <button
                            type="button"
                            disabled
                            title="You already have a scheduled subscription."
                            className={disabledPlanStyle}
                          >
                            <CheckCircle2 className="w-4 h-4 text-inherit! stroke-current!" />
                            <span>Current Plan</span>
                          </button>
                        ) : isCurrentActive && !paymentPending ? (
                          <button
                            type="button"
                            onClick={() => handlePurchasePlan(plan)}
                            disabled={loadingSubscription || subscriptionError || isPurchasing || purchasingPlanId !== null}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white font-black text-xs transition-colors shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{isPurchasing ? 'Processing Order...' : `Renew ${plan.name.split(' ')[0]} (₹${plan.price.toLocaleString('en-IN')}/year)`}</span>
                          </button>
                        ) : paymentPending && !isUpcoming ? (
                          <button type="button" disabled={loadingSubscription || isPurchasing}
                            onClick={() => loadSubscriptionData(true)}
                            className="w-full py-2.5 text-xs text-slate-700 underline disabled:opacity-60">
                            {isPurchasing || loadingSubscription ? 'Checking subscription...' : (
                              <>{paymentPending.scheduled ? 'Scheduled' : 'Payment received'} &middot; {'\u20b9'}{paymentPending.amount.toLocaleString('en-IN')} &middot; Refresh status</>
                            )}
                          </button>
                        ) : isUpcoming ? (
                          <button
                            type="button"
                            disabled
                            className={disabledPlanStyle}
                          >
                            Scheduled
                          </button>
                        ) : isSubscriptionQueueFull ? (
                          <button
                            type="button"
                            disabled
                            title="You already have a scheduled subscription."
                            className={disabledPlanStyle}
                          >
                            Purchase Plan Limit Reached
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePurchasePlan(plan)}
                            disabled={state === 'unavailable' || loadingSubscription || subscriptionError || isPurchasing || purchasingPlanId !== null}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white font-black text-xs transition-colors shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{isPurchasing ? 'Processing Order...' : `Choose ${plan.name.split(' ')[0]} (₹${plan.price.toLocaleString('en-IN')}/year)`}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. SUBSCRIPTION HISTORY SECTION */}
            <div className="space-y-4 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Subscription & Transaction History</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Audit log of previous host plans, activation records, and payment settlements.
                  </p>
                </div>
              </div>

              <div className="card-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Plan Name</th>
                        <th className="py-3 px-4">Amount Paid</th>
                        <th className="py-3 px-4">Purchase Date</th>
                        <th className="py-3 px-4">Activation Date</th>
                        <th className="py-3 px-4">Payment Status</th>
                        <th className="py-3 px-4">Subscription Status</th>
                        <th className="py-3 px-4 text-right">Reference ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {Array.isArray(subscriptionData?.history) && subscriptionData.history.length > 0 ? (
                        subscriptionData.history.map((item, idx) => (
                          <tr key={item.id || idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3.5 px-4 font-black text-slate-900">
                              {item.plan_name}
                            </td>
                            <td className="py-3.5 px-4 font-black text-slate-900 font-mono">
                              ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3.5 px-4 text-slate-500">
                              {formatSubscriptionDate(item.purchase_date)}
                            </td>
                            <td className="py-3.5 px-4 text-slate-800 font-bold" title="Scheduled activation timestamp in Asia/Kolkata">
                              {formatSubscriptionDateTime(item.activation_date)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {item.payment_status || 'Unknown'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${item.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : item.status === 'SCHEDULED'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}>
                                {item.status || 'Unknown'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-[11px] text-slate-400">
                              {item.transaction_id || 'Unavailable'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="py-8 text-center text-slate-400 font-bold">
                            No previous subscription history records found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* Tab Content: Host Settlement & Escrow Ledger */}
        {activeTab === 'SETTLEMENTS' && (() => {
          const rawItems = settlementData.results || [];
          const isCancelledItem = isCancelledSettlementItem;
          const filteredItems = filterSettlementItems(rawItems);

          const onHoldCount = settlementData.summary?.on_hold_count !== undefined
            ? settlementData.summary.on_hold_count
            : rawItems.filter(i => i.status === 'ON_HOLD' && !isCancelledItem(i)).length;
          const eligibleCount = settlementData.summary?.eligible_count !== undefined
            ? settlementData.summary.eligible_count
            : rawItems.filter(i => i.status === 'ELIGIBLE' && !isCancelledItem(i)).length;
          const disputedCount = settlementData.summary?.total_disputed !== undefined && parseFloat(settlementData.summary.total_disputed) > 0
            ? rawItems.filter(i => i.is_disputed || i.status === 'DISPUTED').length
            : rawItems.filter(i => i.is_disputed || i.status === 'DISPUTED').length;
          const paidCount = rawItems.filter(i => i.status === 'PAID').length;
          const cancelledCount = rawItems.filter(isCancelledItem).length;

          return (
            <div className="space-y-6 animate-in fade-in duration-200">

              {/* Host Earnings Ledger Breakdown Banner */}
              <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5 text-xs">
                  <div className="p-4 rounded-2xl bg-[#C8B6E2] space-y-1">
                    <div className="flex items-center justify-between text-slate-800">
                      <p className="font-bold uppercase tracking-wider text-[10px]">Gross Bookings</p>
                      <IndianRupee className="w-3.5 h-3.5 text-slate-800" />
                    </div>
                    <p className="text-xl font-extrabold text-slate-900">₹{parseFloat(settlementData.summary?.total_gross ?? grossRevenue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FAD6A5] space-y-1">
                    <p className="text-slate-800 font-bold uppercase tracking-wider text-[10px]">
                      Commission{(settlementData.summary?.commission_rate ?? settlementData.summary?.platform_fee_percent) != null ? ` (${Number(settlementData.summary?.commission_rate ?? settlementData.summary?.platform_fee_percent)}%)` : ''}
                    </p>
                    <p className="text-xl font-extrabold text-slate-900">- ₹{parseFloat(settlementData.summary?.total_platform_commission ?? platformFee).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#DBEAFE] space-y-1">
                    <div className="flex items-center justify-between text-slate-800">
                      <p className="font-bold uppercase tracking-wider text-[10px]">7-Day Escrow Hold</p>
                      <Clock className="w-3.5 h-3.5 text-slate-800" />
                    </div>
                    <p className="text-xl font-extrabold text-slate-900">₹{parseFloat(settlementData.summary?.total_on_hold ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#9CE8C0] space-y-1">
                    <div className="flex items-center justify-between text-slate-800">
                      <p className="font-bold uppercase tracking-wider text-[10px]">Eligible Payout</p>
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-800" />
                    </div>
                    <p className="text-xl font-extrabold text-slate-900">₹{parseFloat(settlementData.summary?.total_eligible ?? netEarnings).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FADBD8] space-y-1">
                    <div className="flex items-center justify-between text-slate-800">
                      <p className="font-bold uppercase tracking-wider text-[10px]">Disbursed</p>
                      <Wallet className="w-3.5 h-3.5 text-slate-800" />
                    </div>
                    <p className="text-xl font-extrabold text-slate-900">₹{parseFloat(settlementData.summary?.total_paid ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>

              {/* Search Bar (Left) & Filter Toggle (Right) */}
              <div className="flex flex-col gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative sm:w-72 shrink-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search booking ID, hotel, guest..."
                      value={settlementSearch}
                      onChange={(e) => setSettlementSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSettlementFilters((prev) => !prev)}
                    className={`inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${showSettlementFilters || settlementFilter !== 'ALL' || settlementFromDate || settlementToDate
                      ? 'bg-[#F4EFFA] text-[#8B63B5] border-[#8B63B5]/40'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    Filters
                    {(settlementFilter !== 'ALL' || settlementFromDate || settlementToDate) && (
                      <span className="w-2 h-2 rounded-full bg-[#8B63B5]" />
                    )}
                  </button>
                </div>

                {showSettlementFilters && (
                  <div className="flex flex-col gap-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-600 w-fit">
                      <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="date"
                        value={settlementFromDate}
                        onChange={(e) => setSettlementFromDate(e.target.value)}
                        title="Statement From Date"
                        className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                      />
                      <span className="text-slate-400">to</span>
                      <input
                        type="date"
                        value={settlementToDate}
                        onChange={(e) => setSettlementToDate(e.target.value)}
                        title="Statement To Date"
                        className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                      />
                      {(settlementFromDate || settlementToDate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSettlementFromDate('');
                            setSettlementToDate('');
                          }}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer ml-0.5"
                          title="Clear date filter"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSettlementFilter('ALL')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${settlementFilter === 'ALL'
                          ? 'bg-[#8B63B5] text-white shadow-md shadow-[#8B63B5]/25'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                      >
                        All ({rawItems.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementFilter('ON_HOLD')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${settlementFilter === 'ON_HOLD'
                          ? 'bg-[#8B63B5] text-white shadow-md shadow-[#8B63B5]/25'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                      >
                        ⏳ 7-Day Hold ({onHoldCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementFilter('ELIGIBLE')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${settlementFilter === 'ELIGIBLE'
                          ? 'bg-[#8B63B5] text-white shadow-md shadow-[#8B63B5]/25'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                      >
                        ✅ Eligible ({eligibleCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementFilter('DISPUTED')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${settlementFilter === 'DISPUTED'
                          ? 'bg-[#8B63B5] text-white shadow-md shadow-[#8B63B5]/25'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                      >
                        ⚠️ Disputed ({disputedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementFilter('PAID')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${settlementFilter === 'PAID'
                          ? 'bg-[#8B63B5] text-white shadow-md shadow-[#8B63B5]/25'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                      >
                        🎉 Disbursed ({paidCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementFilter('CANCELLED')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${settlementFilter === 'CANCELLED'
                          ? 'bg-rose-600 text-white shadow-[0_4px_12px_rgba(225,29,72,0.25)]'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                          }`}
                      >
                        ↩️ Cancelled ({cancelledCount})
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Filter Notice Banner if filtered from notification/search */}
              {settlementSearch && (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                    <span>
                      Showing filtered settlement record for Booking: <strong className="font-mono text-slate-900">#{settlementSearch}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettlementSearch('');
                    }}
                    className="text-xs font-black text-rose-600 hover:text-rose-800 underline cursor-pointer ml-3 whitespace-nowrap"
                  >
                    Show All Records
                  </button>
                </div>
              )}

              {/* Settlements Table */}
              <div className="card-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/90 text-slate-700 font-black uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-2 py-2">Booking Ref</th>
                        <th className="px-2 py-2">Hotel Property</th>
                        <th className="px-2 py-2">Guest Details</th>
                        <th className="px-2 py-2 whitespace-nowrap">Stay Period</th>
                        <th className="px-2 py-2">Gross Collected</th>
                        <th className="px-2 py-2">Platform Fee</th>
                        <th className="px-2 py-2">GST</th>
                        <th className="px-2 py-2">Net Host Payable</th>
                        <th className="px-2 py-2">7-Day Escrow Status</th>
                        <th className="px-2 py-2 text-right">Statement</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {filteredItems.length === 0 ? (
                        <tr>
                          <td colSpan="10" className="p-12 text-center text-slate-500 font-bold">
                            <Wallet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-black text-slate-700">No Settlement Records Found</p>
                            <p className="text-xs text-slate-400 max-w-sm mx-auto mt-0.5">
                              When customers book and pay for rooms at your hotels, gross revenue and 7-day escrow holding records will automatically appear here.
                            </p>
                          </td>
                        </tr>
                      ) : (
                        filteredItems.slice((settlementPage - 1) * ownerPageSize, settlementPage * ownerPageSize).map((earning) => {
                          const holdDate = earning.hold_until ? new Date(earning.hold_until) : null;
                          const now = new Date();
                          const isMatured = holdDate && now >= holdDate;
                          const daysLeft = holdDate ? Math.max(0, Math.ceil((holdDate - now) / (1000 * 60 * 60 * 24))) : 0;

                          return (
                            <tr key={earning.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-2 py-2 whitespace-nowrap align-top">
                                <div className="font-mono font-bold text-slate-900 text-sm">
                                  #{earning.booking_id || earning.booking}
                                </div>
                                {earning.created_at && (
                                  <div className="text-[10px] text-slate-400 font-sans font-medium mt-0.5">
                                    {formatDisplayDate(earning.created_at)}
                                  </div>
                                )}
                              </td>
                              <td className="px-2 py-2">
                                <div className="font-extrabold text-slate-900">{earning.hotel_name || 'Hotel Property'}</div>
                              </td>
                              <td className="px-2 py-2">
                                <div className="font-bold text-slate-900">{earning.guest_name || 'Guest'}</div>
                              </td>
                              <td className="px-2 py-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                                <div>In: {formatDisplayDate(earning.check_in)}</div>
                                <div>Out: {formatDisplayDate(earning.check_out)}</div>
                              </td>
                              <td className="px-2 py-2 font-black text-slate-900 text-sm whitespace-nowrap">
                                ₹{parseFloat(earning.gross_amount || 0).toFixed(2)}
                              </td>
                              <td className="px-2 py-2 text-amber-700 font-bold whitespace-nowrap">
                                -₹{parseFloat(earning.platform_fee || 0).toFixed(2)}
                              </td>
                              <td className="px-2 py-2 text-amber-700 font-bold whitespace-nowrap font-mono">
                                {(() => {
                                  const isCancelledRow = earning.status === 'REVERSED' || earning.booking_status === 'CANCELLED' || earning.status === 'CANCELLED' || earning.status === 'REFUNDED';
                                  if (isCancelledRow) return '₹0.00';
                                  const explicitGst = parseFloat(earning.gst_amount ?? earning.gst_deducted ?? earning.commission_gst ?? earning.tax_amount ?? earning.gst ?? 0);
                                  const grossVal = parseFloat(earning.gross_amount || 0);
                                  const feeVal = parseFloat(earning.platform_fee || 0);
                                  const netVal = parseFloat(earning.net_amount || 0);
                                  const derivedGst = grossVal > 0 && netVal > 0 ? Math.round((grossVal - feeVal - netVal) * 100) / 100 : 0;
                                  const gstVal = explicitGst > 0 ? explicitGst : (derivedGst > 0.01 ? derivedGst : 0);
                                  return gstVal > 0 ? `-₹${gstVal.toFixed(2)}` : '₹0.00';
                                })()}
                              </td>
                              <td className="px-2 py-2 text-sm font-mono whitespace-nowrap">
                                {earning.status === 'REVERSED' || earning.booking_status === 'CANCELLED' || earning.status === 'CANCELLED' || earning.status === 'REFUNDED' ? (
                                  <div>
                                    <span className="font-black text-rose-600 text-sm block">
                                      ₹0.00
                                    </span>
                                    {parseFloat(earning.refund_amount || 0) > 0 && (
                                      <span className="text-[10px] font-sans font-semibold text-rose-500 block mt-0.5">
                                        Refunded: ₹{parseFloat(earning.refund_amount).toFixed(2)}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="font-black text-emerald-700 text-sm">
                                    ₹{parseFloat(earning.net_amount || 0).toFixed(2)}
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-2">
                                {earning.status === 'PAID' ? (
                                  <div>
                                    <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Settled / Paid
                                    </span>
                                    {earning.payout_details?.bank_reference && (
                                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                        UTR: {earning.payout_details.bank_reference}
                                      </div>
                                    )}
                                  </div>
                                ) : earning.is_disputed || earning.status === 'DISPUTED' ? (
                                  <div>
                                    <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200 inline-flex items-center gap-1">
                                      <ShieldAlert className="w-3 h-3 text-rose-600" /> Disputed / On Hold
                                    </span>
                                    <div className="text-[10px] text-rose-700 font-medium mt-0.5 max-w-xs truncate">
                                      {earning.dispute_reason || 'Pending dispute review'}
                                    </div>
                                  </div>
                                ) : earning.status === 'ELIGIBLE' ? (
                                  <div>
                                    <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1">
                                      <Check className="w-3 h-3 text-emerald-600" /> 7-Day Hold Matured
                                    </span>
                                    <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                                      Eligible for admin disbursement
                                    </div>
                                  </div>
                                ) : earning.status === 'REVERSED' || earning.booking_status === 'CANCELLED' || earning.status === 'CANCELLED' ? (
                                  <div>
                                    <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                                      ↩️ Cancelled / Refunded
                                    </span>
                                    <div className="text-[10px] text-rose-600 font-medium mt-0.5">
                                      No host payout (Refunded to guest)
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-800 border border-indigo-200 inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-indigo-600" /> {earning.holding_period_days || 7}-Day Escrow Hold
                                    </span>
                                    <div className="text-[10px] text-indigo-900 font-semibold mt-0.5">
                                      {holdDate ? (
                                        <span>Release on {holdDate.toLocaleDateString('en-IN')}</span>
                                      ) : (
                                        <span>Matures post check-out</span>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="p-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedStatement(earning)}
                                  className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-[#F4EFFA] text-slate-700 hover:text-[#764EA0] border border-slate-200 text-xs font-black transition-colors inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" /> Statement
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View (Stacked Vertically without Horizontal Scrolling) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-2.5 sm:gap-3 p-2.5 sm:p-4">
                  {filteredItems.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 font-bold">
                      <Wallet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-black text-slate-700">No Settlement Records Found</p>
                    </div>
                  ) : (
                    filteredItems.slice((settlementPage - 1) * ownerPageSize, settlementPage * ownerPageSize).map((earning) => {
                      const holdDate = earning.hold_until ? new Date(earning.hold_until) : null;
                      const now = new Date();
                      const isMatured = holdDate && now >= holdDate;
                      return (
                        <div key={earning.id} className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
                          {/* Header: Ref & Date */}
                          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                            <div>
                              <span className="font-mono font-bold text-slate-900 text-sm">
                                #{earning.booking_id || earning.booking}
                              </span>
                              <span className="block text-[11px] text-slate-400 font-medium">
                                {earning.created_at ? formatDisplayDate(earning.created_at) : ''}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Net Host Payable</span>
                              {earning.status === 'REVERSED' || earning.booking_status === 'CANCELLED' || earning.status === 'CANCELLED' || earning.status === 'REFUNDED' ? (
                                <span className="font-black text-rose-600 text-sm">₹0.00</span>
                              ) : (
                                <span className="font-black text-emerald-700 text-sm">
                                  ₹{parseFloat(earning.net_amount).toFixed(2)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Property & Guest */}
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-500 font-medium">Hotel Property:</span>
                              <span className="font-bold text-slate-900 text-right">{earning.hotel_name || 'Hotel Property'}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500 font-medium">Guest:</span>
                              <span className="font-bold text-slate-900">{earning.guest_name || 'Guest'}</span>
                            </div>
                            <div className="flex justify-between font-mono text-[11px]">
                              <span className="text-slate-500 font-sans">Stay Period:</span>
                              <span className="text-slate-800">{formatDisplayDate(earning.check_in)} → {formatDisplayDate(earning.check_out)}</span>
                            </div>
                            <div className="flex justify-between text-xs pt-1 border-t border-slate-50">
                              <span className="text-slate-500">Gross: ₹{parseFloat(earning.gross_amount).toFixed(2)}</span>
                              <span className="text-amber-700 font-semibold">Fee: -₹{parseFloat(earning.platform_fee).toFixed(2)}</span>
                            </div>
                          </div>

                          {/* Status & Statement Button */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <div>
                              {earning.status === 'PAID' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Settled / Paid
                                </span>
                              ) : earning.is_disputed || earning.status === 'DISPUTED' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200 inline-flex items-center gap-1">
                                  <ShieldAlert className="w-3 h-3 text-rose-600" /> Disputed
                                </span>
                              ) : earning.status === 'ELIGIBLE' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" /> Hold Matured
                                </span>
                              ) : earning.status === 'REVERSED' || earning.booking_status === 'CANCELLED' || earning.status === 'CANCELLED' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                                  Cancelled / Refunded
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-800 border border-indigo-200 inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-indigo-600" /> {earning.holding_period_days || 7}D Hold
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedStatement(earning)}
                              className="py-1 px-3 rounded-lg bg-slate-100 hover:bg-[#F4EFFA] text-slate-700 hover:text-[#764EA0] border border-slate-200 text-xs font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" /> Statement
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <Pagination
                  currentPage={settlementPage}
                  totalItems={filteredItems.length}
                  itemsPerPage={ownerPageSize}
                  onPageChange={setSettlementPage}
                  onPageSizeChange={(sz) => { setOwnerPageSize(sz); setSettlementPage(1); }}
                  color="rose"
                />
              </div>

            </div>
          );
        })()}

        {/* Tab Content 1.5: Revenue & Business Analytics */}
        {activeTab === 'ANALYTICS' && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* Top 4 Performance Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">

              {/* Gross Revenue */}
              <div className="bg-white p-4 rounded-2xl border border-rose-200/70 shadow-xs hover:shadow-md transition-all space-y-1.5 relative overflow-hidden group">
                <svg className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-14 opacity-70" viewBox="0 0 300 60" preserveAspectRatio="none">
                  <path d="M0,38 C70,12 150,58 225,26 C260,12 285,18 300,22 L300,60 L0,60 Z" fill="#FFE4E6" />
                  <path d="M0,48 C80,28 165,62 240,38 C270,28 290,32 300,34 L300,60 L0,60 Z" fill="#FECDD3" fillOpacity="0.6" />
                </svg>
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-[11px] font-black text-rose-500/80 uppercase tracking-wider">Gross Booking Sales</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-100/80 text-rose-600 flex items-center justify-center font-black">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    ₹{grossRevenue.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-2 text-xs font-bold text-slate-900">
                    {grossRevenue > 0 ? (
                      <>
                        <ArrowUpRight className="w-4 h-4 stroke-[3] text-slate-900" />
                        <span className="text-slate-900">Active revenue stream</span>
                      </>
                    ) : (
                      <span>No completed sales yet</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Net Host Earnings */}
              <div className="bg-white p-4 rounded-2xl border border-emerald-200/70 shadow-xs hover:shadow-md transition-all space-y-1.5 relative overflow-hidden group">
                <svg className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-14 opacity-70" viewBox="0 0 300 60" preserveAspectRatio="none">
                  <path d="M0,38 C70,12 150,58 225,26 C260,12 285,18 300,22 L300,60 L0,60 Z" fill="#D1FAE5" />
                  <path d="M0,48 C80,28 165,62 240,38 C270,28 290,32 300,34 L300,60 L0,60 Z" fill="#A7F3D0" fillOpacity="0.6" />
                </svg>
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-[11px] font-black text-emerald-600/80 uppercase tracking-wider">Net Host Payout</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-100/80 text-emerald-600 flex items-center justify-center font-black">
                    <Wallet className="w-4 h-4" />
                  </div>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    ₹{netEarnings.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-2 text-xs font-bold text-slate-900">
                    <span>After platform fee</span>
                  </div>
                </div>
              </div>

              {/* Average Daily Rate */}
              <div className="bg-white p-4 rounded-2xl border border-blue-200/70 shadow-xs hover:shadow-md transition-all space-y-1.5 relative overflow-hidden group">
                <svg className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-14 opacity-70" viewBox="0 0 300 60" preserveAspectRatio="none">
                  <path d="M0,38 C70,12 150,58 225,26 C260,12 285,18 300,22 L300,60 L0,60 Z" fill="#DBEAFE" />
                  <path d="M0,48 C80,28 165,62 240,38 C270,28 290,32 300,34 L300,60 L0,60 Z" fill="#BFDBFE" fillOpacity="0.6" />
                </svg>
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-[11px] font-black text-blue-600/80 uppercase tracking-wider">Avg Daily Rate (ADR)</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-100/80 text-blue-600 flex items-center justify-center font-black">
                    <BedDouble className="w-4 h-4" />
                  </div>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    ₹{confirmedBookings.length > 0 && grossRevenue > 0
                      ? Math.round(grossRevenue / confirmedBookings.length).toLocaleString('en-IN')
                      : 0}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-2 text-xs font-bold text-slate-900">
                    <span>{confirmedBookings.length > 0 ? 'Average per reserved stay' : 'No bookings to calculate ADR'}</span>
                  </div>
                </div>
              </div>

              {/* Occupancy Rate */}
              <div className="bg-white p-4 rounded-2xl border border-amber-200/70 shadow-xs hover:shadow-md transition-all space-y-1.5 relative overflow-hidden group">
                <svg className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-14 opacity-70" viewBox="0 0 300 60" preserveAspectRatio="none">
                  <path d="M0,38 C70,12 150,58 225,26 C260,12 285,18 300,22 L300,60 L0,60 Z" fill="#FEF3C7" />
                  <path d="M0,48 C80,28 165,62 240,38 C270,28 290,32 300,34 L300,60 L0,60 Z" fill="#FDE68A" fillOpacity="0.6" />
                </svg>
                <div className="flex items-center justify-between relative z-10">
                  <span className="text-[11px] font-black text-amber-600/80 uppercase tracking-wider">Portfolio Occupancy</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-100/80 text-amber-600 flex items-center justify-center font-black">
                    <Percent className="w-4 h-4" />
                  </div>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    {totalRooms > 0 && confirmedBookings.length > 0
                      ? Math.min(100, Math.round(((confirmedBookings.length * 3) / Math.max(1, totalRooms * 8)) * 100))
                      : 0}%
                  </h3>
                  <div className={`flex items-center gap-1.5 mt-2 text-xs font-bold ${confirmedBookings.length > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    <span>{confirmedBookings.length > 0 ? 'High demand index' : '0% current occupancy'}</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Interactive SVG Monthly Revenue & Bookings Chart */}
            {/* Revenue Performance Bar Chart */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-5 max-w-3xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-slate-900">Revenue Performance</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {analyticsTimeframe === '30D'
                      ? 'Daily revenue metrics (Last 30 Days)'
                      : analyticsTimeframe === '1Y'
                        ? 'Monthly revenue metrics (Year 2026)'
                        : 'Monthly revenue metrics (Last 6 Months)'}
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
                  {[{ id: '30D', label: '30D' }, { id: '6M', label: '6M' }, { id: '1Y', label: '1Y' }].map((tf) => (
                    <button
                      key={tf.id}
                      type="button"
                      onClick={() => setAnalyticsTimeframe(tf.id)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${analyticsTimeframe === tf.id
                        ? 'bg-white text-violet-700 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 items-stretch h-60 pt-2">
                {/* Y-Axis */}
                <div className="flex flex-col justify-between text-[10px] font-semibold text-slate-400 pb-6 shrink-0 select-none">
                  <span>100%</span>
                  <span>80%</span>
                  <span>60%</span>
                  <span>40%</span>
                  <span>20%</span>
                  <span>0%</span>
                </div>

                {/* Bars + Grid */}
                <div className="relative flex-1 flex flex-col">
                  <div className="absolute inset-0 bottom-6 flex flex-col justify-between pointer-events-none">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="w-full border-t border-slate-100" />
                    ))}
                  </div>
                  <div
                    className="relative z-10 flex-1 grid items-end pb-0.5"
                    style={{
                      gridTemplateColumns: `repeat(${chartAnalyticsData.length}, minmax(0, 1fr))`,
                      gap: analyticsTimeframe === '30D' ? '4px' : '16px',
                    }}
                  >
                    {chartAnalyticsData.map((item, idx) => {
                      const pct = Math.max(0, Math.min(100, item.heightPercent || 0));
                      return (
                        <div
                          key={item.fullLabel || idx}
                          className="flex flex-col items-center h-full justify-end group relative cursor-pointer"
                          onMouseEnter={() => setHoveredBarIndex(idx)}
                          onMouseLeave={() => setHoveredBarIndex(null)}
                        >
                          {hoveredBarIndex === idx && (
                            <div className="absolute bottom-full mb-2 bg-slate-900 text-white px-3 py-2 rounded-xl shadow-lg text-center min-w-[120px] z-30 pointer-events-none whitespace-nowrap">
                              <p className="text-[11px] font-bold" style={{ color: '#e2e8f0' }}>{item.fullLabel}</p>
                              <p className="text-sm font-black mt-0.5" style={{ color: '#ffffff' }}>₹{item.revenue.toLocaleString('en-IN')}</p>
                              <p className="text-[11px] font-semibold mt-0.5" style={{ color: '#ddd6fe' }}>{item.confirmedCount || item.bookingsCount} stay(s)</p>
                            </div>
                          )}
                          <div
                            style={{ height: `${pct > 0 ? Math.max(6, pct) : 0}%` }}
                            className={`w-full rounded-t-lg transition-all duration-300 ${analyticsTimeframe === '30D'
                              ? 'max-w-[18px]'
                              : analyticsTimeframe === '1Y'
                                ? 'max-w-[34px]'
                                : 'max-w-[44px]'
                              } ${hoveredBarIndex === idx
                                ? 'bg-gradient-to-t from-violet-200/35 via-violet-400 to-violet-600'
                                : 'bg-gradient-to-t from-violet-100/15 via-violet-300/75 to-violet-500'
                              }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div
                    className="grid h-6 items-center pt-1.5"
                    style={{
                      gridTemplateColumns: `repeat(${chartAnalyticsData.length}, minmax(0, 1fr))`,
                      gap: analyticsTimeframe === '30D' ? '4px' : '16px',
                    }}
                  >
                    {chartAnalyticsData.map((item, idx) => {
                      const shouldShow = analyticsTimeframe === '30D'
                        ? (idx % 5 === 0 || idx === chartAnalyticsData.length - 1)
                        : item.showLabel;
                      return (
                        <div key={`lbl-${idx}`} className="flex items-center justify-center text-[10px] font-semibold text-slate-500 whitespace-nowrap overflow-visible">
                          {shouldShow ? item.label : ''}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* 2-Column Section: Status Breakdown & Hotel Performance Leaderboard */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

              {/* Left: Status Breakdown (lg:col-span-5) */}
              <div className="lg:col-span-5 bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/90 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-rose-600" /> Reservation Health
                  </h3>
                  <span className="text-xs font-bold text-slate-500">{statusCounts.total} Total Bookings</span>
                </div>

                {/* Progress bar split */}
                <div className="space-y-2">
                  <div className="w-full h-4 rounded-full bg-slate-100 overflow-hidden flex p-0.5 border border-slate-200">
                    <div style={{ width: `${statusCounts.successPct}%` }} className="h-full bg-emerald-500 rounded-l-full" title={`Confirmed: ${statusCounts.successPct}%`}></div>
                    <div style={{ width: `${statusCounts.pendingPct}%` }} className="h-full bg-amber-400" title={`Pending: ${statusCounts.pendingPct}%`}></div>
                    <div style={{ width: `${statusCounts.cancelledPct}%` }} className="h-full bg-rose-500 rounded-r-full" title={`Cancelled: ${statusCounts.cancelledPct}%`}></div>
                  </div>
                </div>

                {/* Status Tiles */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                      <span>Confirmed & Active Stays</span>
                    </div>
                    <span className="text-sm font-black text-emerald-800">{statusCounts.confirmed + statusCounts.checkedIn + statusCounts.completed} ({statusCounts.successPct}%)</span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                      <span>Pending Payment / In Checkout</span>
                    </div>
                    <span className="text-sm font-black text-amber-800">{statusCounts.pending} ({statusCounts.pendingPct}%)</span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-2xl bg-rose-50/70 border border-rose-200/70">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                      <span>Cancelled / Refunded</span>
                    </div>
                    <span className="text-sm font-black text-rose-800">{statusCounts.cancelled} ({statusCounts.cancelledPct}%)</span>
                  </div>
                </div>
              </div>

              {/* Right: Hotel Performance Leaderboard (lg:col-span-7) */}
              <div className="lg:col-span-7 bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-500" /> Property Yield & Rankings
                  </h3>
                  <span className="text-xs font-bold text-slate-500">{hotelPerformanceList.length} Properties</span>
                </div>

                <div className="space-y-3">
                  {hotelPerformanceList.map((h, i) => (
                    <div
                      key={h.id}
                      onClick={() => handleViewHotelBookings(h)}
                      className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/40 hover:bg-white hover:border-[#D6C3EE] hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-slate-200 group-hover:bg-[#F4EFFA] group-hover:text-[#8B63B5] text-slate-800 font-black text-xs flex items-center justify-center shrink-0 transition-colors">
                          #{i + 1}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-slate-900 truncate group-hover:text-[#8B63B5] transition-colors">{h.name}</h4>
                          <p className="text-[11px] text-slate-500 font-semibold">{h.city} • {h.star_rating}★</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:gap-5 shrink-0 justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                        <div className="text-left sm:text-right">
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Bookings</span>
                          <span className="text-xs font-black text-slate-800">{h.totalBookings} stays</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Sales</span>
                          <span className="text-xs font-black text-rose-600">₹{h.revenue.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="text-right min-w-[65px]">
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Occupancy</span>
                          <span className="text-xs font-black text-emerald-600">{h.occupancyRate}%</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleViewHotelBookings(h);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white text-[11px] font-black transition-all flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                          title={`View guest bookings for ${h.name}`}
                        >
                          <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>View More</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* Tab Content 2: Booked Rooms & Guest Reservations Table */}
        {activeTab === 'BOOKED_ROOMS' && (
          <div className="space-y-4">

            {/* Single-line Status, Hotel & Date Filters */}
            <div className="bg-white p-2.5 sm:px-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold border border-slate-200 shrink-0 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setReservationTabFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap cursor-pointer ${reservationTabFilter === 'ALL' ? 'bg-white shadow-xs font-black text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  All ({bookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReservationTabFilter('CONFIRMED')}
                  className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap cursor-pointer ${reservationTabFilter === 'CONFIRMED' ? 'bg-white shadow-xs font-black text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  Confirmed ({bookings.filter(b => ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes((b.booking_status || b.status || '').toUpperCase()) && !isCancellationBooking(b)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setReservationTabFilter('PENDING')}
                  className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap cursor-pointer ${reservationTabFilter === 'PENDING' ? 'bg-white shadow-xs font-black text-amber-800' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  Pending ({bookings.filter(b => (b.booking_status || '').toUpperCase() === 'PENDING_PAYMENT' && !isCancellationBooking(b)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setReservationTabFilter('CANCELLATIONS')}
                  className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer ${reservationTabFilter === 'CANCELLATIONS' ? 'bg-rose-600 text-white shadow-xs font-black' : 'text-rose-700 hover:bg-rose-50'}`}
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>Cancellations ({bookings.filter(b => isCancellationBooking(b)).length})</span>
                </button>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold text-slate-500">Hotel:</span>
                  <select
                    value={selectedHotelFilter}
                    onChange={(e) => {
                      setSelectedHotelFilter(e.target.value);
                      setBookingPage(1);
                    }}
                    className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-extrabold text-slate-800 outline-none focus:border-teal-600 focus:bg-white cursor-pointer"
                  >
                    <option value="ALL">All Properties</option>
                    {hotels.map((h) => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-600 shrink-0 whitespace-nowrap">
                  <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="date"
                    value={reservationFromDate}
                    onChange={(e) => setReservationFromDate(e.target.value)}
                    title="Filter check-in / booking from date"
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={reservationToDate}
                    onChange={(e) => setReservationToDate(e.target.value)}
                    title="Filter check-in / booking to date"
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                  />
                  {(reservationFromDate || reservationToDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setReservationFromDate('');
                        setReservationToDate('');
                      }}
                      className="text-rose-500 hover:text-rose-700 cursor-pointer ml-0.5"
                      title="Clear date filter"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Filter Notice Banner if filtered from notification/search */}
            {hotelBookingSearch && (
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                  <span>
                    Showing filtered reservation for Booking: <strong className="font-mono text-slate-900">#{hotelBookingSearch}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHotelBookingSearch('');
                  }}
                  className="text-xs font-black text-rose-600 hover:text-rose-800 underline cursor-pointer ml-3 whitespace-nowrap"
                >
                  Show All Reservations
                </button>
              </div>
            )}

            {loading ? (
              <div className="text-center py-16 card-white">
                <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-xs font-bold text-slate-500">Loading guest room reservations...</p>
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="card-white p-12 text-center space-y-4">
                <CalendarCheck className="w-12 h-12 text-[#8B63B5] mx-auto opacity-50" />
                <h3 className="text-lg font-black text-slate-900">No Room Bookings Found</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  There are no room reservations placed for the selected hotel filter.
                </p>
              </div>
            ) : (
              <div className="card-white overflow-hidden border border-slate-200 shadow-md">
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase tracking-wider border-b border-slate-200 text-[11px]">
                      <tr>
                        <th className="px-3 py-3.5">Booking Code</th>
                        <th className="px-3 py-3.5">Hotel Property</th>
                        <th className="px-3 py-3.5">Room Category &amp; Unit(s)</th>
                        <th className="px-3 py-3.5">Guest Info</th>
                        <th className="px-3 py-3.5 whitespace-nowrap">Stay Dates</th>
                        <th className="px-3 py-3.5 whitespace-nowrap">Total Amount</th>
                        <th className="px-3 py-3.5">Booking Status</th>
                        <th className="px-3 py-3.5">Payment Status</th>
                        <th className="px-3 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold">
                      {visibleReservations.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50 transition-colors">

                          {/* Booking Code */}
                          <td className="px-3 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                            #{b.id}
                            <div className="text-[10px] text-slate-400 font-normal font-sans">{formatDisplayDate(b.created_at)}</div>
                          </td>

                          {/* Hotel Property */}
                          <td className="px-3 py-3.5 font-extrabold text-slate-900 max-w-[140px]">
                            <div className="truncate" title={b.hotel_details?.name || `Hotel #${b.hotel}`}>
                              {b.hotel_details?.name || `Hotel #${b.hotel}`}
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium truncate">{b.hotel_details?.city}</div>
                          </td>

                          {/* Room Category & Reserved Room Numbers */}
                          <td className="px-3 py-3.5 max-w-[165px]">
                            <div className="font-extrabold text-[#764EA0] truncate" title={b.room_details?.title || `Room #${b.room}`}>
                              {b.room_details?.title || `Room #${b.room}`}
                            </div>
                            <div className="mt-1 inline-flex items-center gap-1 bg-rose-50 border border-rose-200 text-rose-700 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold max-w-full">
                              <DoorClosed className="w-3 h-3 text-rose-600 shrink-0" />
                              <span className="truncate">Units: {b.room_number || 'Room 101'}</span>
                            </div>
                          </td>

                          {/* Guest Info */}
                          <td className="px-3 py-3.5 max-w-[145px]">
                            <div className="font-extrabold text-slate-900 truncate">{b.guest_name || b.customer_name || 'Guest'}</div>
                          </td>

                          {/* Stay Dates */}
                          <td className="px-3 py-3.5 text-slate-700 whitespace-nowrap">
                            <div className="font-bold text-slate-900 text-[11px] flex items-center gap-1">
                              <span>{formatDisplayDate(b.check_in)}</span>
                              <span className="text-slate-400 font-normal">→</span>
                              <span>{formatDisplayDate(b.check_out)}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium mt-0.5">{b.number_of_nights} Night(s) • {b.number_of_rooms} Room(s)</div>
                          </td>

                          {/* Total Amount */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <div className="text-[#8B63B5] font-black text-xs">₹{parseFloat(b.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                          </td>

                          {/* Booking Status */}
                          <td className="px-3 py-3.5">
                            {(() => {
                              const isCancel = isCancellationBooking(b);
                              const isRefunded = (b.payment_status || '').toUpperCase() === 'REFUNDED' ||
                                (b.refund_status || '').toUpperCase() === 'REFUNDED' ||
                                (b.booking_status || '').toUpperCase() === 'REFUNDED' ||
                                (b.status || '').toUpperCase() === 'REFUNDED';

                              if (isRefunded) {
                                return (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1 whitespace-nowrap">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" /> Cancelled (Refunded)
                                  </span>
                                );
                              }
                              if (isCancel) {
                                return (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-300 inline-flex items-center gap-1 whitespace-nowrap">
                                    <RotateCcw className="w-3 h-3 text-rose-600 shrink-0" /> Cancelled (Released)
                                  </span>
                                );
                              }
                              return (
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap ${b.booking_status === 'CONFIRMED' ? 'bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]' :
                                  b.booking_status === 'CHECKED_IN' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                                    b.booking_status === 'CHECKED_OUT' ? 'bg-slate-100 text-slate-700 border border-slate-200' :
                                      b.booking_status === 'CANCELLED' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                                        'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}>
                                  {b.booking_status}
                                </span>
                              );
                            })()}
                          </td>

                          {/* Payment Status */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.payment_status === 'CONFIRMED' || b.payment_status === 'PAID' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                              b.payment_status === 'REFUNDED' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-black' :
                                b.payment_status === 'REFUND_PENDING' ? 'bg-amber-100 text-amber-900 border border-amber-300 font-black' :
                                  b.payment_status === 'REFUND_PROCESSING' ? 'bg-purple-50 text-purple-800 border border-purple-200' :
                                    'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}>
                              {b.payment_status}
                            </span>
                          </td>

                          {/* Actions Column */}
                          <td className="px-3 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <button
                                type="button"
                                onClick={() => setSelectedBookingForDetails(b)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#F4EFFA] hover:bg-[#8B63B5] text-[#8B63B5] hover:text-white border border-[#E4D7F5] text-xs font-black transition-all inline-flex items-center gap-1 cursor-pointer"
                                title="View Full Booking & Guest Details"
                              >
                                <Eye className="w-3.5 h-3.5" /> View More
                              </button>
                            </div>
                          </td>

                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View (Stacked Vertically without Horizontal Scrolling) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-2.5 sm:gap-3 p-2.5 sm:p-4">
                  {visibleReservations.map((b) => {
                    const isCancel = isCancellationBooking(b);
                    const isRefunded = (b.payment_status || '').toUpperCase() === 'REFUNDED' ||
                      (b.refund_status || '').toUpperCase() === 'REFUNDED' ||
                      (b.booking_status || '').toUpperCase() === 'REFUNDED' ||
                      (b.status || '').toUpperCase() === 'REFUNDED';
                    return (
                      <div key={b.id} className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
                        {/* Header: Code & Total Amount */}
                        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div>
                            <span className="font-mono font-bold text-slate-900 text-sm">#{b.id}</span>
                            <span className="block text-[11px] text-slate-400">{formatDisplayDate(b.created_at)}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Amount</span>
                            <span className="text-[#8B63B5] font-black text-base">
                              ₹{parseFloat(b.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>

                        {/* Hotel & Room Details */}
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">Hotel:</span>
                            <span className="font-extrabold text-slate-900 text-right">{b.hotel_details?.name || `Hotel #${b.hotel}`}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 font-medium">Room & Unit:</span>
                            <span className="font-bold text-[#764EA0] text-right">
                              {b.room_details?.title || `Room #${b.room}`} ({b.room_number || 'Room 101'})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">Guest:</span>
                            <span className="font-bold text-slate-900 text-right">
                              {b.guest_name || b.customer_name || 'Guest'}
                            </span>
                          </div>
                          <div className="flex justify-between font-mono text-[11px]">
                            <span className="text-slate-500 font-sans">Stay:</span>
                            <span className="text-slate-800">{formatDisplayDate(b.check_in)} → {formatDisplayDate(b.check_out)} ({b.number_of_nights}N)</span>
                          </div>
                        </div>

                        {/* Status Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                          {isRefunded ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Cancelled (Refunded)
                            </span>
                          ) : isCancel ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-50 text-rose-800 border border-rose-300 inline-flex items-center gap-1">
                              <RotateCcw className="w-3 h-3 text-rose-600" /> Cancelled
                            </span>
                          ) : (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${b.booking_status === 'CONFIRMED' ? 'bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]' :
                              b.booking_status === 'CHECKED_IN' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                                b.booking_status === 'CHECKED_OUT' ? 'bg-slate-100 text-slate-700 border border-slate-200' :
                                  'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}>
                              {b.booking_status}
                            </span>
                          )}

                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.payment_status === 'CONFIRMED' || b.payment_status === 'PAID' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                            b.payment_status === 'REFUNDED' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-black' :
                              'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}>
                            Pay: {b.payment_status}
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => setSelectedBookingForDetails(b)}
                            className="px-3 py-1.5 rounded-lg bg-[#F4EFFA] hover:bg-[#8B63B5] text-[#8B63B5] hover:text-white border border-[#E4D7F5] text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Details
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Pagination
                  currentPage={bookingPage}
                  totalItems={reservationsTotalForPagination}
                  itemsPerPage={ownerPageSize}
                  onPageChange={setBookingPage}
                  onPageSizeChange={(sz) => { setOwnerPageSize(sz); setBookingPage(1); }}
                  color="teal"
                />
              </div>
            )}
          </div>
        )}

        {/* Tab Content 3: Room Occupancy Matrix */}
        {activeTab === 'ROOM_OCCUPANCY' && (
          <div className="space-y-6">
            <div className="space-y-6">
              {hotels.map((hotel) => {
                const hotelBookings = bookings.filter(
                  (b) =>
                    Number(b.hotel) === Number(hotel.id) ||
                    Number(b.hotel_details?.id) === Number(hotel.id) ||
                    Number(b.room_details?.hotel) === Number(hotel.id)
                );

                return (
                  <div key={hotel.id} className="card-white p-6 border border-slate-200 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-900">{hotel.name}</h3>
                        <p className="text-xs font-semibold text-slate-500">{hotel.city}, {hotel.state}</p>
                      </div>
                      <Link
                        to={`/owner/hotels/${hotel.id}/rooms`}
                        className="bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold rounded-full shadow-sm shadow-[#8B63B5]/25 py-1.5 px-3 text-xs font-bold"
                      >
                        Manage Rooms
                      </Link>
                    </div>

                    <div className="space-y-4">
                      {hotel.rooms && hotel.rooms.length > 0 ? (
                        hotel.rooms.map((room) => {
                          const activeStatuses = ['CONFIRMED', 'CHECKED_IN', 'PENDING_PAYMENT', 'PAID'];
                          const excludedStatuses = ['CANCELLED', 'REJECTED', 'EXPIRED', 'CHECKED_OUT', 'COMPLETED', 'NO_SHOW', 'REFUNDED'];
                          const targetDate = occupancyDate || new Date().toISOString().slice(0, 10);
                          const nowMs = Date.now();

                          const roomBookings = hotelBookings.filter((b) => {
                            const matchesRoom =
                              Number(b.room) === Number(room.id) ||
                              Number(b.room_details?.id) === Number(room.id);
                            if (!matchesRoom) return false;

                            const bStatus = (b.booking_status || b.status || '').toUpperCase();
                            if (!activeStatuses.includes(bStatus) || excludedStatuses.includes(bStatus)) return false;

                            // Skip expired unpaid 5-minute holds
                            if (bStatus === 'PENDING_PAYMENT' && b.hold_expires_at) {
                              const expMs = new Date(b.hold_expires_at).getTime();
                              if (!isNaN(expMs) && expMs <= nowMs) return false;
                            }

                            // Check date overlap: check_in <= targetDate < check_out (or == if same day)
                            const cIn = String(b.check_in || '').slice(0, 10);
                            const cOut = String(b.check_out || '').slice(0, 10);
                            if (cIn && cOut) {
                              if (cIn === cOut) return targetDate === cIn;
                              return cIn <= targetDate && targetDate < cOut;
                            }
                            if (cIn) return targetDate === cIn;
                            return true;
                          });

                          // Parse room numbers list from API fields
                          const parsedRoomNumbers = Array.isArray(room.all_room_numbers) && room.all_room_numbers.length > 0
                            ? room.all_room_numbers
                            : Array.isArray(room.room_numbers) && room.room_numbers.length > 0
                              ? room.room_numbers
                              : typeof room.room_numbers === 'string' && room.room_numbers.trim()
                                ? room.room_numbers.split(',').map((s) => s.trim()).filter(Boolean)
                                : Array.from({ length: Number(room.total_rooms) || 0 }, (_, i) => String(101 + i));
                          const roomNums = parsedRoomNumbers;

                          const extractUnitTokens = (b) => {
                            const tokens = new Set();
                            const addRaw = (val) => {
                              if (val == null) return;
                              if (Array.isArray(val)) {
                                val.forEach(addRaw);
                                return;
                              }
                              if (typeof val === 'object') {
                                if (val.room_number != null) addRaw(val.room_number);
                                if (val.unit_number != null) addRaw(val.unit_number);
                                if (val.id != null) tokens.add(`id:${val.id}`);
                                return;
                              }
                              String(val)
                                .split(/[,\s/]+/)
                                .map((s) => s.trim().toLowerCase())
                                .filter(Boolean)
                                .forEach((tok) => {
                                  tokens.add(tok);
                                  const stripped = tok.replace(/^room[-_]?/, '');
                                  if (stripped) tokens.add(stripped);
                                });
                            };
                            addRaw(b.room_number);
                            addRaw(b.assigned_room_number);
                            addRaw(b.room_unit_number);
                            addRaw(b.unit_number);
                            addRaw(b.room_unit);
                            if (b.room_unit_id != null) tokens.add(`id:${b.room_unit_id}`);
                            addRaw(b.room_units);
                            return tokens;
                          };

                          const unitIdByNumber = new Map();
                          if (Array.isArray(room.room_units)) {
                            room.room_units.forEach((u) => {
                              if (u && u.room_number != null && u.id != null) {
                                unitIdByNumber.set(String(u.room_number).trim().toLowerCase(), `id:${u.id}`);
                              }
                            });
                          }

                          const doesBookingMatchUnit = (b, numStr) => {
                            const tokens = extractUnitTokens(b);
                            const normNum = String(numStr).trim().toLowerCase();
                            const strippedNum = normNum.replace(/^room\s*/i, '');
                            if (tokens.has(normNum) || (strippedNum && tokens.has(strippedNum))) return true;
                            const mappedUnitId = unitIdByNumber.get(normNum) || unitIdByNumber.get(strippedNum);
                            return mappedUnitId ? tokens.has(mappedUnitId) : false;
                          };

                          const unitMatchMap = new Map();
                          roomNums.forEach((numStr) => {
                            const match = roomBookings
                              .filter((b) => doesBookingMatchUnit(b, numStr))
                              .sort((a, b) => new Date(a.check_in) - new Date(b.check_in))[0];
                            if (match) unitMatchMap.set(numStr, match);
                          });

                          const unassignedBookingsCount = roomBookings.filter(
                            (b) => !roomNums.some((numStr) => doesBookingMatchUnit(b, numStr))
                          ).length;
                          const occupiedUnitsCount = unitMatchMap.size;
                          const totalRoomsCount = Number(room.total_rooms) || roomNums.length;
                          const availableRoomsCount = Math.max(0, totalRoomsCount - occupiedUnitsCount - unassignedBookingsCount);

                          return (
                            <div key={room.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <h4 className="text-sm font-extrabold text-slate-900">{room.title}</h4>
                                  <p className="text-xs text-slate-500 font-semibold">
                                    {room.room_type} • ₹{room.price_per_night}/night • Total: {totalRoomsCount}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Available: {availableRoomsCount}
                                  </span>
                                  {unassignedBookingsCount > 0 && (
                                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                                      {unassignedBookingsCount} Unassigned
                                    </span>
                                  )}
                                  <span className="text-slate-600">
                                    {roomBookings.length} Active Reservation(s)
                                  </span>
                                </div>
                              </div>

                              {/* Unit Badges Grid */}
                              <div className="grid grid-cols-4 md:grid-cols-6 gap-1.5 sm:gap-3 pt-1">
                                {roomNums.map((numStr) => {
                                  const matchingBooking = unitMatchMap.get(numStr);

                                  return (
                                    <div
                                      key={numStr}
                                      className={`p-1.5 sm:p-3 rounded-lg sm:rounded-xl border flex flex-col justify-between transition-all overflow-hidden ${matchingBooking
                                        ? 'bg-rose-50 border-rose-300 text-rose-900 shadow-sm'
                                        : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                        }`}
                                    >
                                      <div className="flex items-center justify-between">
                                        <span className="font-mono font-black text-[11px] sm:text-xs">{numStr}</span>
                                        {matchingBooking ? (
                                          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0"></span>
                                        ) : (
                                          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-600 shrink-0"></span>
                                        )}
                                      </div>

                                      <div className="mt-1 sm:mt-2 text-[8px] sm:text-[10px] min-w-0">
                                        {matchingBooking ? (
                                          <div className="min-w-0">
                                            <p className="font-extrabold text-rose-700 uppercase tracking-tight sm:tracking-wider truncate">RESERVED</p>
                                            <p className="font-bold text-slate-800 truncate">{matchingBooking.guest_name || 'Guest'}</p>
                                            <p className="text-[8px] sm:text-[9px] text-slate-500 truncate">{formatDisplayDate(matchingBooking.check_in)} → {formatDisplayDate(matchingBooking.check_out)}</p>
                                          </div>
                                        ) : (
                                          <div className="min-w-0">
                                            <p className="font-extrabold text-emerald-700 uppercase tracking-tight sm:tracking-wider truncate">AVAILABLE</p>
                                            <p className="text-[8px] sm:text-[9px] text-emerald-600 font-medium truncate">Open for Booking</p>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-slate-400 italic">No room categories created for this hotel yet.</p>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab Content 3.5: Guest Ratings & Reviews */}
        {activeTab === 'REVIEWS' && (() => {
          const filteredReviews = reviews.filter((r) => {
            const matchesHotel = selectedReviewHotelFilter === 'ALL' || r.hotel?.toString() === selectedReviewHotelFilter.toString();
            const matchesStar = selectedStarFilter === 'ALL' || r.rating?.toString() === selectedStarFilter.toString();
            return matchesHotel && matchesStar;
          });

          const totalReviewsCount = reviews.length;
          const avgRating = totalReviewsCount > 0
            ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / totalReviewsCount).toFixed(1)
            : '5.0';

          const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
          reviews.forEach((r) => {
            const star = Math.round(Number(r.rating || 5));
            if (starCounts[star] !== undefined) starCounts[star]++;
          });

          const repliedCount = reviews.filter((r) => Boolean(r.owner_response)).length;
          const replyRate = totalReviewsCount > 0 ? Math.round((repliedCount / totalReviewsCount) * 100) : 100;

          return (
            <div className="space-y-6 animate-fade-in">
              {/* KPI Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {/* Average Rating */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-500 shrink-0">
                    <Star className="w-6 h-6 fill-amber-400" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-500 block uppercase tracking-wider">Average Rating</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-slate-900">{avgRating}</span>
                      <span className="text-xs font-black text-amber-600">/ 5.0</span>
                    </div>
                    <span className="text-[10px] font-black text-emerald-600">
                      {Number(avgRating) >= 4.5 ? 'Exceptional Rating' : Number(avgRating) >= 4.0 ? 'Very Good' : 'Average'}
                    </span>
                  </div>
                </div>

                {/* Total Reviews */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-500 block uppercase tracking-wider">Total Reviews</span>
                    <span className="text-2xl font-black text-slate-900">{totalReviewsCount}</span>
                    <span className="text-[10px] font-semibold text-slate-500 block">From verified reservations</span>
                  </div>
                </div>

                {/* Host Response Rate */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-500 block uppercase tracking-wider">Host Response Rate</span>
                    <span className="text-2xl font-black text-slate-900">{replyRate}%</span>
                    <span className="text-[10px] font-semibold text-[#764EA0] block">{repliedCount} of {totalReviewsCount} replied</span>
                  </div>
                </div>

                {/* 5-Star Share */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                    <Percent className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-500 block uppercase tracking-wider">5-Star Feedback</span>
                    <span className="text-2xl font-black text-slate-900">
                      {totalReviewsCount > 0 ? Math.round((starCounts[5] / totalReviewsCount) * 100) : 100}%
                    </span>
                    <span className="text-[10px] font-semibold text-blue-700 block">{starCounts[5]} perfect reviews</span>
                  </div>
                </div>
              </div>

              {/* Star Rating Breakdown Bar Card */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">Rating Distribution</h3>
                <div className="space-y-2">
                  {[5, 4, 3, 2, 1].map((s) => {
                    const count = starCounts[s] || 0;
                    const pct = totalReviewsCount > 0 ? Math.round((count / totalReviewsCount) * 100) : 0;
                    return (
                      <div key={s} className="flex items-center gap-3 text-xs font-bold">
                        <span className="w-12 text-slate-600 flex items-center gap-1 font-black shrink-0">
                          {s} <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        </span>
                        <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-14 text-right text-slate-500 text-[11px] shrink-0">
                          {pct}% ({count})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reviews List */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900">
                    Guest Feedback ({filteredReviews.length})
                  </h3>
                </div>

                {filteredReviews.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
                    <Star className="w-12 h-12 text-amber-400 fill-amber-100 mx-auto" />
                    <h4 className="text-base font-black text-slate-800">No Reviews Found</h4>
                    <p className="text-xs font-medium text-slate-500 max-w-md mx-auto">
                      {selectedStarFilter !== 'ALL' || selectedReviewHotelFilter !== 'ALL'
                        ? 'No reviews match the selected filters. Try changing or clearing your filters.'
                        : 'Your properties have not received any guest reviews yet. As guests check out and rate their stays, their verified feedback will appear here.'}
                    </p>
                  </div>
                ) : (
                  filteredReviews.slice((reviewPage - 1) * ownerPageSize, reviewPage * ownerPageSize).map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 hover:border-slate-300 transition-colors"
                    >
                      {/* Review Top Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-black text-slate-700 text-sm uppercase">
                            {(rev.reviewer_name || 'G')[0]}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-slate-900 text-sm">
                                {rev.reviewer_name || rev.reviewer_username || 'Guest'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Verified Stay
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>🏨 {rev.hotel_name || `Hotel #${rev.hotel}`}</span>
                              {rev.booking_id && <span>• Booking #{rev.booking_id}</span>}
                            </div>
                          </div>
                        </div>

                        {/* Star Rating Badge & Date */}
                        <div className="flex items-center sm:flex-col sm:items-end gap-2 sm:gap-1">
                          <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl">
                            <div className="flex items-center">
                              {[1, 2, 3, 4, 5].map((st) => (
                                <Star
                                  key={st}
                                  className={`w-3.5 h-3.5 ${st <= rev.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                                    }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-black text-amber-800 ml-1">
                              {rev.rating}.0
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400">
                            {new Date(rev.created_at || Date.now()).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </span>
                        </div>
                      </div>

                      {/* Review Comment Body */}
                      <div className="text-xs font-medium text-slate-800 leading-relaxed bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                        {rev.comment ? (
                          <p className="italic">"{rev.comment}"</p>
                        ) : (
                          <span className="text-slate-400 italic">No written comment provided with this star rating.</span>
                        )}
                      </div>

                      {/* Owner's Official Response if present */}
                      {rev.owner_response && (
                        <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 space-y-1.5 ml-4 sm:ml-8">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-rose-900 flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-rose-600" /> Host Official Response
                            </span>
                            {rev.owner_responded_at && (
                              <span className="text-[10px] font-bold text-rose-700">
                                {new Date(rev.owner_responded_at).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric'
                                })}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-800">
                            {rev.owner_response}
                          </p>
                        </div>
                      )}

                      {/* Reply Form or Reply Button */}
                      {!rev.owner_response && (
                        <div className="pt-1">
                          {respondingReviewId === rev.id ? (
                            <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 ml-4 sm:ml-8">
                              <label className="text-xs font-extrabold text-slate-800 block">
                                Reply to {rev.reviewer_name || 'Guest'} as Hotel Owner
                              </label>
                              <textarea
                                rows={2}
                                value={responseText}
                                onChange={(e) => setResponseText(e.target.value)}
                                placeholder="Thank your guest, address their feedback, or explain improvements made..."
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium outline-none focus:border-[#8B63B5] transition-all resize-none"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRespondingReviewId(null);
                                    setResponseText('');
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={submittingResponse || !responseText.trim()}
                                  onClick={() => handleSendResponse(rev.id)}
                                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold text-xs shadow-xs disabled:opacity-50 transition-colors"
                                >
                                  {submittingResponse ? 'Posting...' : 'Post Reply'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setRespondingReviewId(rev.id);
                                setResponseText('');
                              }}
                              className="text-xs font-black text-[#8B63B5] hover:text-[#764EA0] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-[#F4EFFA] border border-transparent hover:border-[#F4EFFA] transition-colors ml-4 sm:ml-8 cursor-pointer"
                            >
                              <CornerDownRight className="w-3.5 h-3.5" /> Reply to Review
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
                <Pagination
                  currentPage={reviewPage}
                  totalItems={filteredReviews.length}
                  itemsPerPage={ownerPageSize}
                  onPageChange={setReviewPage}
                  onPageSizeChange={(sz) => { setOwnerPageSize(sz); setReviewPage(1); }}
                  color="amber"
                />
              </div>
            </div>
          );
        })()}

        {/* Tab Content: Support Tickets Management for Hotel Owner */}
        {activeTab === 'TICKETS' && (
          <div className="animate-fade-in">
            <OwnerSupportTickets hotels={hotels} bookings={bookings} />
          </div>
        )}

        {/* Tab Content: Task Management for Hotel Owner */}
        {activeTab === 'TASKS' && (
          <div className="animate-fade-in">
            <OwnerTaskManagement hotels={hotels} createTrigger={taskCreateTrigger} />
          </div>
        )}

        {/* Tab Content 4: Settings Group with Sub-Items */}
        {(activeTab === 'SETTINGS' || activeTab.startsWith('SETTING_')) && (
          <div className="space-y-6 animate-fade-in">
            <form id="owner-settings-form" onSubmit={handleSaveSettings} className="space-y-6">
              {/* 1. Personal Host Information Sub-Section */}
              {(activeTab === 'SETTING_PROFILE' || activeTab === 'SETTINGS') && (() => {
                const fullName = `${profileForm.first_name || ''} ${profileForm.last_name || ''}`.trim() || profileMeta.username || 'Hotel Owner';
                const initials = (
                  `${profileForm.first_name?.[0] || ''}${profileForm.last_name?.[0] || ''}`.trim() ||
                  (profileMeta.username?.[0] || 'H')
                ).toUpperCase();
                const accountStatus = profileMeta.is_blocked
                  ? { label: 'Blocked', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
                  : !profileMeta.is_active
                    ? { label: 'Inactive', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
                    : { label: 'Active', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
                const roleLabel = String(profileMeta.role || 'HOTEL_OWNER')
                  .replace(/_/g, ' ')
                  .replace(/\b\w/g, (c) => c.toUpperCase());

                return (
                  <div className="space-y-6">
                    {loadingProfile && (
                      <div className="card-white p-4 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600">
                        Loading profile...
                      </div>
                    )}
                    {profileError && (
                      <div className="card-white p-4 rounded-2xl border border-rose-200 bg-rose-50 flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-rose-700">{profileError}</span>
                        <button
                          type="button"
                          onClick={fetchOwnerProfile}
                          className="text-xs font-black text-rose-800 underline cursor-pointer shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {/* Profile Header */}
                    <div className="card-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center gap-5">
                      <div className="relative shrink-0 self-start sm:self-center">
                        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#8B63B5]/30 bg-[#F4EFFA] flex items-center justify-center text-xl font-black text-[#8B63B5]">
                          {profileMeta.avatar && !profileAvatarError ? (
                            <img
                              src={profileMeta.avatar}
                              alt={fullName}
                              onError={() => setProfileAvatarError(true)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{initials}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => avatarInputRef.current?.click()}
                          title="Change Profile Photo"
                          className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#8B63B5] hover:bg-[#764EA0] text-white flex items-center justify-center border-2 border-white shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarChange}
                          className="hidden"
                        />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-xl font-black text-slate-900 truncate">{fullName}</h2>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#F4EFFA] text-[#8B63B5] border border-[#E4D7F5]">
                            {roleLabel}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border inline-flex items-center gap-1 ${profileMeta.is_email_verified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                            {profileMeta.is_email_verified ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                            {profileMeta.is_email_verified ? 'Verified' : 'Not Verified'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-500">
                          {profileMeta.username ? `@${profileMeta.username}` : 'Not provided'}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-slate-600">
                          <span>Member Since: <strong className="text-slate-900">{profileMeta.created_at ? formatDisplayDate(profileMeta.created_at) : 'Not provided'}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Profile Information */}
                    <div className="card-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                      <h3 className="text-base font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                        <User className="w-4 h-4 text-rose-600" /> {t('profile_info')}
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                            {t('first_name')}
                          </label>
                          <input
                            type="text"
                            value={profileForm.first_name}
                            onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                            placeholder={t('first_name')}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                            {t('last_name')}
                          </label>
                          <input
                            type="text"
                            value={profileForm.last_name}
                            onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                            placeholder={t('last_name')}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                            Username
                          </label>
                          <input
                            type="text"
                            disabled
                            value={profileMeta.username || 'Not provided'}
                            className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 cursor-not-allowed"
                          />
                        </div>

                        <div>
                          <label className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                            <span>{t('email_address')}</span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border normal-case tracking-normal ${profileMeta.is_email_verified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                              {profileMeta.is_email_verified ? 'Verified' : 'Not Verified'}
                            </span>
                          </label>
                          <input
                            type="email"
                            disabled
                            value={profileForm.email || 'Not provided'}
                            className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 cursor-not-allowed"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                            {t('mobile_number')}
                          </label>
                          <input
                            type="text"
                            value={profileForm.phone_number}
                            onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                            placeholder="+91 98765 43210"
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                            Date of Birth
                          </label>
                          <input
                            type="date"
                            value={profileForm.dob || ''}
                            onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                          {t('bio')}
                        </label>
                        <textarea
                          rows={2}
                          value={profileForm.bio}
                          onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                          placeholder="Brief bio about your hospitality chain or hotel management background..."
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                        ></textarea>
                      </div>
                    </div>

                    {/* Account & Security */}
                    <div className="card-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#8B63B5]" /> Account & Security
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowPasswordModal(true)}
                          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" /> Change Password
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Email Verification</span>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border ${profileMeta.is_email_verified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                            {profileMeta.is_email_verified ? 'Verified' : 'Not Verified'}
                          </span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Account Status</span>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border ${accountStatus.cls}`}>
                            {accountStatus.label}
                          </span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Account Created</span>
                          <span className="text-xs font-black text-slate-800">
                            {profileMeta.created_at ? formatDisplayDate(profileMeta.created_at) : 'Not provided'}
                          </span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Last Updated</span>
                          <span className="text-xs font-black text-slate-800">
                            {profileMeta.updated_at ? formatDisplayDate(profileMeta.updated_at) : 'Not provided'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Change Password Modal */}
                    {showPasswordModal && (
                      <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                              <Lock className="w-4 h-4 text-[#8B63B5]" /> Change Password
                            </h4>
                            <button
                              type="button"
                              onClick={() => setShowPasswordModal(false)}
                              className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">Current Password</label>
                              <input
                                type="password"
                                value={passwordForm.old_password}
                                onChange={(e) => setPasswordForm({ ...passwordForm, old_password: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">New Password</label>
                              <input
                                type="password"
                                value={passwordForm.new_password}
                                onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">Confirm New Password</label>
                              <input
                                type="password"
                                value={passwordForm.confirm_password}
                                onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => setShowPasswordModal(false)}
                              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={changingPassword}
                              onClick={handleChangePassword}
                              className="px-4 py-2 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              {changingPassword ? 'Updating...' : 'Update Password'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 3. Verified Payout Destination (Bank Account / UPI) Sub-Section */}
              {(activeTab === 'SETTING_PAYOUT' || activeTab === 'SETTINGS') && (
                <div className="card-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Landmark className="w-4 h-4 text-rose-600" />
                        <span className="text-xs font-black text-slate-900 uppercase tracking-wider">
                          Verified Bank Account or UPI Payout Destination
                        </span>
                        {payoutAccount?.is_verified ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black border border-emerald-200 inline-flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600" /> Verified
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black border border-amber-200">
                            Setup Required
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 font-semibold leading-relaxed max-w-xl">
                        Customer room bookings are paid through the central Book My Room payment gateway. Your net earnings are held for 7 days post check-out to protect against disputes, then disbursed to this destination. Sensitive account numbers are securely masked.
                      </p>

                      {payoutAccount && (
                        <div className="pt-2 flex flex-wrap gap-4 text-xs font-bold text-slate-700 bg-white p-3 rounded-xl border border-slate-200/80">
                          <span>Holder: <strong className="text-slate-900">{payoutAccount.account_holder_name}</strong></span>
                          <span>Destination: <strong className="text-slate-900 font-mono">{payoutAccount.destination_summary}</strong></span>
                          {payoutAccount.bank_name && <span>Bank: <strong className="text-slate-900">{payoutAccount.bank_name}</strong></span>}
                          {payoutAccount.ifsc_code && <span>IFSC: <strong className="text-slate-900 font-mono">{payoutAccount.ifsc_code}</strong></span>}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowPayoutModal(true)}
                      className="px-5 py-2.5 bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-black text-xs rounded-xl shadow-md shadow-[#8B63B5]/25 flex items-center gap-2 shrink-0 cursor-pointer"
                    >
                      <Landmark className="w-4 h-4 stroke-[2.5]" />
                      <span>{payoutAccount ? 'Update Payout Details' : 'Register Payout Destination'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* 4. Notification Alerts & Feed */}
              {(activeTab === 'SETTING_NOTIFICATIONS' || activeTab === 'SETTINGS') && (
                <div className="card-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <Bell className="w-4 h-4 text-rose-600" /> Notifications & Payout Alerts
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">Recent platform alerts, matured earnings, and payout disbursals</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={fetchOwnerNotifications}
                        disabled={loadingNotifications}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                        title="Sync latest notifications"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${loadingNotifications ? 'animate-spin text-rose-600' : ''}`} />
                        <span>Refresh</span>
                      </button>
                      {ownerNotifications.some(n => !n.is_read) && (
                        <button
                          type="button"
                          onClick={handleMarkAllNotificationsRead}
                          className="text-xs text-rose-600 hover:text-rose-700 font-bold cursor-pointer"
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Notifications History Feed */}
                  <div className="space-y-3">
                    {loadingNotifications ? (
                      <div className="py-8 text-center text-xs text-slate-400 font-bold">Loading alerts...</div>
                    ) : ownerNotifications.length === 0 ? (
                      <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                        <Bell className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                        <p className="text-xs font-bold text-slate-600">No Notifications Yet</p>
                        <p className="text-[11px] text-slate-400">Payout disbursals and guest bookings will appear here.</p>
                      </div>
                    ) : (
                      ownerNotifications.slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && handleMarkNotificationRead(n.id)}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer ${!n.is_read
                            ? 'bg-rose-50/40 border-rose-200 shadow-xs hover:bg-rose-50'
                            : 'bg-white border-slate-200/80 hover:bg-slate-50'
                            }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${!n.is_read ? 'bg-rose-600 animate-pulse' : 'bg-transparent'}`} />
                                <h4 className="text-xs font-black text-slate-900">{n.title}</h4>
                              </div>
                              <p className="text-xs text-slate-600 pl-4 leading-relaxed font-medium">{n.message}</p>
                            </div>
                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                              <span className="text-[10px] font-mono font-bold text-slate-400">
                                {new Date(n.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                              </span>
                              {!n.is_read && (
                                <button
                                  type="button"
                                  onClick={(e) => handleMarkNotificationRead(n.id, e)}
                                  className="text-[10px] font-black text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                                >
                                  Mark Read
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Alert Preferences */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">Alert Preferences</h4>
                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100 transition-all">
                      <input
                        type="checkbox"
                        checked={profileForm.email_notifications}
                        onChange={(e) => setProfileForm({ ...profileForm, email_notifications: e.target.checked })}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 accent-[#8B63B5]"
                      />
                      <div>
                        <span className="text-xs font-black text-slate-900 block">Instant Email Alerts for New Guest Reservations</span>
                        <span className="text-[11px] text-slate-500 font-medium">Receive an immediate email notification whenever a guest reserves a room.</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100 transition-all">
                      <input
                        type="checkbox"
                        checked={profileForm.sms_notifications}
                        onChange={(e) => setProfileForm({ ...profileForm, sms_notifications: e.target.checked })}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 accent-[#8B63B5]"
                      />
                      <div>
                        <span className="text-xs font-black text-slate-900 block">SMS / WhatsApp Check-in Alerts</span>
                        <span className="text-[11px] text-slate-500 font-medium">Receive real-time WhatsApp or SMS updates when guests check in.</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

            </form>
          </div>
        )}

      </div>

      {/* DEDICATED SECURITY MODAL FOR REGISTERING / UPDATING BANK & UPI PAYOUT DESTINATIONS */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card-white max-w-lg w-full p-6 sm:p-7 space-y-5 rounded-3xl shadow-2xl border border-slate-200 animate-scale-up max-h-[92vh] overflow-y-auto">

            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Configure Payout Destination</h3>
                  <p className="text-xs text-slate-500 font-semibold">Secure Bank Account or UPI for Room Tariff Disbursements</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPayoutModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Method Toggle */}
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => setPayoutForm({ ...payoutForm, account_type: 'BANK_ACCOUNT' })}
                className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${payoutForm.account_type === 'BANK_ACCOUNT'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Landmark className="w-4 h-4 text-[#8B63B5]" /> Bank Account (NEFT/IMPS)
              </button>

              <button
                type="button"
                onClick={() => setPayoutForm({ ...payoutForm, account_type: 'UPI' })}
                className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${payoutForm.account_type === 'UPI'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Wallet className="w-4 h-4 text-[#8B63B5]" /> UPI Instant Transfer
              </button>
            </div>

            <form onSubmit={handleSavePayoutAccount} className="space-y-4 text-xs">
              {payoutForm.account_type === 'BANK_ACCOUNT' ? (
                <>
                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                      Account Holder Name <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={payoutForm.account_holder_name}
                      onChange={(e) => setPayoutForm({ ...payoutForm, account_holder_name: e.target.value })}
                      placeholder="Name as printed in Bank Passbook"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                      Bank Name <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={payoutForm.bank_name}
                      onChange={(e) => setPayoutForm({ ...payoutForm, bank_name: e.target.value })}
                      placeholder="e.g. HDFC Bank, State Bank of India"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                        Bank Account Number <span className="text-[#8B63B5]">*</span>
                      </label>
                      <input
                        type="password"
                        required
                        value={payoutForm.account_number}
                        onChange={(e) => setPayoutForm({ ...payoutForm, account_number: e.target.value })}
                        placeholder="Enter full account number"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                        Confirm Account Number <span className="text-[#8B63B5]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={payoutForm.confirm_account_number}
                        onChange={(e) => setPayoutForm({ ...payoutForm, confirm_account_number: e.target.value })}
                        placeholder="Re-enter to confirm"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                      Bank IFSC Code <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={payoutForm.ifsc_code}
                      onChange={(e) => setPayoutForm({ ...payoutForm, ifsc_code: e.target.value.toUpperCase() })}
                      placeholder="e.g. HDFC0001234"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold uppercase outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                      UPI ID (Virtual Payment Address) <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={payoutForm.upi_id}
                      onChange={(e) => setPayoutForm({ ...payoutForm, upi_id: e.target.value.toLowerCase() })}
                      placeholder="e.g. ownername@okhdfcbank or 9876543210@paytm"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                      Beneficiary Name on UPI <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={payoutForm.account_holder_name}
                      onChange={(e) => setPayoutForm({ ...payoutForm, account_holder_name: e.target.value })}
                      placeholder="Registered account holder name"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>
                </>
              )}

              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-black uppercase tracking-wider text-rose-950 mb-1 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-[#8B63B5]" /> Enter Account Login Password <span className="text-[#8B63B5]">*</span>
                </label>
                <input
                  type="password"
                  required
                  value={payoutForm.current_password}
                  onChange={(e) => setPayoutForm({ ...payoutForm, current_password: e.target.value })}
                  placeholder="Enter your account password to authorize payout change"
                  className="w-full px-4 py-2.5 bg-rose-50/50 border border-rose-200 rounded-xl font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                />
                <p className="text-[10px] text-slate-500 font-semibold mt-1">
                  🔒 Bank and UPI details are encrypted and masked in the UI. Payouts are verified using provider APIs.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPayoutModal(false)}
                  className="px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingPayout}
                  className="bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold rounded-full shadow-sm shadow-[#8B63B5]/25 py-2.5 px-6 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-[#8B63B5]/25 flex items-center gap-2 cursor-pointer"
                >
                  {savingPayout ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Verifying & Saving...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify & Save Payout Destination</span>
                    </>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* DEDICATED MODAL: ITEMIZED OWNER SETTLEMENT STATEMENT VOUCHER */}
      {selectedStatement && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card-white max-w-xl w-full p-6 sm:p-8 space-y-6 rounded-3xl shadow-2xl border border-slate-200 animate-scale-up max-h-[92vh] overflow-y-auto text-xs">

            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="px-3 py-1 rounded-full bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5] text-[10px] font-black uppercase tracking-wider">
                  Book My Room Escrow Settlement Voucher
                </span>
                <h3 className="text-xl font-black text-slate-900 mt-1">
                  Settlement #{selectedStatement.id}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Booking Ref: #{selectedStatement.booking_id} • Property: {selectedStatement.hotel_name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStatement(null)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Financial Ledger Breakdown Table */}
            {(() => {
              const gross = parseFloat(selectedStatement.gross_amount || 0);
              const fee = parseFloat(selectedStatement.platform_fee || 0);
              const refund = parseFloat(selectedStatement.refund_amount || 0);
              const cancelledOrRefunded = isCancelledSettlementItem(selectedStatement);
              const isFullRefund = (refund >= gross && gross > 0) || (cancelledOrRefunded && refund === 0);
              const effectiveRefund = refund > 0 ? refund : (cancelledOrRefunded ? gross : 0);
              const commissionReversed = isFullRefund
                ? fee
                : (effectiveRefund > 0 && gross - fee - effectiveRefund < 0 ? Math.abs(gross - fee - effectiveRefund) : 0);
              const netPayable = isFullRefund
                ? 0
                : effectiveRefund > 0
                  ? Math.max(0, gross - fee - effectiveRefund)
                  : parseFloat(selectedStatement.net_amount ?? Math.max(0, gross - fee));

              return (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#8B63B5]" /> Itemized Tariff & Commission Ledger
                  </h4>

                  <div className="space-y-2 text-slate-700">
                    <div className="flex justify-between">
                      <span>Gross Guest Tariff Collected:</span>
                      <span className="font-bold text-slate-900 font-mono">₹{gross.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-amber-700">
                      <span>Less: GoOnStay Platform Commission:</span>
                      <span className="font-bold font-mono">-₹{fee.toFixed(2)}</span>
                    </div>
                    {(() => {
                      const explicitGst = parseFloat(
                        selectedStatement?.gst_amount ??
                        selectedStatement?.gst_deducted ??
                        selectedStatement?.commission_gst ??
                        selectedStatement?.tax_amount ??
                        selectedStatement?.gst ??
                        0
                      );
                      const derivedGst =
                        !isFullRefund && effectiveRefund === 0 && gross > 0 && netPayable > 0
                          ? Math.round((gross - fee - netPayable) * 100) / 100
                          : 0;
                      const gstVal = explicitGst > 0 ? explicitGst : (derivedGst > 0.01 ? derivedGst : 0);
                      return gstVal > 0 ? (
                        <div className="flex justify-between text-amber-700">
                          <span>Less: GST Deducted:</span>
                          <span className="font-bold font-mono">-₹{gstVal.toFixed(2)}</span>
                        </div>
                      ) : null;
                    })()}
                    {effectiveRefund > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>Less: Cancellation Refund / Chargeback:</span>
                        <span className="font-bold font-mono">-₹{effectiveRefund.toFixed(2)}</span>
                      </div>
                    )}
                    {commissionReversed > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Platform Commission Reversed (Refund):</span>
                        <span className="font-bold font-mono">+₹{commissionReversed.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-sm font-black text-slate-900">
                      <span>Net Payable to Hotel Owner:</span>
                      <span className={`text-lg font-mono ${netPayable <= 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        ₹{netPayable.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Stay & Timeline Details */}
            <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Guest Name</span>
                <span className="font-black text-slate-900 text-xs">{selectedStatement.guest_name || 'Guest'}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Stay Dates</span>
                <span className="font-mono text-xs whitespace-nowrap">{formatDisplayDate(selectedStatement.check_in)} → {formatDisplayDate(selectedStatement.check_out)}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">7-Day Escrow Release</span>
                <span className="font-mono font-bold text-indigo-700 text-xs">
                  {selectedStatement.hold_until ? new Date(selectedStatement.hold_until).toLocaleDateString('en-IN') : 'Post Check-out'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Settlement Status</span>
                <span className="font-black text-xs text-slate-900">{selectedStatement.status}</span>
              </div>
            </div>

            {/* Destination summary */}
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-emerald-700 font-bold uppercase block">Payout Destination</span>
                <span className="font-black font-mono text-emerald-950">{selectedStatement.destination_summary || payoutAccount?.destination_summary || 'Registered Bank / UPI'}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black border border-emerald-300">
                Encrypted & Masked
              </span>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadStatementPdf(selectedStatement.id)}
                  disabled={downloadingStatement}
                  className="py-2 px-4 rounded-xl bg-[#F4EFFA] text-[#764EA0] border border-[#D6C3EE] font-bold hover:bg-[#F4EFFA] transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  title="Download PDF statement for this settlement"
                >
                  <Download className="w-3.5 h-3.5 text-[#8B63B5]" />
                  <span>{downloadingStatement ? 'Downloading...' : 'Download PDF'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStatement(null)}
                className="bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold rounded-full shadow-sm shadow-[#8B63B5]/25 py-2 px-6 rounded-xl text-xs font-black cursor-pointer"
              >
                Close Statement
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL 1: GUEST BOOKINGS FOR A SPECIFIC HOTEL (E.G. THE GRAND ROYAL PALACE & RESORT) */}
      {selectedHotelForBookings && (() => {
        const hotelBookings = bookings.filter((b) => {
          const isMatch = (
            b.hotel?.toString() === selectedHotelForBookings.id?.toString() ||
            b.hotel_details?.id?.toString() === selectedHotelForBookings.id?.toString()
          );
          if (!isMatch) return false;
          if (!hotelBookingSearch) return true;
          const q = hotelBookingSearch.toLowerCase();
          return (
            (b.guest_name && b.guest_name.toLowerCase().includes(q)) ||
            (b.customer_name && b.customer_name.toLowerCase().includes(q)) ||
            (b.guest_phone && b.guest_phone.includes(q)) ||
            (b.guest_email && b.guest_email.toLowerCase().includes(q)) ||
            (b.id && b.id.toString().includes(q)) ||
            (b.booking_id && b.booking_id.toLowerCase().includes(q)) ||
            (b.room_number && b.room_number.toLowerCase().includes(q)) ||
            (b.room_details?.title && b.room_details.title.toLowerCase().includes(q))
          );
        });

        const totalRevenue = hotelBookings
          .filter(b => ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(b.booking_status))
          .reduce((acc, b) => acc + parseFloat(b.total_amount || 0), 0);

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="card-white max-w-4xl w-full p-6 sm:p-7 space-y-6 rounded-3xl shadow-2xl border border-slate-200 animate-scale-up max-h-[90vh] flex flex-col">

              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-100 pb-4 gap-4 shrink-0">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl font-black text-slate-900">{selectedHotelForBookings.name}</h3>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-black">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {selectedHotelForBookings.star_rating} Star
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-semibold flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#8B63B5]" />
                      <span>{selectedHotelForBookings.city} • Guest Reservations Directory</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedHotelForBookings(null);
                    setHotelBookingSearch('');
                  }}
                  className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center text-lg font-bold cursor-pointer transition-colors shrink-0"
                >
                  ×
                </button>
              </div>

              {/* Stats Summary Strip & Search */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-black">
                    Total Bookings: <span className="text-slate-900 font-extrabold">{hotelBookings.length}</span>
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5] text-xs font-black">
                    Total Sales: <span className="font-extrabold">₹{totalRevenue.toLocaleString('en-IN')}</span>
                  </span>
                </div>

                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={hotelBookingSearch}
                    onChange={(e) => setHotelBookingSearch(e.target.value)}
                    placeholder="Search guest name, phone, room..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 outline-none focus:border-[#8B63B5] focus:bg-white"
                  />
                </div>
              </div>

              {/* Bookings List Content */}
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 min-h-[220px]">
                {hotelBookings.length === 0 ? (
                  <div className="p-10 text-center space-y-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <CalendarCheck className="w-10 h-10 text-slate-400 mx-auto" />
                    <h4 className="text-sm font-black text-slate-800">No Reservations Found</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {hotelBookingSearch
                        ? `No bookings match your search "${hotelBookingSearch}".`
                        : `There are no reservations placed yet for ${selectedHotelForBookings.name}.`}
                    </p>
                  </div>
                ) : (
                  hotelBookings.slice((modalBookingPage - 1) * ownerPageSize, modalBookingPage * ownerPageSize).map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#D6C3EE] hover:shadow-md transition-all space-y-3"
                    >
                      {/* Top Row: Guest & Status */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[#F4EFFA]/70 border border-[#E4D7F5] text-[#764EA0] font-black text-sm flex items-center justify-center shrink-0">
                            {(b.guest_name || b.customer_name || 'G')[0].toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-black text-slate-900">{b.guest_name || b.customer_name || 'Guest'}</h4>
                              <span className="font-mono text-[11px] font-bold text-slate-500">#{b.id}</span>
                            </div>
                            <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap font-semibold">
                              {b.guest_phone && (
                                <a href={`tel:${b.guest_phone}`} className="hover:text-[#8B63B5] font-mono flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-[#8B63B5]" /> {b.guest_phone}
                                </a>
                              )}
                              {b.guest_email && (
                                <a href={`mailto:${b.guest_email}`} className="hover:text-[#8B63B5] flex items-center gap-1 truncate max-w-[200px]">
                                  <Mail className="w-3 h-3 text-slate-400" /> {b.guest_email}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-center">
                          <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${b.booking_status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                            b.booking_status === 'CHECKED_IN' ? 'bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5]' :
                              b.booking_status === 'CHECKED_OUT' ? 'bg-slate-100 text-slate-700 border border-slate-200' :
                                b.booking_status === 'CANCELLED' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                                  'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}>
                            {b.booking_status}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.payment_status === 'CONFIRMED' || b.payment_status === 'PAID' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                            b.payment_status === 'REFUNDED' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                              'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}>
                            💳 {b.payment_status}
                          </span>
                        </div>
                      </div>

                      {/* Middle Grid: Room, Dates, Amount */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Room Category & Unit</span>
                          <span className="font-extrabold text-slate-900 block truncate">{b.room_details?.title || `Room #${b.room}`}</span>
                          <span className="inline-flex items-center gap-1 font-mono font-black text-[#8B63B5] text-[11px] mt-0.5">
                            <DoorClosed className="w-3 h-3" /> Unit: {b.room_number || 'Room 101'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Stay Schedule</span>
                          <span className="font-black text-slate-900 block whitespace-nowrap">{formatDisplayDate(b.check_in)} → {formatDisplayDate(b.check_out)}</span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {b.number_of_nights} Night(s) • {b.number_of_guests || 2} Guest(s)
                          </span>
                        </div>

                        <div className="sm:text-right flex flex-col sm:items-end justify-between gap-1">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Amount</span>
                            <span className="text-base font-black text-[#8B63B5]">
                              ₹{parseFloat(b.total_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            {(b.payment_status === 'REFUND_PENDING' || (b.booking_status === 'CANCELLED' && b.payment_status !== 'REFUNDED' && (parseFloat(b.refundable_amount != null ? b.refundable_amount : b.total_amount) > 0))) && (
                              <button
                                type="button"
                                onClick={() => handleOwnerProcessRefund(b)}
                                disabled={processingRefundId === b.id}
                                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black shadow-xs transition-all inline-flex items-center gap-1 cursor-pointer"
                                title="Approve and Process Guest Refund"
                              >
                                <RotateCcw className="w-3 h-3" />
                                {processingRefundId === b.id ? 'Refunding...' : `Refund (₹${parseFloat(b.refundable_amount != null ? b.refundable_amount : b.total_amount || 0).toFixed(0)})`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedBookingForDetails(b)}
                              className="text-xs font-black text-[#8B63B5] hover:text-[#764EA0] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" /> Details →
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Special Requests if any */}
                      {b.special_requests && (
                        <div className="text-[11px] bg-amber-50/70 border border-amber-200/70 text-amber-900 p-2.5 rounded-xl font-medium">
                          <span className="font-bold">Guest Note / Special Requests:</span> {b.special_requests}
                        </div>
                      )}

                    </div>
                  ))
                )}
                <Pagination
                  currentPage={modalBookingPage}
                  totalItems={hotelBookings.length}
                  itemsPerPage={ownerPageSize}
                  onPageChange={setModalBookingPage}
                  onPageSizeChange={(sz) => { setOwnerPageSize(sz); setModalBookingPage(1); }}
                  color="rose"
                />
              </div>

              {/* Modal Footer */}
              <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    handleSelectTab('BOOKED_ROOMS', selectedHotelForBookings.id.toString());
                    setSelectedHotelForBookings(null);
                    setHotelBookingSearch('');
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white text-xs font-bold transition-all shadow-sm shadow-[#8B63B5]/25 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open in Full Reservations Table
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedHotelForBookings(null);
                    setHotelBookingSearch('');
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL 2: COMPREHENSIVE SINGLE BOOKING RECEIPT & GUEST DETAILS */}
      {selectedBookingForDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="card-white max-w-2xl w-full p-6 sm:p-7 space-y-6 rounded-3xl shadow-2xl border border-slate-200 animate-scale-up max-h-[92vh] overflow-y-auto">

            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="px-3 py-1 rounded-full bg-[#F4EFFA] text-[#764EA0] border border-[#E4D7F5] text-[10px] font-black uppercase tracking-wider">
                  Official Reservation Voucher
                </span>
                <h3 className="text-xl font-black text-slate-900 mt-1">
                  Booking #{selectedBookingForDetails.id}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Ref Code: {selectedBookingForDetails.booking_id || `KH-${selectedBookingForDetails.id}`} • Reserved on {new Date(selectedBookingForDetails.created_at).toLocaleString('en-IN')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBookingForDetails(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center text-lg font-bold cursor-pointer transition-colors shrink-0"
              >
                ×
              </button>
            </div>

            {/* Guest Contact Information Card */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <User className="w-4 h-4 text-[#8B63B5]" /> Guest Contact & Stay Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Primary Guest Name</span>
                  <span className="text-sm font-black text-slate-900">{selectedBookingForDetails.guest_name || selectedBookingForDetails.customer_name || 'Guest'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Phone Contact</span>
                  <a href={`tel:${selectedBookingForDetails.guest_phone}`} className="text-sm font-mono font-black text-[#8B63B5] hover:underline">
                    {selectedBookingForDetails.guest_phone || 'No phone provided'}
                  </a>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Email Address</span>
                  <a href={`mailto:${selectedBookingForDetails.guest_email}`} className="text-xs font-mono font-bold text-slate-700 hover:underline">
                    {selectedBookingForDetails.guest_email || 'No email provided'}
                  </a>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Estimated Arrival Time</span>
                  <span className="text-xs font-bold text-slate-800">
                    {selectedBookingForDetails.estimated_arrival_time || 'Not specified'}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Special Requests</span>
                  <span className="text-xs font-bold text-slate-800">
                    {selectedBookingForDetails.special_requests && String(selectedBookingForDetails.special_requests).trim()
                      ? selectedBookingForDetails.special_requests
                      : 'No special requests'}
                  </span>
                </div>
              </div>
            </div>

            {/* Property & Room Details */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#8B63B5]" /> Hotel Property & Assigned Room Unit
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Hotel Property</span>
                  <span className="text-sm font-black text-slate-900">{selectedBookingForDetails.hotel_details?.name || 'Hotel Property'}</span>
                  <span className="text-[11px] text-slate-500 font-medium block">{selectedBookingForDetails.hotel_details?.city}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Room Category & Unit</span>
                  <span className="text-sm font-black text-[#764EA0]">{selectedBookingForDetails.room_details?.title || 'Room Category'}</span>
                  <span className="inline-flex items-center gap-1 font-mono font-black text-[#8B63B5] text-xs mt-0.5">
                    <DoorClosed className="w-3.5 h-3.5" /> Assigned Unit: {selectedBookingForDetails.room_number || 'Room 101'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Check-in Date</span>
                  <span className="text-xs font-black text-slate-900">{formatDisplayDate(selectedBookingForDetails.check_in)}</span>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    Hotel Check-in Time: {selectedBookingForDetails.hotel_details?.check_in_time || 'Not provided'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Check-out Date</span>
                  <span className="text-xs font-black text-slate-900">{formatDisplayDate(selectedBookingForDetails.check_out)}</span>
                  <span className="text-[11px] text-slate-500 font-medium block">
                    Hotel Check-out Time: {selectedBookingForDetails.hotel_details?.check_out_time || 'Not provided'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Duration & Guests</span>
                  <span className="text-xs font-bold text-slate-800">
                    {selectedBookingForDetails.number_of_nights} Night(s) • {selectedBookingForDetails.number_of_guests || 2} Guest(s) • {selectedBookingForDetails.number_of_rooms || 1} Room(s)
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Selected Meal Plan</span>
                  <span className="text-xs font-bold text-slate-800">
                    {(() => {
                      const rawPlan = String(selectedBookingForDetails.meal_plan || 'ROOM_ONLY').trim().toUpperCase();
                      const planLabels = {
                        ROOM_ONLY: 'Room Only',
                        RO: 'Room Only',
                        BREAKFAST: 'Breakfast Included',
                        WITH_BREAKFAST: 'Breakfast Included',
                        BB: 'Breakfast Included',
                        HALF_BOARD: 'Half Board',
                        HB: 'Half Board',
                        FULL_BOARD: 'Full Board',
                        FB: 'Full Board',
                        ALL_INCLUSIVE: 'All Inclusive',
                        AI: 'All Inclusive',
                      };
                      return planLabels[rawPlan] || selectedBookingForDetails.meal_plan || 'Room Only';
                    })()}
                  </span>
                </div>
              </div>
            </div>

            {/* Price Breakdown */}
            {(() => {
              const bCurrency = String(selectedBookingForDetails.currency || 'INR').trim().toUpperCase();
              const fmtMoney = (val) => {
                const num = parseFloat(val ?? 0);
                if (!Number.isFinite(num)) return '—';
                try {
                  return num.toLocaleString('en-IN', { style: 'currency', currency: bCurrency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
                } catch {
                  return `${bCurrency} ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                }
              };
              const nights = Number(selectedBookingForDetails.number_of_nights ?? 1);
              return (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-2">
                    <CreditCard className="w-4 h-4 text-[#8B63B5]" /> Price Breakdown
                  </h4>
                  <div className="flex justify-between text-slate-600">
                    <span>Room Charges ({nights} {nights === 1 ? 'Night' : 'Nights'}):</span>
                    <span className="font-bold text-slate-900">{fmtMoney(selectedBookingForDetails.subtotal ?? selectedBookingForDetails.total_amount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Cleaning Fee:</span>
                    <span className="font-bold text-slate-900">{fmtMoney(selectedBookingForDetails.cleaning_fee ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Service Fee:</span>
                    <span className="font-bold text-slate-900">{fmtMoney(selectedBookingForDetails.service_fee ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Taxes:</span>
                    <span className="font-bold text-slate-900">{fmtMoney(selectedBookingForDetails.taxes ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Discount:</span>
                    <span className="font-bold text-slate-900">{fmtMoney(selectedBookingForDetails.discount ?? 0)}</span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-sm font-black text-slate-900">
                    <span>Total Amount:</span>
                    <span className="text-lg text-[#8B63B5]">{fmtMoney(selectedBookingForDetails.total_amount)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px] font-semibold text-slate-500">
                    <span>Payment Status: <strong className="text-emerald-700">{selectedBookingForDetails.payment_status}</strong></span>
                    <span>Booking Status: <strong className="text-slate-900">{selectedBookingForDetails.booking_status}</strong></span>
                  </div>
                </div>
              );
            })()}

            {/* Booking Confirmation */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#8B63B5]" /> Booking Confirmation
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Confirmed At</span>
                  <span className="font-bold text-slate-900">
                    {selectedBookingForDetails.confirmed_at
                      ? new Date(selectedBookingForDetails.confirmed_at).toLocaleString('en-IN')
                      : 'Not confirmed yet'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Confirmation Email</span>
                  {selectedBookingForDetails.confirmation_email_sent === true ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border mt-0.5 bg-emerald-50 text-emerald-700 border-emerald-200">
                      Sent
                    </span>
                  ) : selectedBookingForDetails.confirmation_email_sent === false ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border mt-0.5 bg-rose-50 text-rose-700 border-rose-200">
                      Not Sent
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border mt-0.5 bg-slate-100 text-slate-600 border-slate-200">
                      Not available
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Cancellation & Refund Settlement for Owner */}
            {(selectedBookingForDetails.booking_status === 'CANCELLED' || selectedBookingForDetails.booking_status === 'CANCEL_REQUESTED' || selectedBookingForDetails.booking_status === 'CANCELLATION_REQUESTED' || selectedBookingForDetails.cancellation_status === 'CANCEL_REQUESTED' || selectedBookingForDetails.booking_status === 'OWNER_APPROVED' || selectedBookingForDetails.booking_status === 'OWNER_REJECTED' || selectedBookingForDetails.payment_status === 'REFUND_PENDING' || selectedBookingForDetails.payment_status === 'REFUNDED') && (
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-amber-950 uppercase tracking-wider flex items-center gap-1.5 text-xs">
                    <RotateCcw className="w-4 h-4 text-amber-600" /> Cancellation Request & Settlement Details
                  </h4>
                  {(() => {
                    const isRefunded = (selectedBookingForDetails.payment_status || '').toUpperCase() === 'REFUNDED' ||
                      (selectedBookingForDetails.refund_status || '').toUpperCase() === 'REFUNDED' ||
                      (selectedBookingForDetails.booking_status || '').toUpperCase() === 'REFUNDED' ||
                      (selectedBookingForDetails.status || '').toUpperCase() === 'REFUNDED';
                    const bSt = (selectedBookingForDetails.booking_status || '').toUpperCase();
                    const cSt = (selectedBookingForDetails.cancellation_status || '').toUpperCase();
                    return (
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${isRefunded
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : (bSt === 'OWNER_APPROVED' || cSt === 'OWNER_APPROVED')
                          ? 'bg-[#F4EFFA] text-[#764EA0] border border-[#D6C3EE]'
                          : (bSt === 'OWNER_REJECTED' || cSt === 'OWNER_REJECTED')
                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}>
                        {isRefunded ? '✅ REFUND DISBURSED' :
                          (bSt === 'CANCEL_REQUESTED' || bSt === 'CANCELLATION_REQUESTED' || cSt === 'CANCEL_REQUESTED') ? '⏳ PENDING YOUR APPROVAL' :
                            (bSt === 'OWNER_APPROVED' || cSt === 'OWNER_APPROVED') ? '✅ FORWARDED TO ADMIN' :
                              (bSt === 'OWNER_REJECTED' || cSt === 'OWNER_REJECTED') ? '❌ REJECTED BY YOU' :
                                selectedBookingForDetails.payment_status}
                      </span>
                    );
                  })()}
                </div>

                {/* Reason given by Guest */}
                <div className="p-3 bg-white rounded-xl border border-amber-200 text-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Guest Cancellation Reason</span>
                  <p className="font-semibold text-slate-900 text-xs italic">
                    "{selectedBookingForDetails.cancellation_reason || selectedBookingForDetails.reason || 'Guest requested room cancellation'}"
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-slate-700 bg-white p-3 rounded-xl border border-amber-200/60">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">Policy Applied</span>
                    <span className="font-bold text-slate-900 text-[11px] block truncate">{selectedBookingForDetails.applied_cancellation_policy || 'Tiered Policy'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">Cancellation Fee %</span>
                    <span className="font-bold text-slate-900">{selectedBookingForDetails.cancellation_fee_percentage != null ? `${selectedBookingForDetails.cancellation_fee_percentage}%` : 'Not provided'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">Calculated On</span>
                    <span className="font-bold text-slate-900">
                      {selectedBookingForDetails.cancellation_calculated_at
                        ? new Date(selectedBookingForDetails.cancellation_calculated_at).toLocaleString('en-IN')
                        : 'Not provided'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">Total Paid</span>
                    <span className="font-bold text-slate-900">₹{selectedBookingForDetails.total_amount}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-rose-500 font-bold block uppercase">Cancellation Charges</span>
                    <span className="font-black text-rose-600">₹{selectedBookingForDetails.cancellation_charge ?? selectedBookingForDetails.cancellation_charges ?? '0.00'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-600 font-bold block uppercase">Refundable Amount</span>
                    <span className="font-black text-emerald-700 text-sm">₹{selectedBookingForDetails.refundable_amount || '0.00'}</span>
                  </div>
                </div>

                {/* Masked Customer Bank Account Details (Owner NEVER sees full A/C number) */}
                <div className="p-3 bg-slate-100 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-bold text-slate-800">
                      Refund Bank Destination: {selectedBookingForDetails.bank_name || selectedBookingForDetails.refund_bank_name || 'Designated Customer Bank'}
                    </span>
                  </div>
                  <div className="font-mono font-black text-slate-700 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                    A/C: {maskBankAcc(selectedBookingForDetails.bank_account_number || selectedBookingForDetails.refund_bank_account || '••••••••')} (Encrypted & Masked)
                  </div>
                </div>

                {/* Owner Decision Actions */}
                {(() => {
                  const ownerApproval = checkOwnerApprovalStatus(selectedBookingForDetails);
                  const isRefunded = (selectedBookingForDetails.payment_status || '').toUpperCase() === 'REFUNDED' ||
                    (selectedBookingForDetails.refund_status || '').toUpperCase() === 'REFUNDED' ||
                    (selectedBookingForDetails.booking_status || '').toUpperCase() === 'REFUNDED' ||
                    (selectedBookingForDetails.status || '').toUpperCase() === 'REFUNDED';
                  const isPendingOwner = ownerApproval === 'PENDING' && !isRefunded;

                  if (isRefunded) {
                    return (
                      <div className="pt-2 border-t border-emerald-200 flex items-center justify-between text-xs">
                        <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Refund Successfully Disbursed to Guest by Super Admin
                        </span>
                        <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 font-black text-[10px] uppercase">
                          Refund Disbursed
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-rose-500" />
                        Reservation Cancelled by Guest • Room Released for New Bookings
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 font-black text-[10px] uppercase border border-amber-200">
                        Admin Refund Queue
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Special Request */}
            {selectedBookingForDetails.special_requests && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <span className="font-black block text-[10px] uppercase tracking-wider text-amber-800 mb-0.5">Guest Special Requests</span>
                <p className="font-medium">{selectedBookingForDetails.special_requests}</p>
              </div>
            )}

            {/* Modal Actions Footer */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              {(selectedBookingForDetails.booking_status || selectedBookingForDetails.status)?.toUpperCase() === 'CONFIRMED' &&
                (selectedBookingForDetails.id || selectedBookingForDetails.booking_id) &&
                new Date(selectedBookingForDetails.check_in) <= new Date() && (
                  <button type="button" disabled={markingNoShowId != null}
                    onClick={() => handleMarkNoShow(selectedBookingForDetails)}
                    className="text-xs font-bold text-rose-700 disabled:opacity-50">
                    {markingNoShowId != null ? 'Saving...' : 'Mark no-show'}
                  </button>
                )}
              <button
                type="button"
                onClick={() => setSelectedBookingForDetails(null)}
                className="bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] hover:brightness-105 text-white font-bold rounded-full shadow-sm shadow-[#8B63B5]/25 py-2.5 px-7 text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer"
              >
                Close Details
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default OwnerDashboard;
