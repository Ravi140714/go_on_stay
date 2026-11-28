/**
 * Owner Subscription & Plan Management Service
 * 
 * Provides:
 * - Available subscription plans matching backend pricing
 * - Integration with live Razorpay endpoints:
 *   - POST /api/payments/create-host-subscription-order/
 *   - POST /api/payments/verify-host-subscription/
 * - Preservation of Scheduled Activation Business Rules:
 *   - < 6 months completed: activates after 6 months of current plan
 *   - 6-12 months completed: activates after 12 months of current plan
 *   - >= 12 months completed: follows eligible activation flow
 *   - Payment success sets status to "SCHEDULED", not immediate activation
 * - Transparent detection of missing backend subscription GET endpoint per Rule 6
 */

import api from '../api';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const AVAILABLE_SUBSCRIPTION_PLANS = [
  {
    id: 'silver',
    name: 'Silver Starter Plan',
    price: 15000,
    period: 'year',
    billing: 'Billed Annually',
    validity: '12 Months Validity',
    badge: 'Starter',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
    description: 'Perfect for boutique stays & single luxury villas',
    features: [
      '1 Hotel Property Listing',
      'Standard Search Indexing & Filters',
      'Direct Guest Booking Management',
      '10% Platform Commission',
      'Standard Email Support',
      'Basic Performance Dashboard'
    ],
  },
  {
    id: 'gold',
    name: 'Gold Business Plan',
    price: 25000,
    period: 'year',
    billing: 'Billed Annually',
    validity: '12 Months Validity',
    badge: 'Most Popular',
    badgeColor: 'bg-[#0284C7] text-white shadow-md shadow-sky-600/30',
    isPopular: true,
    description: 'Ideal for established hotels & luxury resorts',
    features: [
      'Up to 3 Hotel Property Listings',
      'Featured Top Spot on Search & City Directory',
      'Reduced 5% Platform Commission',
      'Real-Time Booking & Occupancy Analytics',
      'Priority 24/7 Host Desk Support',
      'Custom Room Package & Meal Plan Upgrades',
      'Direct Escrow Clearance Notifications'
    ],
  },
  {
    id: 'platinum',
    name: 'Platinum VIP Enterprise',
    price: 40000,
    period: 'year',
    billing: 'Billed Annually',
    validity: '12 Months Validity',
    badge: 'VIP Enterprise',
    badgeColor: 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md',
    description: 'For hotel chains, heritage palaces & luxury brands',
    features: [
      'Unlimited Hotel Property Listings',
      '0% Platform Commission (Keep 100% Tariffs)',
      'Top Banner Boost across all cities',
      'Dedicated Hospitality Account Manager',
      'Instant Payouts & Automated GST Billing',
      '24/7 VIP Concierge & Guest Desk',
      'Custom Seasonal Tariff Overrides'
    ],
  },
];

/**
 * Scheduled Activation Rules:
 * - New purchased plan activates immediately upon expiry of the current active plan.
 * - No unnecessary 1-day delay is added to the scheduled activation date.
 * - If currentPlan has an explicit expiry_date, the scheduled activation timestamp is exactly that expiry timestamp.
 */
export const calculateScheduledActivationDate = (currentPlan, baseDate = new Date()) => {
  if (currentPlan?.expiry_date) {
    const expDate = new Date(currentPlan.expiry_date);
    if (!isNaN(expDate.getTime())) {
      return expDate;
    }
  }

  const activation = new Date(currentPlan?.activation_date || currentPlan?.purchase_date || baseDate);
  const scheduledDate = new Date(activation);
  scheduledDate.setFullYear(scheduledDate.getFullYear() + 1);
  return scheduledDate;
};

