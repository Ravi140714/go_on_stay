import api from '../api';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const AVAILABLE_SUBSCRIPTION_PLANS = [
  {
    id: 'silver',
    name: 'Silver Starter Plan',
    price: 1999,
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
    price: 3999,
    period: 'year',
    billing: 'Billed Annually',
    validity: '12 Months Validity',
    badge: 'Most Popular',
    badgeColor: 'bg-[#8B63B5] text-white shadow-md shadow-[#8B63B5]/30',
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
    price: 7999,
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
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise(resolve => {
    const url = 'https://checkout.razorpay.com/v1/checkout.js';
    const existing = document.querySelector('script[src="' + url + '"]');
    const script = existing || document.createElement('script');
    const finish = () => {
      clearTimeout(timer);
      script.removeEventListener('load', finish);
      script.removeEventListener('error', finish);
      if (!window.Razorpay) script.remove();
      resolve(Boolean(window.Razorpay));
    };
    const timer = setTimeout(finish, 15000);
    script.addEventListener('load', finish);
    script.addEventListener('error', finish);
    if (!existing) {
      script.src = url;
      script.async = true;
      document.body.appendChild(script);
    }
  });
};

export const ownerSubscriptionService = {
  getAvailablePlans(data) {
    const prices = new Map();
    for (const item of [data?.currentPlan, data?.upcomingPlan, ...(data?.availablePlans ?? [])]) {
      if (item?.annualPrice != null) prices.set(item.id, item.annualPrice);
    }
    return AVAILABLE_SUBSCRIPTION_PLANS.map(plan => ({
      ...plan, price: prices.get(plan.id) ?? plan.price,
    }));
  },
  calculateScheduledActivationDate,
  loadRazorpayScript,

  getCheckoutAmount(payload, plan) {
    const order = payload.order ?? payload;
    const currency = String(order.currency ?? payload.currency ?? 'INR').trim().toUpperCase();
    if (currency !== 'INR') throw new Error('This subscription requires an INR order.');

    const paise = order.amount_paise ?? order.amount_in_paise;
    const rupees = order.amount_rupees ?? order.amount_in_rupees;
    const unit = String(order.amount_unit ?? payload.amount_unit ?? 'paise').trim().toLowerCase();
    const raw = paise ?? rupees ?? order.amount;
    const inRupees = paise == null && (rupees != null || ['rupees', 'rupee', 'inr'].includes(unit));
    if (paise == null && rupees == null && !inRupees && !['paise', 'paisa'].includes(unit)) {
      throw new Error('The order has an unsupported amount unit.');
    }
    const value = String(raw ?? '').trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(value)) throw new Error('The order is missing a valid amount.');
    const amount = inRupees ? Math.round(Number(value) * 100) : Number(value);
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid order amount.');
    const planRefs = [payload.plan_id, order.plan_id, order.notes?.plan_id, payload.plan_name, order.plan_name];
    for (const ref of planRefs) {
      const words = String(ref ?? '').toLowerCase().split(/[^a-z]+/);
      if (AVAILABLE_SUBSCRIPTION_PLANS.some(item => item.id !== plan.id && words.includes(item.id))) {
        throw new Error('This order belongs to a different plan. Please refresh and try again.');
      }
    }
    // A lower Platinum quote requires explicit approval before opening checkout.
    const reviewQuote = plan.id === 'platinum' && amount < plan.price * 100;
    if (!reviewQuote && amount !== plan.price * 100) {
      const format = n => n.toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
      throw new Error(plan.name + ' is listed at ' + format(plan.price) +
        '. Order amount: ' + format(amount / 100) + '. Checkout stopped before payment.');
    }
    return amount;
  },

  hasScheduledPlan(data) {
    return Boolean(data?.hasScheduledSubscription || Number(data?.scheduledCount) > 0 ||
      data?.upcomingPlan || data?.queuedPlans?.length ||
      data?.history?.some(row => String(row?.status).toUpperCase() === 'SCHEDULED'));
  },

  getPlanState(data, id) {
    if (!data) return 'unavailable';
    const current = data.currentPlan;
    if (current?.id === id && !['EXPIRED', 'CANCELLED', 'CANCELED', 'INACTIVE', 'FAILED'].includes(current.status)) {
      return 'current';
    }
    if ([data.upcomingPlan, ...(data.queuedPlans || [])].some(plan => plan?.id === id &&
        !['EXPIRED', 'CANCELLED', 'CANCELED', 'FAILED'].includes(plan.status))) return 'scheduled';
    return 'available';
  },

  getSubscriptionData: async () => {
    const response = await api.get('/payments/host-subscriptions/', { skipDedupe: true });
    const body = response?.data;
    if (!body || body.success === false) {
      throw new Error(body?.message || 'Unable to load subscription data from server.');
    }
    const remote = body.data ?? body;
    const source = remote && typeof remote === 'object' ? remote : {};
    const profile = {};
    const profileSource = {};
    const hasExplicitRemote = remote !== null && typeof remote === 'object';
    const rawHistory = [source.history, source.subscription_history, profile.subscription_history]
      .find(Array.isArray) ?? [];
    const rawQueuedList = [
      source.scheduled_subscriptions,
      source.queued_plans,
      source.upcoming_plans,
      source.scheduled_plans,
      profileSource.scheduled_subscriptions,
      profileSource.queued_plans,
    ].find(Array.isArray) ?? [];
    const queuedList = [...rawQueuedList]
      .map((item) => {
        if (!item || typeof item !== 'object') return item;
        const match = rawHistory.find(
          (h) => h && item.id != null && String(h.subscription_id ?? h.id) === String(item.id)
        );
        return match
          ? {
              ...match,
              ...item,
              payment_status: item.payment_status ?? match.payment_status,
              purchase_date: item.purchase_date ?? match.purchase_date ?? match.created_at,
              transaction_id: item.transaction_id ?? item.razorpay_payment_id ?? match.transaction_id ?? match.razorpay_payment_id ?? match.reference_id,
              amount: item.amount ?? match.amount,
            }
          : item;
      })
      .sort((a, b) => Number(a?.queue_position ?? 9999) - Number(b?.queue_position ?? 9999));
    const findCurrent = obj => {
      for (const key of ['current_subscription', 'current_plan', 'currentPlan', 'active_plan', 'active_subscription']) {
        if (Object.hasOwn(obj, key)) return obj[key];
      }
      if (obj.subscription_tier || obj.plan_id || obj.tier || obj.plan_name || obj.plan) return obj;
      return undefined;
    };
    let current = findCurrent(source);
    if (current === undefined) current = findCurrent(profileSource);
    if (current === undefined) current = findCurrent(profile);
    if (current === undefined && (typeof profile.subscription === 'string' || profile.subscription === null)) {
      current = profile.subscription;
    }
    if (current === undefined && profileSource !== profile && profileSource.name) current = profileSource;
    if (current === undefined) {
      if (hasExplicitRemote) {
        current = null;
      } else {
        throw new Error('Could not confirm your current subscription.');
      }
    }
    const rawScheduledCount = Number(source.scheduled_count ?? profileSource.scheduled_count ?? queuedList.length ?? 0);
    const hasScheduledSubscription = Boolean(
      source.has_scheduled_subscription ||
      profileSource.has_scheduled_subscription ||
      rawScheduledCount >= 1 ||
      queuedList.length >= 1
    );
    const upcoming =
      source.upcoming_plan ??
      source.upcomingPlan ??
      source.scheduled_plan ??
      queuedList[0] ??
      profileSource.upcoming_plan ??
      profileSource.scheduled_plan ??
      null;
    const history =
      source.history ??
      source.subscription_history ??
      profile.subscription_history ??
      queuedList;

    const availablePlans = [source.available_plans, source.plans, profileSource.available_plans]
      .find(Array.isArray)?.map(item => normalizePlan(item)).filter(Boolean) ?? [];
    const currentPlan = normalizePlan(current, { ...profile, ...profileSource, ...source }, current === profile);
    if (currentPlan?.status === 'SCHEDULED') {
      return {
        availablePlans,
        currentPlan: null,
        upcomingPlan: currentPlan,
        queuedPlans: [upcoming, ...queuedList].map(p => normalizePlan(p, {}, false, true)).filter(Boolean),
        scheduledCount: rawScheduledCount,
        hasScheduledSubscription: true,
        history: Array.isArray(history) ? history : [],
      };
    }
    return {
      availablePlans,
      currentPlan,
      upcomingPlan: normalizePlan(upcoming, {}, false, true),
      queuedPlans: queuedList.map((p) => normalizePlan(p, {}, false, true)).filter(Boolean),
      scheduledCount: rawScheduledCount,
      hasScheduledSubscription,
      history: Array.isArray(history) ? history : [],
    };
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

};

function normalizePlan(raw, parent = {}, isProfile = false, scheduled = false) {
  if (!raw) return null;
  if (typeof raw === 'string') raw = { plan_id: raw };
  const plan = typeof raw.plan === 'object' ? raw.plan : null;
  const name = raw.plan_name || plan?.name || (!isProfile && raw.name);
  const keys = [raw.plan_id, plan?.id, raw.subscription_tier, raw.tier, plan?.slug,
    typeof raw.plan === 'string' && raw.plan, name, !isProfile && raw.id, parent.subscription_tier]
    .filter(Boolean).map(value => String(value).toLowerCase().trim());
  const catalog = keys.map(key => AVAILABLE_SUBSCRIPTION_PLANS.find(item =>
    key.split(/[^a-z]+/).includes(item.id))).find(Boolean);
  const id = catalog?.id || keys[0];
  const rate = Number(raw.annual_price ?? raw.price ?? raw.plan_price ?? plan?.price);
  const annualPrice = Number.isFinite(rate) && rate > 0 ? rate : undefined;
  if (!id || ['none', 'null'].includes(id)) return null;
  const expiry = raw.expiry_date || raw.expiration_date || raw.end_date || raw.expires_at ||
    raw.valid_until || raw.next_renewal_date || parent.subscription_expiry_date ||
    parent.subscription_end_date || parent.subscription_expires_at || parent.expiry_date ||
    parent.end_date || raw.formatted_expiration_date;
  const start = raw.activation_date || raw.activated_at || raw.started_at || raw.start_date ||
    raw.scheduled_activation_date || parent.subscription_start_date || parent.activation_date;
  const active = raw.subscription_is_active ?? parent.subscription_is_active ??
    parent.is_subscription_active ?? (isProfile ? undefined : raw.is_active);
  let status = String(raw.subscription_status || (!isProfile && raw.status) ||
    parent.subscription_status || 'CURRENT').trim().toUpperCase();
  if (status === 'UNKNOWN') status = 'CURRENT';
  if (raw.is_expired || Date.parse(expiry) <= Date.now()) status = 'EXPIRED';
  else if (['CURRENT', 'ACTIVE'].includes(status)) {
    if (scheduled || raw.is_scheduled || Date.parse(start) > Date.now()) status = 'SCHEDULED';
    else if (active === false) status = 'INACTIVE';
    else if (active === true || Date.parse(expiry) > Date.now()) status = 'ACTIVE';
  }
  return {
    id, plan_id: id,
    subscription_id: raw.subscription_id ?? raw.id,
    transaction_id: raw.transaction_id ?? raw.razorpay_payment_id ?? raw.reference_id,
    payment_status: raw.payment_status,
    queue_position: raw.queue_position,
    name: catalog?.name || name || id,
    amount: raw.amount ?? raw.amount_paid,
    price: raw.price ?? plan?.price ?? raw.amount ?? catalog?.price,
    annualPrice,
    status,
    activation_date: start,
    scheduled_activation_date: raw.scheduled_activation_date,
    purchase_date: raw.purchase_date || raw.purchased_at || raw.purchased_on ||
      parent.subscription_purchase_date || (!isProfile ? raw.created_at : undefined),
    expiry_date: expiry,
    features: Array.isArray(raw.features) ? raw.features : catalog?.features ?? [],
  };
}

export default ownerSubscriptionService;