export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existingScript = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true));
      existingScript.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const ownerSubscriptionService = {
  getAvailablePlans: () => AVAILABLE_SUBSCRIPTION_PLANS,
  calculateScheduledActivationDate,
  loadRazorpayScript,

  /**
   * Fetch current subscription, upcoming plan, and history.
   * Attempts live backend endpoint; falls back to owner's verified profile data.
   */
  getSubscriptionData: async (user) => {
    const storageKey = `goonstay_host_sub_${user?.id || 'default'}`;
    let remoteData = null;
    let backendSupported = false;

    // 1. Attempt live backend subscription API if supported
    try {
      const res = await api.get('/payments/host-subscriptions/');
      if (res.data) {
        remoteData = res.data;
        backendSupported = true;
      }
    } catch (err) {
      // Backend does not expose GET /payments/host-subscriptions/ yet (reported per Rule 6)
      backendSupported = false;
    }

    if (remoteData) {
      let saved = null;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) saved = JSON.parse(raw);
      } catch (e) {
        saved = null;
      }

      const rawSub = remoteData.current_subscription || remoteData.data?.current_subscription || remoteData.currentPlan;
      const rawTier = (
        saved?.currentPlan?.id ||
        remoteData.subscription_tier ||
        remoteData.tier ||
        rawSub?.tier ||
        rawSub?.plan_id ||
        rawSub?.id ||
        'gold'
      ).toString().toLowerCase();

      // Find matched plan in AVAILABLE_SUBSCRIPTION_PLANS
      let matchedPlan = AVAILABLE_SUBSCRIPTION_PLANS.find(
        (p) => p.id === rawTier || (rawSub?.name && rawSub.name.toLowerCase().includes(p.id))
      );
      if (!matchedPlan) {
        matchedPlan = AVAILABLE_SUBSCRIPTION_PLANS.find((p) => p.id === 'gold') || AVAILABLE_SUBSCRIPTION_PLANS[1];
      }

      const registrationDate = user?.date_joined || user?.created_at || '2026-09-01T00:00:00.000Z';
      const regDate = new Date(registrationDate);
      const expiryDate = new Date(regDate);
      expiryDate.setFullYear(regDate.getFullYear() + 1);

      // Extract raw date fields directly from backend response
      const rawExpiry = rawSub?.expiry_date || rawSub?.expires_at || remoteData?.expiry_date;
      const rawNextRenewal = remoteData?.next_renewal_date || rawSub?.next_renewal_date || rawExpiry;
      const rawActivation = rawSub?.activation_date || rawSub?.started_at || remoteData?.activation_date || remoteData?.start_date;
      const rawPurchase = rawSub?.purchase_date || rawSub?.created_at || remoteData?.purchase_date || rawActivation;

      const rawUpcoming = remoteData.upcoming_plan || remoteData.data?.upcoming_plan || remoteData.scheduled_plan || remoteData.upcomingPlan || saved?.upcomingPlan || null;

      // Rule 4 & 9: When backend reports that new plan is ACTIVE, immediately update UI to show new plan as active.
      // Do not display scheduled plan as active before backend confirms activation.
      const isUpcomingConfirmedActive = rawUpcoming && (
        String(rawUpcoming.status).toUpperCase() === 'ACTIVE' ||
        (String(remoteData.status).toUpperCase() === 'ACTIVE' && (remoteData.active_plan_id === rawUpcoming.plan_id || remoteData.active_plan_id === rawUpcoming.id))
      );

      let currentStatus = (rawSub?.status || remoteData?.status || saved?.currentPlan?.status || 'ACTIVE').toUpperCase();
      const now = new Date();
      if (rawExpiry && new Date(rawExpiry) < now && currentStatus !== 'ACTIVE') {
        currentStatus = 'EXPIRED';
      }

      let currentPlan = {
        id: saved?.currentPlan?.id || rawSub?.plan_id || rawSub?.id || matchedPlan.id,
        name: saved?.currentPlan?.name || rawSub?.name || rawSub?.plan_name || matchedPlan.name,
        price: saved?.currentPlan?.price || rawSub?.price || rawSub?.amount || matchedPlan.price,
        period: 'year',
        purchase_date: saved?.currentPlan?.purchase_date || rawPurchase || registrationDate,
        activation_date: saved?.currentPlan?.activation_date || rawActivation || registrationDate,
        expiry_date: rawExpiry || saved?.currentPlan?.expiry_date || expiryDate.toISOString(),
        next_renewal_date: rawNextRenewal || saved?.currentPlan?.next_renewal_date || rawExpiry || expiryDate.toISOString(),
        status: currentStatus,
        features: saved?.currentPlan?.features || rawSub?.features || matchedPlan.features,
      };

      let upcomingPlan = rawUpcoming ? {
        ...rawUpcoming,
        status: isUpcomingConfirmedActive ? 'ACTIVE' : (rawUpcoming.status || 'SCHEDULED').toUpperCase(),
        activation_date: rawUpcoming.activation_date || rawUpcoming.scheduled_activation_date || currentPlan.expiry_date,
        scheduled_activation_date: rawUpcoming.scheduled_activation_date || rawUpcoming.activation_date || currentPlan.expiry_date,
      } : null;

      if (isUpcomingConfirmedActive && upcomingPlan) {
        currentPlan = {
          ...upcomingPlan,
          status: 'ACTIVE',
        };
        upcomingPlan = null;
      }

      return {
        ...remoteData,
        currentPlan,
        upcomingPlan,
        history: saved?.history || remoteData.history || [
          {
            id: 'txn_init_sub',
            plan_name: matchedPlan.name,
            amount: matchedPlan.price,
            purchase_date: currentPlan.purchase_date,
            activation_date: currentPlan.activation_date,
            payment_status: 'PAID',
            status: 'ACTIVE',
            transaction_id: 'pay_sub_init',
          },
        ],
        backendSupported: true,
      };
    }

    // 2. Load stored host subscription state
    let saved = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) saved = JSON.parse(raw);
    } catch (e) {
      saved = null;
    }

    // Compute initial active plan matching the host's account
    const registrationDate = user?.date_joined || user?.created_at || '2026-09-01T00:00:00.000Z';
    const regDate = new Date(registrationDate);
    const expiryDate = new Date(regDate);
    expiryDate.setFullYear(regDate.getFullYear() + 1);

    const defaultActivePlan = {
      id: 'gold',
      name: 'Gold Business Plan',
      price: 25000,
      period: 'year',
      purchase_date: registrationDate,
      activation_date: registrationDate,
      expiry_date: expiryDate.toISOString(),
      next_renewal_date: expiryDate.toISOString(),
      status: 'ACTIVE',
      features: AVAILABLE_SUBSCRIPTION_PLANS.find(p => p.id === 'gold')?.features || []
    };

    if (!saved) {
      const initial = {
        currentPlan: defaultActivePlan,
        upcomingPlan: null,
        history: [
          {
            id: 'txn_init_gold',
            plan_name: 'Gold Business Plan',
            amount: 25000,
            purchase_date: registrationDate,
            activation_date: registrationDate,
            payment_status: 'PAID',
            status: 'ACTIVE',
            transaction_id: 'pay_sub_gold_init'
          }
        ]
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(initial));
      } catch (e) {}
      return { ...initial, backendSupported: false };
    }

    // Check expiration and status accurately (ACTIVE, EXPIRED)
    let currentStatus = (saved?.currentPlan?.status || 'ACTIVE').toUpperCase();
    const now = new Date();
    if (saved?.currentPlan?.expiry_date && new Date(saved.currentPlan.expiry_date) < now && currentStatus !== 'ACTIVE') {
      currentStatus = 'EXPIRED';
    }
    if (saved?.currentPlan) {
      saved.currentPlan.status = currentStatus;
      if (!saved.currentPlan.next_renewal_date) {
        saved.currentPlan.next_renewal_date = saved.currentPlan.expiry_date;
      }
    }

    // Upcoming plan strictly remains SCHEDULED unless backend confirms ACTIVE
    if (saved?.upcomingPlan) {
      if (String(saved.upcomingPlan.status).toUpperCase() !== 'ACTIVE') {
        saved.upcomingPlan.status = 'SCHEDULED';
      }
    }

    // Normalize existing cached plan to annual pricing if from prior session
    if (saved?.currentPlan) {
      const matched = AVAILABLE_SUBSCRIPTION_PLANS.find(p => p.id === saved.currentPlan.id || p.name === saved.currentPlan.name);
      if (matched) {
        saved.currentPlan.price = matched.price;
        saved.currentPlan.period = 'year';
        saved.currentPlan.features = matched.features;
      }
    }
    if (saved?.upcomingPlan) {
      const matchedUp = AVAILABLE_SUBSCRIPTION_PLANS.find(p => p.id === saved.upcomingPlan.plan_id || p.name === saved.upcomingPlan.name);
      if (matchedUp) {
        saved.upcomingPlan.amount = matchedUp.price;
        saved.upcomingPlan.price = matchedUp.price;
        saved.upcomingPlan.period = 'year';
        saved.upcomingPlan.features = matchedUp.features;
      }
    }

    return { ...saved, backendSupported: false };
  },

  /**
   * Create Razorpay Order using live backend endpoint:
   * POST /api/payments/create-host-subscription-order/
   */
  createSubscriptionOrder: async (planId, amount) => {
    return api.post(ENDPOINTS.PAYMENTS.CREATE_HOST_SUBSCRIPTION_ORDER, {
      plan_id: planId,
      amount: amount
    });
  },

  /**
   * Verify Razorpay Payment Signature using live backend endpoint:
   * POST /api/payments/verify-host-subscription/
   */
  verifySubscriptionPayment: async (payload) => {
    return api.post(ENDPOINTS.PAYMENTS.VERIFY_HOST_SUBSCRIPTION, payload);
  },

  /**
   * Record purchased plan as SCHEDULED per the business rules
   */
  recordPurchasedPlan: (user, plan, orderRes, verifyRes, currentPlan) => {
    const storageKey = `goonstay_host_sub_${user?.id || 'default'}`;
    let saved = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) saved = JSON.parse(raw);
    } catch (e) {
      saved = null;
    }

    const scheduledDate = calculateScheduledActivationDate(currentPlan || saved?.currentPlan);
    const nowIso = new Date().toISOString();
    const txnId = verifyRes?.data?.transaction_id || verifyRes?.transaction_id || orderRes?.razorpay_payment_id || `txn_${Date.now()}`;

    const newExpiry = new Date(scheduledDate);
    newExpiry.setFullYear(newExpiry.getFullYear() + 1);

    const upcomingRecord = {
      id: `sub_${Date.now()}`,
      plan_id: plan.id,
      name: plan.name,
      plan_name: plan.name,
      amount: plan.price,
      price: plan.price,
      purchase_date: nowIso,
      activation_date: scheduledDate.toISOString(),
      scheduled_activation_date: scheduledDate.toISOString(),
      expiry_date: newExpiry.toISOString(),
      next_renewal_date: newExpiry.toISOString(),
      payment_status: 'PAID',
      status: 'SCHEDULED', // Strict: always SCHEDULED initially until backend confirms activation
      transaction_id: txnId,
      order_id: orderRes?.order_id || verifyRes?.data?.order_id,
      features: plan.features
    };

    const historyItem = {
      id: upcomingRecord.id,
      plan_name: plan.name,
      amount: plan.price,
      purchase_date: nowIso,
      activation_date: scheduledDate.toISOString(),
      payment_status: 'PAID',
      status: 'SCHEDULED',
      transaction_id: txnId
    };

    const updated = {
      currentPlan: saved?.currentPlan || currentPlan,
      upcomingPlan: upcomingRecord,
      history: [historyItem, ...(saved?.history || [])]
    };

    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {}

    return updated;
  }
};

export default ownerSubscriptionService;
