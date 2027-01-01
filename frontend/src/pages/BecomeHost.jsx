import React, { useState, useRef, useEffect } from 'react';
import { checkoutKeyError } from "../utils/checkoutKey";
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2, User, Mail, Phone, Lock, CheckCircle2, ShieldCheck,
  Star, Sparkles, ArrowRight, ArrowLeft, CreditCard, QrCode, Landmark,
  Zap, Award, Check, RefreshCw, ChevronDown, AlertCircle, Search,
  Upload, Camera, X, MapPin
} from 'lucide-react';
import api from '../services/api';
import { AVAILABLE_SUBSCRIPTION_PLANS, ownerSubscriptionService } from '../services/hotelOwner/ownerSubscriptionService';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { uploadImageToCloudinary } from '../utils/cloudinaryUpload';
import { authService, ownerHotelService } from '../services';
import { ENDPOINTS } from '../config/apiEndpoints';
import { useAuth } from '../context/AuthContext';
import { uploadHotelImageWithFallback } from '../utils/cloudinaryUpload';

const MIN_HOTEL_PHOTOS = 5;
const ALLOWED_PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export const COUNTRY_PHONE_CONFIGS = [
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳', digits: 10, placeholder: '98522 26252' },
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸', digits: 10, placeholder: '55512 34567' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧', digits: 10, placeholder: '79111 23456' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪', digits: 9, placeholder: '50123 4567' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦', digits: 9, placeholder: '50123 4567' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦', digits: 10, placeholder: '41612 34567' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺', digits: 9, placeholder: '41234 5678' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬', digits: 8, placeholder: '8123 4567' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪', digits: 10, placeholder: '15123 45678' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷', digits: 9, placeholder: '61234 5678' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', flag: '🇳🇿', digits: 9, placeholder: '21123 4567' },
  { code: 'QA', name: 'Qatar', dialCode: '+974', flag: '🇶🇦', digits: 8, placeholder: '3312 3456' },
  { code: 'KW', name: 'Kuwait', dialCode: '+965', flag: '🇰🇼', digits: 8, placeholder: '5123 4567' },
  { code: 'OM', name: 'Oman', dialCode: '+968', flag: '🇴🇲', digits: 8, placeholder: '9123 4567' },
  { code: 'BH', name: 'Bahrain', dialCode: '+973', flag: '🇧🇭', digits: 8, placeholder: '3912 3456' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾', digits: 10, placeholder: '12345 67890' },
  { code: 'TH', name: 'Thailand', dialCode: '+66', flag: '🇹🇭', digits: 9, placeholder: '81234 5678' },
  { code: 'NP', name: 'Nepal', dialCode: '+977', flag: '🇳🇵', digits: 10, placeholder: '98412 34567' },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩', digits: 10, placeholder: '17123 45678' },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', flag: '🇱🇰', digits: 9, placeholder: '77123 4567' },
];

const formatPhoneWithSpace = (rawVal, maxDigits = 10) => {
  const clean = String(rawVal || '').replace(/\D/g, '').slice(0, maxDigits);
  if (clean.length > 5) {
    return `${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return clean;
};

const planPrices = Object.fromEntries(AVAILABLE_SUBSCRIPTION_PLANS.map(plan => [plan.id, plan.price]));
const SUBSCRIPTION_PLANS = [
  {
    id: 'silver',
    name: 'Silver Starter Plan',
    price: planPrices.silver,
    period: 'year',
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
    price: planPrices.gold,
    period: 'year',
    badge: 'Most Popular',
    badgeColor: 'bg-[#8B63B5] text-white shadow-md shadow-rose-600/30',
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
    price: planPrices.platinum,
    period: 'year',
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

const BecomeHost = () => {
  const navigate = useNavigate();
  const { register, becomeHost, showToast, user } = useAuth();

  const [step, setStep] = useState(1);
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [addressSearchError, setAddressSearchError] = useState('');
  const locationMapRef = useRef(null);
  const locationMapInstanceRef = useRef(null);
  const locationMarkerRef = useRef(null);

  // Step 1: Owner & Property Details
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    alternate_phone: '',
    property_type: 'HOTEL',
    hotel_name: '',
    hotel_description: '',
    total_floors: '',
    total_rooms: '',
    establishment_year: '',
    hotel_contact_number: '',
    hotel_email: '',
    country: 'India',
    state: 'Rajasthan',
    city: 'Udaipur',
    area: '',
    address: '',
    landmark: '',
    pincode: '',
    latitude: '24.5854',
    longitude: '73.7125',
    amenities: [],
    rooms: [
      {
        id: Date.now(),
        room_type: 'DELUXE',
        room_name: '',
        room_description: '',
        num_rooms: '',
        room_size: '',
        bed_type: 'Queen',
        num_beds: 1,
        max_adults: 2,
        max_children: 1,
        extra_bed_available: false,
        facilities: [],
        base_price: '',
        discount: '',
        extra_adult_charge: '',
        extra_child_charge: '',
        extra_bed_charge: '',
      },
    ],
    hotel_photos: {},
    room_photos: {},
    bathroom_photos: {},
    hotel_video: null,
    check_in_time: '',
    check_out_time: '',
    early_check_in: 'NO',
    late_check_out: 'NO',
    check_in_24h: 'NO',
    cancellation_policy: '',
    cancellation_description: '',
    children_allowed: 'YES',
    min_child_age: '',
    max_children: '',
    pets_allowed: 'NO',
    pet_charges: '',
    couples_allowed: 'YES',
    smoking_allowed: 'NO',
    smoking_area: 'NO',
    other_guest_rules: '',
    id_proof_required: 'YES',
    accepted_id_types: [],
    pay_at_hotel: 'NO',
    advance_payment_required: 'NO',
    security_deposit_required: 'NO',
    additional_charges_desc: '',
    account_type: 'SAVINGS',
    branch_name: '',
    pan_holder_name: '',
    pan_number: '',
    pan_document: null,
    gst_registered: 'NO',
    gst_number: '',
    gst_business_name: '',
    gst_certificate: null,
    business_registration_doc: null,
    ownership_proof_doc: null,
    rent_lease_doc: null,
    username: '',
    password: '',
    password_confirm: '',
    // Payout & Settlement Destination
    payout_method: 'BANK_ACCOUNT', // 'BANK_ACCOUNT' | 'UPI'
    account_holder_name: '',
    bank_name: '',
    account_number: '',
    confirm_account_number: '',
    ifsc_code: '',
    upi_id: '',
  });

  useEffect(() => {
    if (step !== 2 || !locationMapRef.current) return;
    if (locationMapInstanceRef.current) {
      const lat = parseFloat(formData.latitude) || 24.5854;
      const lng = parseFloat(formData.longitude) || 73.7125;
      locationMapInstanceRef.current.setView([lat, lng], 14);
      if (locationMarkerRef.current) {
        locationMarkerRef.current.setLatLng([lat, lng]);
      }
      return;
    }
    const lat = parseFloat(formData.latitude) || 24.5854;
    const lng = parseFloat(formData.longitude) || 73.7125;
    const map = L.map(locationMapRef.current).setView([lat, lng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setFormData((prev) => ({
        ...prev,
        latitude: pos.lat.toFixed(6),
        longitude: pos.lng.toFixed(6),
      }));
    });
    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      setFormData((prev) => ({
        ...prev,
        latitude: e.latlng.lat.toFixed(6),
        longitude: e.latlng.lng.toFixed(6),
      }));
    });
    locationMapInstanceRef.current = map;
    locationMarkerRef.current = marker;
    setTimeout(() => {
      if (locationMapInstanceRef.current) {
        locationMapInstanceRef.current.invalidateSize();
      }
    }, 150);
    return () => {
      map.remove();
      locationMapInstanceRef.current = null;
      locationMarkerRef.current = null;
    };
  }, [step]);

  useEffect(() => {
    if (step !== 2 || !locationMapInstanceRef.current || !locationMarkerRef.current) return;
    const lat = parseFloat(formData.latitude);
    const lng = parseFloat(formData.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      locationMapInstanceRef.current.setView([lat, lng], 15);
      locationMarkerRef.current.setLatLng([lat, lng]);
    }
  }, [step, formData.latitude, formData.longitude]);

  useEffect(() => {
    if (step !== 2) return;
    const address = (formData.address || '').trim();
    const area = (formData.area || '').trim();
    const city = (formData.city || '').trim();
    const state = (formData.state || '').trim();
    const country = (formData.country || '').trim();

    const candidates = [
      address ? [address, area, city, state, country] : null,
      address ? [address, city, state, country] : null,
      area ? [area, city, state, country] : null,
      city ? [city, state, country] : null,
      state ? [state, country] : null,
      country ? [country] : null,
    ]
      .filter(Boolean)
      .map((parts) => parts.filter(Boolean).join(', '))
      .filter((q, idx, arr) => q.length > 0 && arr.indexOf(q) === idx);

    if (candidates.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      for (const q of candidates) {
        if (cancelled) return;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`
          );
          const data = await res.json();
          if (!cancelled && Array.isArray(data) && data.length > 0) {
            const lat = parseFloat(data[0].lat).toFixed(6);
            const lng = parseFloat(data[0].lon).toFixed(6);
            setFormData((prev) => ({
              ...prev,
              latitude: lat,
              longitude: lng,
            }));
            return;
          }
        } catch {
          // try next fallback query
        }
      }
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [step, formData.country, formData.state, formData.city, formData.area, formData.address]);

  // Step 2: Subscription & Payment
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'UPI' | 'CARD' | 'NETBANKING'
  const [paymentPaid, setPaymentPaid] = useState(false);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [transactionId, setTransactionId] = useState('');

  // Step 3: Registration Submission & Hotel Photos
  const [submitting, setSubmitting] = useState(false);
  const [hotelPhotos, setHotelPhotos] = useState([]);
  const [photoError, setPhotoError] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [createdHotelId, setCreatedHotelId] = useState(null);
  const hotelPhotosRef = useRef([]);

  // Email Validation State
  const [emailError, setEmailError] = useState('');
  const [checkingEmail, setCheckingEmail] = useState(false);

  // Country & Phone State with space formatting, search and validation
  const [selectedCountry, setSelectedCountry] = useState(COUNTRY_PHONE_CONFIGS[0]); // India (+91)
  const [phoneDigits, setPhoneDigits] = useState('');
  const [formattedPhone, setFormattedPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const countryDropdownRef = useRef(null);
  const phoneInputRef = useRef(null);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target)) {
        setIsCountryDropdownOpen(false);
      }
    };
    if (isCountryDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isCountryDropdownOpen]);

  // Select a country from the searchable list and focus phone input
  const handleSelectCountry = (country) => {
    setSelectedCountry(country);
    setIsCountryDropdownOpen(false);
    setCountrySearch('');
    setHighlightedIndex(0);

    const clean = phoneDigits.slice(0, country.digits);
    const formatted = formatPhoneWithSpace(clean, country.digits);
    setPhoneDigits(clean);
    setFormattedPhone(formatted);

    const finalNumber = country.code === 'IN' ? clean : `${country.dialCode}${clean}`;
    setFormData((prev) => ({ ...prev, phone_number: finalNumber }));

    if (phoneError) {
      setPhoneError('');
    }

    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 50);
  };

  // Filtered country list based on search query (supports '91', '+91', 'india', 'us', etc.)
  const filteredCountries = COUNTRY_PHONE_CONFIGS.filter((c) => {
    const query = countrySearch.trim().toLowerCase().replace('+', '');
    if (!query) return true;
    const dial = c.dialCode.replace('+', '').toLowerCase();
    const name = c.name.toLowerCase();
    const code = c.code.toLowerCase();
    return dial.includes(query) || name.includes(query) || code.includes(query);
  });

  const handleCountrySearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (filteredCountries.length ? (prev + 1) % filteredCountries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (filteredCountries.length ? (prev - 1 + filteredCountries.length) % filteredCountries.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredCountries.length > 0) {
        const target = filteredCountries[highlightedIndex] || filteredCountries[0];
        handleSelectCountry(target);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsCountryDropdownOpen(false);
    }
  };

  const handlePhoneChange = (e) => {
    const inputVal = e.target.value;
    const clean = inputVal.replace(/\D/g, '').slice(0, selectedCountry.digits);
    const formatted = formatPhoneWithSpace(clean, selectedCountry.digits);

    setPhoneDigits(clean);
    setFormattedPhone(formatted);

    const finalNumber = selectedCountry.code === 'IN' ? clean : `${selectedCountry.dialCode}${clean}`;
    setFormData((prev) => ({ ...prev, phone_number: finalNumber }));

    // Do not show error while typing
    if (phoneError) {
      setPhoneError('');
    }
  };

  const handlePhoneBlur = () => {
    // Validation occurs at submit time (handleNextToStep2)
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Step 1 -> Step 2
  const handleNextToStep2 = async (e) => {
    e.preventDefault();
    setPhoneTouched(true);

    if (!formData.first_name || !formData.last_name || !formData.email || !formData.hotel_name) {
      showToast('Please fill out all required personal & hotel property details.', 'error');
      return;
    }

    if (!phoneDigits || phoneDigits.length < selectedCountry.digits) {
      setPhoneError('Invalid number');
      showToast(`Invalid number. Exactly ${selectedCountry.digits} digits are required for ${selectedCountry.name} (${selectedCountry.dialCode}).`, 'error');
      return;
    }

    setEmailError('');
    setPhoneError('');
    setCheckingEmail(true);

    try {
      const emailRes = await authService.checkEmail(formData.email.trim());
      if (emailRes.exists) {
        const msg = 'An account with this email address already exists. Please login or use another email.';
        setEmailError(msg);
        showToast(msg, 'error');
        setCheckingEmail(false);
        return; // DO NOT PROCEED TO STEP 2
      }

      const phoneRes = await authService.checkPhone(formData.phone_number.trim());
      if (phoneRes.exists) {
        const msg = 'An account with this mobile number already exists. Please use another number.';
        setPhoneError(msg);
        showToast(msg, 'error');
        setCheckingEmail(false);
        return; // DO NOT PROCEED TO STEP 2
      }
    } catch (err) {
      console.warn('Check email error fallback:', err);
    } finally {
      setCheckingEmail(false);
    }

    // Auto-generate suggested username from email if not filled
    if (!formData.username) {
      const suggestedUser = formData.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '_') + '_host';
      setFormData((prev) => ({ ...prev, username: suggestedUser }));
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Helper to dynamically load Razorpay checkout script if needed
  const loadRazorpayScript = () => {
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

  // Initiate Real Razorpay Gateway Checkout for Host Subscription (Step 2)
  const handleInitiateRazorpayPayment = async (planToPay = null) => {
    const targetPlan = planToPay || selectedPlan;
    if (!targetPlan) {
      showToast('Please select a membership plan first.', 'error');
      return;
    }

    setPaymentProcessing(true);
    try {
      if (user?.id) {
        const latest = await ownerSubscriptionService.getSubscriptionData();
        if (ownerSubscriptionService.hasScheduledPlan(latest)) {
          setPaymentProcessing(false);
          showToast('You already have a scheduled subscription.', 'warning');
          return;
        }
      }
      // 1. Ensure Razorpay SDK is loaded
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded || !window.Razorpay) {
        setPaymentProcessing(false);
        showToast('Razorpay Checkout SDK could not be loaded. Please check your internet connection.', 'error');
        return;
      }

      // 2. Ensure user is registered/authenticated before calling the subscription order API (Option A)
      const readValidToken = () => {
        const raw = localStorage.getItem('accessToken') || localStorage.getItem('token');
        const cleaned = typeof raw === 'string' ? raw.trim() : '';
        return cleaned && cleaned !== 'null' && cleaned !== 'undefined' ? cleaned : '';
      };

      let accessToken = readValidToken();
      if (!accessToken) {
        const regEmail = (formData.email || formData.hotel_email || '').trim();
        const regPhone = (formData.phone_number || formData.hotel_contact_number || '').trim();
        if (user?.id) {
          const hostRes = await becomeHost({
            first_name: formData.first_name?.trim(),
            last_name: formData.last_name?.trim(),
            phone_number: regPhone,
          });
          if (hostRes?.success === false) {
            setPaymentProcessing(false);
            showToast(hostRes.message || 'Could not convert account to Hotel Owner.', 'error');
            return;
          }
        } else {
          if (!regEmail) {
            setPaymentProcessing(false);
            showToast('Please enter your email address in Basic Details before paying.', 'error');
            return;
          }
          if (!formData.password) {
            setPaymentProcessing(false);
            showToast('Please enter your password in Basic Details before completing registration and payment.', 'error');
            return;
          }
          if (formData.password_confirm && formData.password !== formData.password_confirm) {
            setPaymentProcessing(false);
            showToast('Password and Confirm Password do not match.', 'error');
            return;
          }
          const regRes = await register({
            username: formData.username?.trim() || regEmail.split('@')[0],
            first_name: formData.first_name?.trim(),
            last_name: formData.last_name?.trim(),
            email: regEmail,
            phone_number: regPhone,
            password: formData.password,
            role: 'HOTEL_OWNER',
          });
          if (regRes?.success === false) {
            setPaymentProcessing(false);
            showToast(regRes.message || 'Account registration failed. Please review your details.', 'error');
            return;
          }
        }
        accessToken = readValidToken();
      }

      if (!accessToken) {
        setPaymentProcessing(false);
        showToast('Authentication completed without a valid access token. Please sign in and retry payment.', 'error');
        return;
      }

      // 3. Create order on backend with authenticated JWT header
      const orderRes = await api.post(ENDPOINTS.PAYMENTS.CREATE_HOST_SUBSCRIPTION_ORDER, {
        plan_id: targetPlan.id,
        amount: targetPlan.price
      }, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const { order_id, currency, key_id } = orderRes.data;
      if (!order_id || orderRes.data.success === false) throw new Error('Checkout unavailable.');
      const keyError = checkoutKeyError(key_id, order_id);
      if (keyError) {
        setPaymentProcessing(false);
        showToast(keyError, 'error');
        return;
      }

      const amount = ownerSubscriptionService.getCheckoutAmount(orderRes.data, targetPlan);
      if (amount !== targetPlan.price * 100) throw new Error('The order price has changed. Please review your plan.');
      const options = {
        key: key_id,
        amount: amount,
        currency: currency || 'INR',
        name: 'Book My Room',
        description: `Host Subscription: ${targetPlan.name}`,
        image: '/home-logo.png',
        order_id: order_id,
        prefill: {
          name: `${formData.first_name} ${formData.last_name}`.trim(),
          email: formData.email,
          contact: formData.phone_number,
        },
        notes: {
          plan_id: targetPlan.id,
          plan_name: targetPlan.name,
          hotel_name: formData.hotel_name,
        },
        theme: {
          color: '#e11d48',
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: "UPI / QR / UPI ID",
                instruments: [
                  {
                    method: "upi",
                    flows: ["collect", "intent", "qr"]
                  }
                ]
              }
            },
            sequence: ["block.upi"],
            preferences: {
              show_default_blocks: true
            }
          }
        },
        handler: async function (response) {
          // Verify Payment Signature on server-side
          try {
            setPaymentProcessing(true);
            const verifyRes = await api.post(ENDPOINTS.PAYMENTS.VERIFY_HOST_SUBSCRIPTION, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            const verified = verifyRes.data;
            if (!verified || verified.success === false || verified.verified === false ||
                ['PENDING', 'FAILED', 'REJECTED'].includes(String(verified.status).toUpperCase()) ||
                !(verified.success === true || verified.verified === true || verified.transaction_id || ['PAID','SUCCESS','VERIFIED','CAPTURED'].includes(String(verified.status).toUpperCase()))) {
              throw new Error('Payment has not been confirmed. Check your payment status before retrying.');
            }
            const txnId = verifyRes.data.transaction_id || response.razorpay_payment_id;
            setTransactionId(txnId);
            setPaymentPaid(true);
            showToast(`🎉 Payment of ₹${targetPlan.price.toLocaleString()} Successful! Ref: ${txnId}`, 'success');
            setStep(9);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } catch (verifyErr) {
            console.error('Host payment verification error:', verifyErr);
            const errDetail = verifyErr.response?.data?.message || verifyErr.message || 'Payment verification failed. Please contact support.';
            showToast(errDetail, 'error');
          } finally {
            setPaymentProcessing(false);
          }
        },
        modal: {
          ondismiss: function () {
            setPaymentProcessing(false);
            showToast('Payment window closed. Please complete payment to proceed to Step 3.', 'info');
          }
        }
      };

      const razorpayInstance = new window.Razorpay(options);

      razorpayInstance.on('payment.failed', function (failRes) {
        console.error('Razorpay payment failed:', failRes);
        setPaymentProcessing(false);
        const reason = failRes.error?.description || 'Payment was declined or failed.';
        showToast(`Payment failed: ${reason}. Please try again.`, 'error');
      });

      razorpayInstance.open();
    } catch (err) {
      console.error('Failed to create Razorpay order:', err);
      const errMsg = err.response?.data?.error || 'Failed to initiate Razorpay checkout. Please verify connection.';
      showToast(errMsg, 'error');
      setPaymentProcessing(false);
    }
  };

  // Sync hotelPhotosRef and clean up object URLs on unmount
  useEffect(() => {
    hotelPhotosRef.current = hotelPhotos;
  }, [hotelPhotos]);

  useEffect(() => {
    return () => {
      hotelPhotosRef.current.forEach((item) => {
        if (item?.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  const validateHotelPhotoFile = (file) => {
    if (!file) {
      return 'No image file selected.';
    }
    const ext = file.name && file.name.includes('.')
      ? file.name.split('.').pop().toLowerCase().trim()
      : '';
    const mime = (file.type || '').toLowerCase().trim();
    const isValidExt = ALLOWED_PHOTO_EXTENSIONS.includes(ext);
    const isValidMime = mime ? ALLOWED_PHOTO_MIME_TYPES.includes(mime) : true;

    if (!isValidExt || !isValidMime) {
      return 'Unsupported image format. Please upload JPG, JPEG, PNG, or WEBP photos only.';
    }
    if (file.size === 0) {
      return 'Selected image file is empty.';
    }
    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      return 'Image size exceeds the 10MB upload limit.';
    }
    return '';
  };

  const handleHotelPhotoSelect = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const validNewPhotos = [];
    let firstError = '';

    files.forEach((file) => {
      const err = validateHotelPhotoFile(file);
      if (err) {
        if (!firstError) firstError = err;
        return;
      }
      validNewPhotos.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'ready',
        error: '',
      });
    });

    if (validNewPhotos.length > 0) {
      setHotelPhotos((prev) => {
        const next = [...prev, ...validNewPhotos];
        const validCount = next.filter((p) => p.file && p.status !== 'error').length;
        if (!firstError && validCount >= MIN_HOTEL_PHOTOS) {
          setPhotoError('');
        }
        return next;
      });
    }

    if (firstError) {
      setPhotoError(firstError);
      showToast(firstError, 'error');
    }
  };

  const handleRemoveHotelPhoto = (index) => {
    setHotelPhotos((prev) => {
      const target = prev[index];
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((_, idx) => idx !== index);
      const validCount = next.filter((p) => p.file && p.status !== 'error').length;
      if (validCount < MIN_HOTEL_PHOTOS) {
        setPhotoError('Please upload at least 5 hotel photos to continue.');
      } else {
        setPhotoError('');
      }
      return next;
    });
  };

  const handleReplaceHotelPhoto = (index, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const err = validateHotelPhotoFile(file);
    if (err) {
      setPhotoError(err);
      showToast(err, 'error');
      return;
    }

    setHotelPhotos((prev) => {
      const next = prev.map((item, idx) => {
        if (idx !== index) return item;
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          status: 'ready',
          error: '',
        };
      });
      const validCount = next.filter((p) => p.file && p.status !== 'error').length;
      setPhotoError(validCount < MIN_HOTEL_PHOTOS ? 'Please upload at least 5 hotel photos to continue.' : '');
      return next;
    });
  };

  const validHotelPhotosCount = hotelPhotos.filter((p) => p.file && p.status !== 'error').length;

  // Step 3 -> Complete Registration & Create Hotel
  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    if (!paymentPaid) {
      showToast('Please complete your host subscription plan payment in Step 2 first.', 'error');
      setStep(2);
      return;
    }
    if (validHotelPhotosCount < MIN_HOTEL_PHOTOS) {
      const msg = 'Please upload at least 5 hotel photos to continue.';
      setPhotoError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!formData.username || !formData.password || !formData.password_confirm) {
      showToast('Please set your account username and password.', 'error');
      return;
    }
    if (formData.password !== formData.password_confirm) {
      showToast('Passwords do not match. Please verify.', 'error');
      return;
    }

    // Payout details validation: either Bank Account OR UPI is mandatory
    if (formData.payout_method === 'BANK_ACCOUNT') {
      if (!formData.bank_name || !formData.account_number || !formData.ifsc_code) {
        showToast('Please provide Bank Name, Account Number, and IFSC Code.', 'error');
        return;
      }
      if (!/^\d{9,18}$/.test(String(formData.account_number))) {
        showToast('Bank Account Number must be 9 to 18 digits (numbers only, no spaces or special characters).', 'error');
        return;
      }
      if (formData.confirm_account_number && formData.account_number !== formData.confirm_account_number) {
        showToast('Bank Account numbers do not match. Please verify.', 'error');
        return;
      }
    } else if (formData.payout_method === 'UPI') {
      if (!formData.upi_id || !formData.upi_id.trim()) {
        showToast('Please enter your valid UPI ID.', 'error');
        return;
      }
      const upiRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
      if (!upiRegex.test(formData.upi_id.trim())) {
        showToast('Invalid UPI ID. Please enter a valid UPI ID.', 'error');
        return;
      }
    } else {
      showToast('Please select either Bank Account or UPI for settlements.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let hotelId = createdHotelId;

      if (!hotelId) {
        // 1. Call the dedicated Backend API: POST /api/users/become-host/
        const hostPayload = {
          username: formData.username.trim(),
          email: formData.email.trim(),
          password: formData.password,
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          phone_number: formData.phone_number.trim(),
          payout_method: formData.payout_method,
          account_holder_name: (formData.account_holder_name || `${formData.first_name} ${formData.last_name}`).trim(),
        };

        if (formData.payout_method === 'BANK_ACCOUNT') {
          hostPayload.bank_name = formData.bank_name.trim();
          hostPayload.account_number = formData.account_number.trim();
          hostPayload.ifsc_code = formData.ifsc_code.trim().toUpperCase();
        } else {
          hostPayload.upi_id = formData.upi_id.trim();
        }

        const regResult = await becomeHost(hostPayload);

        if (!regResult.success) {
          setSubmitting(false);
          return;
        }

        // 2. Automatically Create First Hotel Property for New Host (Pending Super Admin Approval)
        if (formData.hotel_name) {
          const createdHotel = await ownerHotelService.createHotel({
            name: formData.hotel_name,
            property_type: formData.property_type || 'HOTEL',
            city: formData.city || 'Udaipur',
            state: formData.state || 'Rajasthan',
            address: formData.address || `${formData.city || 'Udaipur'}, India`,
            description: `Luxury property hosted by ${formData.first_name} ${formData.last_name}. Active Subscription: ${selectedPlan?.name || 'Gold'}.`,
            star_rating: 4,
            status: 'SUBMITTED',
            is_approved: false,
            check_in_time: '12:00 PM',
            check_out_time: '11:00 AM',
            rules: 'Valid Government ID required at check-in.',
            cancellation_policy: 'Free cancellation up to 24 hours before check-in date.',
          });
          hotelId = createdHotel?.id || null;
          if (hotelId) {
            setCreatedHotelId(hotelId);
          }
        }
      }

      // 3. Upload Hotel Photos (minimum 5 valid photos)
      if (hotelId) {
        setUploadingPhotos(true);
        let uploadedCount = 0;
        let failedCount = 0;

        for (let i = 0; i < hotelPhotos.length; i++) {
          const item = hotelPhotos[i];
          if (item.status === 'uploaded') {
            uploadedCount += 1;
            continue;
          }
          if (!item.file || item.status === 'error') {
            continue;
          }

          setHotelPhotos((prev) =>
            prev.map((p, idx) => (idx === i ? { ...p, status: 'uploading', error: '' } : p))
          );

          try {
            await uploadHotelImageWithFallback({
              hotelId,
              file: item.file,
              isPrimary: i === 0,
            });
            uploadedCount += 1;
            setHotelPhotos((prev) =>
              prev.map((p, idx) => (idx === i ? { ...p, status: 'uploaded', error: '' } : p))
            );
          } catch (uploadErr) {
            failedCount += 1;
            const errMsg = uploadErr?.message || 'Photo upload failed.';
            setHotelPhotos((prev) =>
              prev.map((p, idx) => (idx === i ? { ...p, status: 'error', error: errMsg } : p))
            );
          }
        }

        setUploadingPhotos(false);

        if (failedCount > 0 || uploadedCount < MIN_HOTEL_PHOTOS) {
          const msg = failedCount > 0
            ? 'Some hotel photos failed to upload. Please remove or replace failed photos and try again.'
            : 'Please upload at least 5 hotel photos to continue.';
          setPhotoError(msg);
          showToast(msg, 'error');
          setSubmitting(false);
          return;
        }
      }

      showToast(`🎉 Host Account Created! Welcome to GoOnStay Host Portal.`, 'success');
      navigate('/owner/dashboard/properties');
    } catch (err) {
      console.error('Become Host Error:', err);
      showToast(err.response?.data?.error || 'Registration failed. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#eaf3f9] via-[#f1f7fb] to-[#f8fafc] text-slate-900">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Top Header & Progress Stepper */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F4EFFA] border border-[#E4D7F5] text-[#764EA0] text-xs font-black uppercase tracking-wider">
            <Building2 className="w-4 h-4 text-[#8B63B5]" /> Become a Host Onboarding
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
            List Your Hotel & Start Hosting Guests
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-semibold max-w-xl mx-auto">
            Join thousands of luxury hotel owners on GoOnStay. Complete 9 quick steps to activate your host profile and list your property.
          </p>

          {/* Stepper Progress Bar */}
          <div className="pt-6 max-w-5xl mx-auto overflow-x-auto pb-2">
            <div className="relative min-w-[640px] px-4">
              {/* Connecting line aligned with bottom indicator circles */}
              <div className="absolute bottom-3 left-8 right-8 h-1 bg-blue-200/80 rounded-full z-0"></div>
              <div
                className="absolute bottom-3 left-8 h-1 bg-[#A47FD0] rounded-full z-0 transition-all duration-500"
                style={{ width: `calc((100% - 4rem) * ${(step - 1) / 8})` }}
              ></div>

              <div className="grid grid-cols-9 gap-1 relative z-10">
                {[
                  { num: 1, label: 'Basic', Icon: User },
                  { num: 2, label: 'Location', Icon: MapPin },
                  { num: 3, label: 'Amenities', Icon: Sparkles },
                  { num: 4, label: 'Rooms', Icon: Building2 },
                  { num: 5, label: 'Photos', Icon: Camera },
                  { num: 6, label: 'Policies', Icon: ShieldCheck },
                  { num: 7, label: 'Finance', Icon: Landmark },
                  { num: 8, label: 'Plan & Pay', Icon: CreditCard },
                  { num: 9, label: 'Security', Icon: Lock },
                ].map(({ num, label, Icon }) => {
                  const isCompleted = step > num;
                  const isActive = step === num;
                  return (
                    <div key={num} className="flex flex-col items-center gap-2">
                      <Icon
                        className={`w-5 h-5 sm:w-6 sm:h-6 transition-colors ${
                          isActive
                            ? 'text-slate-900 stroke-[2.4]'
                            : 'text-blue-400/75 stroke-[1.75]'
                        }`}
                      />
                      <span
                        className={`text-[10px] sm:text-xs text-center whitespace-nowrap transition-colors ${
                          isActive
                            ? 'font-bold text-slate-900'
                            : 'font-medium text-slate-600'
                        }`}
                      >
                        {label}
                      </span>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                          isCompleted
                            ? 'bg-emerald-300/90 text-emerald-950'
                            : 'bg-slate-200/90 text-slate-500'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : (
                          <span className="w-2 h-0.5 bg-slate-500 rounded-full" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* STEP 1: HOTEL & OWNER INFORMATION */}
        {step === 1 && (
          <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <User className="w-5 h-5 text-[#8B63B5]" /> Step 1: Owner Personal & Hotel Property Info
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Enter your contact information and basic hotel property details to initiate hosting.
              </p>
            </div>

            <form onSubmit={handleNextToStep2} className="space-y-5">
              
              {/* Owner Name Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    First Name <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleInputChange}
                    placeholder="Rajesh"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Last Name <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleInputChange}
                    placeholder="Sharma"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Email & Phone Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Email Address <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    name="email"
                    value={formData.email}
                    onChange={(e) => {
                      handleInputChange(e);
                      if (emailError) setEmailError('');
                    }}
                    placeholder="rajesh.sharma@example.com"
                    className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-xs font-bold outline-none focus:bg-white ${
                      emailError ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20' : 'border-slate-300 focus:border-rose-600'
                    }`}
                  />
                  {emailError && (
                    <div className="mt-1.5 p-2.5 rounded-xl bg-[#F4EFFA] border border-[#E4D7F5] text-rose-800 text-[11px] font-bold space-y-1">
                      <p>⚠️ {emailError}</p>
                      <p className="text-slate-600">
                        Already have an account?{' '}
                        <Link to="/login" className="text-[#8B63B5] underline font-black">
                          Sign In Here
                        </Link>
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Phone Number <span className="text-[#8B63B5]">*</span>
                  </label>

                  <div
                    className={`flex rounded-xl border transition-all shadow-sm relative ${
                      phoneError
                        ? 'border-[#8B63B5] bg-[#F4EFFA]/20 ring-2 ring-[#8B63B5]/20'
                        : 'border-slate-300 bg-slate-50 focus-within:border-rose-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8B63B5]/20'
                    }`}
                  >
                    {/* Compact Country Selector with Searchable Dropdown */}
                    <div className="relative flex items-stretch shrink-0" ref={countryDropdownRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCountryDropdownOpen((prev) => !prev);
                          setCountrySearch('');
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-2.5 bg-slate-100 hover:bg-slate-200/80 transition-colors border-r border-slate-300 text-xs font-black text-slate-800 shrink-0 select-none cursor-pointer rounded-l-[11px]"
                        title={`${selectedCountry.name} (${selectedCountry.dialCode}) - Click to search/change country`}
                      >
                        <span className="text-sm leading-none">{selectedCountry.flag}</span>
                        <span className="text-xs font-black tracking-tight">{selectedCountry.dialCode}</span>
                        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isCountryDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Searchable Dropdown Popover */}
                      {isCountryDropdownOpen && (
                        <div className="absolute top-full left-0 mt-1.5 w-72 max-h-72 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden flex flex-col animate-fade-in">
                          {/* Search Header */}
                          <div className="p-2 border-b border-slate-100 bg-slate-50">
                            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl focus-within:border-[#8B63B5] focus-within:ring-2 focus-within:ring-[#8B63B5]/20">
                              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <input
                                type="text"
                                autoFocus
                                value={countrySearch}
                                onChange={(e) => {
                                  setCountrySearch(e.target.value);
                                  setHighlightedIndex(0);
                                }}
                                onKeyDown={handleCountrySearchKeyDown}
                                placeholder="Search '91', 'India', etc... (Enter to select)"
                                className="w-full text-xs font-bold bg-transparent outline-none text-slate-900 placeholder:text-slate-400"
                              />
                              {countrySearch && (
                                <button
                                  type="button"
                                  onClick={() => setCountrySearch('')}
                                  className="text-slate-400 hover:text-slate-700 text-xs font-black"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Filtered Country Items List */}
                          <div className="overflow-y-auto max-h-56 divide-y divide-slate-100 p-1">
                            {filteredCountries.length > 0 ? (
                              filteredCountries.map((c, idx) => {
                                const isSelected = c.code === selectedCountry.code;
                                const isHighlighted = idx === highlightedIndex;
                                return (
                                  <button
                                    key={c.code}
                                    type="button"
                                    onMouseEnter={() => setHighlightedIndex(idx)}
                                    onClick={() => handleSelectCountry(c)}
                                    className={`w-full px-3 py-2 text-left flex items-center justify-between rounded-lg transition-colors text-xs ${
                                      isSelected
                                        ? 'bg-[#F4EFFA] text-rose-900 font-black'
                                        : isHighlighted
                                        ? 'bg-slate-100 text-slate-900 font-extrabold ring-1 ring-slate-300'
                                        : 'hover:bg-slate-50 text-slate-700 font-semibold'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 truncate">
                                      <span className="text-base">{c.flag}</span>
                                      <span className="truncate">{c.name}</span>
                                      {isHighlighted && (
                                        <span className="text-[10px] bg-[#EAE0F6] text-[#764EA0] font-bold px-1.5 py-0.5 rounded ml-1">
                                          Press Enter ↵
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                      <span className="font-mono text-xs font-bold text-slate-500">{c.dialCode}</span>
                                      {isSelected && <Check className="w-3.5 h-3.5 text-[#8B63B5]" />}
                                    </div>
                                  </button>
                                );
                              })
                            ) : (
                              <div className="p-4 text-center text-xs text-slate-400 font-semibold">
                                No country found for "{countrySearch}"
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Phone Digits Input with Auto-formatting space after 5 digits */}
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      name="phone_number_display"
                      value={formattedPhone}
                      onChange={handlePhoneChange}
                      onBlur={handlePhoneBlur}
                      placeholder={selectedCountry.placeholder || '98522 26252'}
                      className="w-full px-3.5 py-2.5 bg-transparent text-xs font-bold text-slate-900 outline-none placeholder:text-slate-400 rounded-r-[11px]"
                    />
                  </div>

                  {/* Validation Error */}
                  {phoneError && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[#8B63B5] text-[11px] font-bold animate-fade-in">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{phoneError}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Property Category / Type, Name & Destination City */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-3 border-t border-slate-100">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5 flex items-center justify-between">
                    <span>Property Type <span className="text-[#8B63B5]">*</span></span>
                  </label>
                  <select
                    name="property_type"
                    value={formData.property_type}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-[#F4EFFA]/50 border border-rose-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white cursor-pointer"
                  >
                    <option value="HOTEL">🏨 Hotel</option>
                    <option value="VILLA">🏡 Private Villa (Luxury / Pool)</option>
                    <option value="HOMESTAY">🏠 Homestay (Heritage / Cozy)</option>
                    <option value="RESORT">🏖️ Resort & Spa</option>
                    <option value="APARTMENT">🏢 Apartment / Vacation Home</option>
                    <option value="GUEST_HOUSE">🏡 Guest House / B&B</option>
                    <option value="BOUTIQUE_HOTEL">🌟 Boutique Hotel</option>
                  </select>
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    {formData.property_type === 'VILLA'
                      ? 'Villa Name'
                      : formData.property_type === 'HOMESTAY'
                      ? 'Homestay Name'
                      : formData.property_type === 'RESORT'
                      ? 'Resort Name'
                      : 'Hotel Name'} <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    name="hotel_name"
                    value={formData.hotel_name}
                    onChange={handleInputChange}
                    placeholder={
                      formData.property_type === 'VILLA'
                        ? 'The Palm Serenity Private Pool Villa'
                        : formData.property_type === 'HOMESTAY'
                        ? 'Lakeview Heritage Homestay'
                        : 'Royal Heritage Palace & Resort'
                    }
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Destination City <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    placeholder="Enter city (e.g. Udaipur, Mumbai, Goa)..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Hotel Description */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                  Hotel Description <span className="text-[#8B63B5]">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  name="hotel_description"
                  value={formData.hotel_description}
                  onChange={handleInputChange}
                  placeholder="Describe your property, key highlights, and guest experience..."
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white resize-y"
                />
              </div>

              {/* Floors, Rooms & Establishment Year */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Total Floors <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100}
                    name="total_floors"
                    value={formData.total_floors}
                    onChange={handleInputChange}
                    placeholder="e.g. 4"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Total Rooms <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={1000}
                    name="total_rooms"
                    value={formData.total_rooms}
                    onChange={handleInputChange}
                    placeholder="e.g. 24"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Establishment Year <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1900}
                    max={new Date().getFullYear()}
                    name="establishment_year"
                    value={formData.establishment_year}
                    onChange={handleInputChange}
                    placeholder="e.g. 2018"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Hotel Contact Number & Hotel Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Hotel Contact Number <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    name="hotel_contact_number"
                    value={formData.hotel_contact_number}
                    onChange={handleInputChange}
                    placeholder="0294-2412345 or 9876543210"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Hotel Email <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    name="hotel_email"
                    value={formData.hotel_email}
                    onChange={handleInputChange}
                    placeholder="reservations@royalpalace.com"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Password & Confirm Grid (moved to Basic Details for Option A: Register Before Payment) */}
              {!user?.id && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                      Account Password <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="••••••••••••"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                      Confirm Password <span className="text-[#8B63B5]">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      name="password_confirm"
                      value={formData.password_confirm}
                      onChange={handleInputChange}
                      placeholder="Re-enter password"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              {/* Submit Step 1 Button */}
              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={checkingEmail}
                  className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
                >
                  {checkingEmail ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying Email Availability...</span>
                    </>
                  ) : (
                    <>
                      <span>Proceed to Select Subscription Plan</span>
                      <ArrowRight className="w-4 h-4 stroke-[3]" />
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        )}

        {/* STEP 2: SUBSCRIPTION PLAN & PAYMENT */}
        {step === 2 && (
          <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#8B63B5]" /> Step 2: Property Location & Map Coordinates
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Enter your property&apos;s complete address and pin the exact coordinates.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!formData.country || !formData.state || !formData.city || !formData.area.trim() || !formData.address.trim() || !/^\d{6}$/.test(String(formData.pincode || '').trim())) {
                  showToast('Please complete all required location fields and enter a valid 6-digit pincode.', 'error');
                  return;
                }
                setStep(3);
              }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Country <span className="text-[#8B63B5]">*</span>
                  </label>
                  <select
                    required
                    name="country"
                    value={formData.country}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  >
                    <option value="India">India</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    State <span className="text-[#8B63B5]">*</span>
                  </label>
                  <select
                    required
                    name="state"
                    value={formData.state}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  >
                    <option value="Rajasthan">Rajasthan</option>
                    <option value="Gujarat">Gujarat</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Goa">Goa</option>
                    <option value="Delhi">Delhi</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Kerala">Kerala</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    City <span className="text-[#8B63B5]">*</span>
                  </label>
                  <select
                    required
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  >
                    {(
                      {
                        Rajasthan: ['Udaipur', 'Jaipur', 'Jodhpur', 'Jaisalmer', 'Mount Abu'],
                        Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Dwarka'],
                        Maharashtra: ['Mumbai', 'Pune', 'Lonavala', 'Mahabaleshwar', 'Nashik'],
                        Goa: ['North Goa', 'South Goa', 'Panaji', 'Calangute'],
                        Delhi: ['New Delhi', 'South Delhi', 'Connaught Place'],
                        Karnataka: ['Bengaluru', 'Mysuru', 'Coorg', 'Hampi'],
                        Kerala: ['Kochi', 'Munnar', 'Alleppey', 'Thiruvananthapuram'],
                      }[formData.state] || ['Udaipur']
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Area / Locality <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    name="area"
                    value={formData.area}
                    onChange={handleInputChange}
                    placeholder="e.g. Pichola Lake Area, Navrangpura"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Pincode <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    name="pincode"
                    value={formData.pincode}
                    onChange={handleInputChange}
                    placeholder="e.g. 313001"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="relative">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                  Full Property Address <span className="text-[#8B63B5]">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  name="address"
                  value={formData.address}
                  onChange={async (e) => {
                    handleInputChange(e);
                    const q = e.target.value.trim();
                    setAddressSearchError('');
                    if (q.length < 4) {
                      setAddressSuggestions([]);
                      return;
                    }
                    try {
                      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5`);
                      const data = await res.json();
                      if (Array.isArray(data) && data.length > 0) {
                        setAddressSuggestions(data);
                      } else {
                        setAddressSuggestions([]);
                        setAddressSearchError('No matching address found. Try adding city or landmark.');
                      }
                    } catch {
                      setAddressSuggestions([]);
                    }
                  }}
                  placeholder="Type address e.g. Uttamnagar Road, Nikol, Ahmedabad"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                />
                {addressSearchError && (
                  <p className="text-[11px] font-bold text-amber-700 mt-1">{addressSearchError}</p>
                )}
                {addressSuggestions.length > 0 && (
                  <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                    {addressSuggestions.map((item) => (
                      <button
                        key={item.place_id}
                        type="button"
                        onClick={() => {
                          const lat = parseFloat(item.lat).toFixed(6);
                          const lng = parseFloat(item.lon).toFixed(6);
                          setFormData((prev) => ({
                            ...prev,
                            address: item.display_name,
                            latitude: lat,
                            longitude: lng,
                          }));
                          setAddressSuggestions([]);
                          setAddressSearchError('');
                          if (locationMapInstanceRef.current && locationMarkerRef.current) {
                            locationMapInstanceRef.current.setView([parseFloat(lat), parseFloat(lng)], 16);
                            locationMarkerRef.current.setLatLng([parseFloat(lat), parseFloat(lng)]);
                          }
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#764EA0] border-b border-slate-100 last:border-b-0 cursor-pointer"
                      >
                        {item.display_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800">
                  Pin Exact Hotel Location on Map (Drag Marker or Click Map)
                </label>
                <div ref={locationMapRef} className="w-full h-56 rounded-2xl border border-slate-200 z-10 overflow-hidden" />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                  Nearby Landmark <span className="text-slate-400 font-semibold normal-case">(Optional)</span>
                </label>
                <input
                  type="text"
                  name="landmark"
                  value={formData.landmark}
                  onChange={handleInputChange}
                  placeholder="e.g. Near City Palace Gate"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Latitude <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    readOnly
                    name="latitude"
                    value={formData.latitude}
                    placeholder="24.5854"
                    className="w-full px-4 py-2.5 bg-slate-100 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-600 outline-none cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                    Longitude <span className="text-[#8B63B5]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    readOnly
                    name="longitude"
                    value={formData.longitude}
                    placeholder="73.7125"
                    className="w-full px-4 py-2.5 bg-slate-100 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-600 outline-none cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="submit"
                  className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
                >
                  <span>Save & Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </form>
          </div>
        )}

        {step === 3 && (
          <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
            <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#8B63B5]" /> Step 3: Property Amenities
                </h2>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  Select all facilities and services available at your property.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#F4EFFA] text-[#8B63B5] text-xs font-black self-start sm:self-auto">
                {formData.amenities.length} Selected
              </span>
            </div>

            <div className="space-y-6">
              {[
                {
                  title: 'General Amenities',
                  items: ['Free Wi-Fi', 'Air Conditioning', 'Lift / Elevator', 'Power Backup', '24-Hour Front Desk', 'Housekeeping', 'Room Service', 'Laundry Service'],
                },
                {
                  title: 'Food & Dining',
                  items: ['Restaurant', 'Complimentary Breakfast', 'Room Dining', 'Cafe', 'Bar', 'Kitchen'],
                },
                {
                  title: 'Parking & Transport',
                  items: ['Free Parking', 'Paid Parking', 'Valet Parking', 'Airport Transfers', 'Car Rental'],
                },
                {
                  title: 'Recreation & Wellness',
                  items: ['Swimming Pool', 'Gym / Fitness Centre', 'Spa', 'Indoor Games', 'Outdoor Activities', 'Garden'],
                },
                {
                  title: 'Safety & Security',
                  items: ['CCTV Surveillance', '24-Hour Security', 'Fire Extinguishers', 'Smoke Detectors', 'First Aid Kit', 'Emergency Exit'],
                },
                {
                  title: 'Business Facilities',
                  items: ['Conference Room', 'Meeting Room', 'Business Centre', 'Banquet Hall'],
                },
                {
                  title: 'Accessibility',
                  items: ['Wheelchair Access', 'Accessible Washroom', 'Accessible Parking'],
                },
                {
                  title: 'Family Facilities',
                  items: ['Kids Play Area', 'Family Rooms', "Children's Activities"],
                },
              ].map((cat) => (
                <div key={cat.title} className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">{cat.title}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {cat.items.map((item) => {
                      const isSelected = formData.amenities.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({
                              ...prev,
                              amenities: isSelected
                                ? prev.amenities.filter((a) => a !== item)
                                : [...prev.amenities, item],
                            }));
                          }}
                          className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'border-[#8B63B5] bg-[#F4EFFA] text-[#764EA0] shadow-xs'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                              isSelected ? 'bg-[#8B63B5] border-[#8B63B5] text-white' : 'bg-white border-slate-300'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span className="truncate">{item}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
              >
                <span>Save & Continue</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
            <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#8B63B5]" /> Step 4: Room Categories & Pricing
                </h2>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  Configure room categories, inventory, facilities, and nightly pricing.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    rooms: [
                      ...prev.rooms,
                      {
                        id: Date.now() + Math.random(),
                        room_type: 'STANDARD',
                        room_name: '',
                        room_description: '',
                        num_rooms: '',
                        room_size: '',
                        bed_type: 'Queen',
                        num_beds: 1,
                        max_adults: 2,
                        max_children: 1,
                        extra_bed_available: false,
                        facilities: [],
                        base_price: '',
                        discount: '',
                        extra_adult_charge: '',
                        extra_child_charge: '',
                        extra_bed_charge: '',
                      },
                    ],
                  }))
                }
                className="px-4 py-2 rounded-xl bg-[#F4EFFA] hover:bg-[#EAE0F5] text-[#8B63B5] border border-[#E4D7F5] text-xs font-black cursor-pointer shrink-0"
              >
                + Add Room Category
              </button>
            </div>

            {(() => {
              const declaredTotal = Number(formData.total_rooms) || 0;
              const sumRooms = formData.rooms.reduce((acc, r) => acc + (Number(r.num_rooms) || 0), 0);
              const mismatch = declaredTotal > 0 && sumRooms !== declaredTotal;
              return (
                <div className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${mismatch ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                  <span>Category Inventory Total: {sumRooms} rooms</span>
                  {declaredTotal > 0 && <span>Declared Hotel Total: {declaredTotal} rooms</span>}
                </div>
              );
            })()}

            <div className="space-y-6">
              {formData.rooms.map((room, idx) => {
                const base = Number(room.base_price) || 0;
                const disc = Number(room.discount) || 0;
                const finalPrice = Math.max(0, base - disc);
                const updateRoom = (patch) => {
                  setFormData((prev) => ({
                    ...prev,
                    rooms: prev.rooms.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
                  }));
                };
                return (
                  <div key={room.id || idx} className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <h3 className="text-sm font-black text-slate-900">Room Category #{idx + 1}</h3>
                      {formData.rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Remove this room category?')) {
                              setFormData((prev) => ({
                                ...prev,
                                rooms: prev.rooms.filter((_, i) => i !== idx),
                              }));
                            }
                          }}
                          className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Room Type *</label>
                        <select
                          value={room.room_type}
                          onChange={(e) => updateRoom({ room_type: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        >
                          <option value="STANDARD">Standard</option>
                          <option value="DELUXE">Deluxe</option>
                          <option value="PREMIUM">Premium</option>
                          <option value="SUITE">Suite</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Room Name *</label>
                        <input
                          type="text"
                          value={room.room_name}
                          onChange={(e) => updateRoom({ room_name: e.target.value })}
                          placeholder="e.g. Deluxe King Room"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Number of Rooms *</label>
                        <input
                          type="number"
                          min={1}
                          value={room.num_rooms}
                          onChange={(e) => updateRoom({ num_rooms: e.target.value })}
                          placeholder="e.g. 10"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Room Description *</label>
                      <textarea
                        rows={2}
                        value={room.room_description}
                        onChange={(e) => updateRoom({ room_description: e.target.value })}
                        placeholder="Describe room view, comfort, and layout..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Size (sq. ft.) *</label>
                        <input
                          type="number"
                          min={50}
                          value={room.room_size}
                          onChange={(e) => updateRoom({ room_size: e.target.value })}
                          placeholder="280"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Bed Type *</label>
                        <select
                          value={room.bed_type}
                          onChange={(e) => updateRoom({ bed_type: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        >
                          <option value="Single">Single</option>
                          <option value="Double">Double</option>
                          <option value="Queen">Queen</option>
                          <option value="King">King</option>
                          <option value="Twin">Twin</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Beds *</label>
                        <input
                          type="number"
                          min={1}
                          value={room.num_beds}
                          onChange={(e) => updateRoom({ num_beds: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Max Adults *</label>
                        <input
                          type="number"
                          min={1}
                          value={room.max_adults}
                          onChange={(e) => updateRoom({ max_adults: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Max Children</label>
                        <input
                          type="number"
                          min={0}
                          value={room.max_children}
                          onChange={(e) => updateRoom({ max_children: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-[11px] font-black uppercase text-slate-700">Extra Bed Available:</label>
                      <select
                        value={room.extra_bed_available ? 'YES' : 'NO'}
                        onChange={(e) => updateRoom({ extra_bed_available: e.target.value === 'YES' })}
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      >
                        <option value="NO">No</option>
                        <option value="YES">Yes</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1.5">Room Facilities</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          'Air Conditioning', 'Television', 'Free Wi-Fi', 'Attached Bathroom',
                          'Balcony', 'Wardrobe', 'Mini Fridge', 'Work Desk',
                          'Electric Kettle', 'Room Heater', 'Telephone', 'Hair Dryer',
                        ].map((fac) => {
                          const checked = room.facilities.includes(fac);
                          return (
                            <label key={fac} className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  updateRoom({
                                    facilities: checked
                                      ? room.facilities.filter((f) => f !== fac)
                                      : [...room.facilities, fac],
                                  })
                                }
                                className="rounded accent-[#8B63B5]"
                              />
                              <span className="truncate">{fac}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Base Price / Night (₹) *</label>
                        <input
                          type="number"
                          min={1}
                          value={room.base_price}
                          onChange={(e) => updateRoom({ base_price: e.target.value })}
                          placeholder="2500"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Discount (₹ Optional)</label>
                        <input
                          type="number"
                          min={0}
                          value={room.discount}
                          onChange={(e) => updateRoom({ discount: e.target.value })}
                          placeholder="0"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Final Price (₹)</label>
                        <div className="w-full px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-black text-emerald-700">
                          ₹{finalPrice.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Extra Adult Charge (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={room.extra_adult_charge}
                          onChange={(e) => updateRoom({ extra_adult_charge: e.target.value })}
                          placeholder="Optional"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Extra Child Charge (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={room.extra_child_charge}
                          onChange={(e) => updateRoom({ extra_child_charge: e.target.value })}
                          placeholder="Optional"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Extra Bed Charge (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={room.extra_bed_charge}
                          onChange={(e) => updateRoom({ extra_bed_charge: e.target.value })}
                          placeholder="Optional"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => {
                  const invalid = formData.rooms.some((r) => !r.room_name.trim() || !(Number(r.num_rooms) > 0) || !(Number(r.base_price) > 0));
                  if (invalid) {
                    showToast('Please enter Room Name, valid Number of Rooms, and Base Price for all room categories.', 'error');
                    return;
                  }
                  const declaredTotal = Number(formData.total_rooms) || 0;
                  const sumRooms = formData.rooms.reduce((acc, r) => acc + (Number(r.num_rooms) || 0), 0);
                  if (declaredTotal > 0 && sumRooms !== declaredTotal) {
                    showToast(`Total category rooms (${sumRooms}) must match Total Rooms (${declaredTotal}) from Basic Info.`, 'error');
                    return;
                  }
                  setStep(5);
                }}
                className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
              >
                <span>Save & Continue</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
          </div>
        )}

        {step === 5 && (() => {
          const HOTEL_PHOTO_CATS = [
            'Hotel Exterior',
            'Hotel Entrance',
            'Reception / Lobby',
            'Restaurant / Dining Area',
            'Swimming Pool',
            'Gym / Fitness Area',
            'Garden / Outdoor Area',
            'Other Hotel Facilities',
          ];
          const totalHotelPhotos = HOTEL_PHOTO_CATS.reduce(
            (sum, cat) => sum + ((formData.hotel_photos?.[cat] || []).length),
            0
          );

          const handleUploadFiles = async (files, onSuccess) => {
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
            const list = Array.from(files || []);
            for (const file of list) {
              if (!validTypes.includes(file.type)) {
                showToast(`Unsupported format for ${file.name}. Use JPG, JPEG, PNG, or WEBP.`, 'error');
                continue;
              }
              try {
                const res = await uploadImageToCloudinary(file, { category: 'hotels' });
                const url = typeof res === 'string' ? res : res?.secure_url || res?.url;
                if (url) onSuccess({ url, name: file.name });
              } catch (err) {
                console.warn('Cloudinary upload unavailable, using local file preview:', err);
                const localUrl = URL.createObjectURL(file);
                onSuccess({ url: localUrl, file, name: file.name, isLocal: true });
              }
            }
          };

          return (
            <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
              <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-[#8B63B5]" /> Step 5: Photos &amp; Videos
                  </h2>
                  <p className="text-xs text-slate-500 font-semibold mt-1">
                    Upload at least 5 hotel photos (mandatory). Room/bathroom photos and video are optional.
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-black self-start sm:self-auto ${totalHotelPhotos >= 5 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                  {totalHotelPhotos}/5 Hotel Photos
                </span>
              </div>

              {/* 1. Hotel Photos */}
              <div className="space-y-4">
                <h3 className="text-sm font-black text-slate-900">1. Hotel Photos (Minimum 5 Required)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {HOTEL_PHOTO_CATS.map((cat) => {
                    const imgs = formData.hotel_photos?.[cat] || [];
                    return (
                      <div key={cat} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-800">{cat}</span>
                          <label className="px-3 py-1.5 rounded-xl bg-[#F4EFFA] hover:bg-[#EAE0F5] text-[#8B63B5] text-[11px] font-black cursor-pointer">
                            + Browse
                            <input
                              type="file"
                              multiple
                              accept=".jpg,.jpeg,.png,.webp"
                              className="hidden"
                              onChange={(e) => {
                                handleUploadFiles(e.target.files, (item) => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    hotel_photos: {
                                      ...prev.hotel_photos,
                                      [cat]: [...(prev.hotel_photos?.[cat] || []), item],
                                    },
                                  }));
                                });
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                        {imgs.length > 0 && (
                          <div className="grid grid-cols-3 gap-2">
                            {imgs.map((img, i) => (
                              <div key={img.url + i} className="relative rounded-xl overflow-hidden border border-slate-200 h-20 bg-white">
                                <img src={img.url} alt={cat} className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      hotel_photos: {
                                        ...prev.hotel_photos,
                                        [cat]: (prev.hotel_photos?.[cat] || []).filter((_, idx) => idx !== i),
                                      },
                                    }))
                                  }
                                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/75 text-white flex items-center justify-center text-[10px] cursor-pointer"
                                  title="Remove"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Room Category & Bathroom Photos */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-black text-slate-900">2. Room Category &amp; Bathroom Photos</h3>
                <div className="space-y-3">
                  {formData.rooms.map((room, rIdx) => {
                    const rKey = String(room.id || rIdx);
                    const rImgs = formData.room_photos?.[rKey] || [];
                    const bImgs = formData.bathroom_photos?.[rKey] || [];
                    return (
                      <div key={rKey} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
                        <div className="text-xs font-black text-slate-900">
                          {room.room_name || `Room Category #${rIdx + 1}`} ({room.room_type})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-700">Room Photos ({rImgs.length})</span>
                              <label className="text-[11px] font-black text-[#8B63B5] cursor-pointer">
                                + Upload
                                <input
                                  type="file"
                                  multiple
                                  accept=".jpg,.jpeg,.png,.webp"
                                  className="hidden"
                                  onChange={(e) => {
                                    handleUploadFiles(e.target.files, (item) => {
                                      setFormData((prev) => ({
                                        ...prev,
                                        room_photos: {
                                          ...prev.room_photos,
                                          [rKey]: [...(prev.room_photos?.[rKey] || []), item],
                                        },
                                      }));
                                    });
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                            {rImgs.length > 0 && (
                              <div className="grid grid-cols-3 gap-1.5">
                                {rImgs.map((img, i) => (
                                  <div key={img.url + i} className="relative rounded-lg overflow-hidden h-16 border border-slate-200">
                                    <img src={img.url} alt="Room" className="w-full h-full object-cover" />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          room_photos: {
                                            ...prev.room_photos,
                                            [rKey]: (prev.room_photos?.[rKey] || []).filter((_, idx) => idx !== i),
                                          },
                                        }))
                                      }
                                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/75 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-700">Bathroom Photos ({bImgs.length})</span>
                              <label className="text-[11px] font-black text-[#8B63B5] cursor-pointer">
                                + Upload
                                <input
                                  type="file"
                                  multiple
                                  accept=".jpg,.jpeg,.png,.webp"
                                  className="hidden"
                                  onChange={(e) => {
                                    handleUploadFiles(e.target.files, (item) => {
                                      setFormData((prev) => ({
                                        ...prev,
                                        bathroom_photos: {
                                          ...prev.bathroom_photos,
                                          [rKey]: [...(prev.bathroom_photos?.[rKey] || []), item],
                                        },
                                      }));
                                    });
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                            {bImgs.length > 0 && (
                              <div className="grid grid-cols-3 gap-1.5">
                                {bImgs.map((img, i) => (
                                  <div key={img.url + i} className="relative rounded-lg overflow-hidden h-16 border border-slate-200">
                                    <img src={img.url} alt="Bathroom" className="w-full h-full object-cover" />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          bathroom_photos: {
                                            ...prev.bathroom_photos,
                                            [rKey]: (prev.bathroom_photos?.[rKey] || []).filter((_, idx) => idx !== i),
                                          },
                                        }))
                                      }
                                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/75 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Hotel Video (Optional) */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-black text-slate-900">
                  3. Hotel Video <span className="text-slate-400 font-semibold text-xs">(Optional)</span>
                </h3>
                <div className="p-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-600">
                    {formData.hotel_video ? `Selected: ${formData.hotel_video.name}` : 'Upload a walkthrough video (MP4/WEBM, optional).'}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-100">
                      {formData.hotel_video ? 'Replace Video' : 'Browse Video'}
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setFormData((prev) => ({
                              ...prev,
                              hotel_video: { url: URL.createObjectURL(file), name: file.name },
                            }));
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {formData.hotel_video && (
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, hotel_video: null }))}
                        className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (totalHotelPhotos < 5) {
                      showToast('Please upload at least 5 hotel photos to continue.', 'error');
                      return;
                    }
                    setStep(6);
                  }}
                  className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
                >
                  <span>Save &amp; Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </div>
          );
        })()}

        {step === 6 && (
          <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#8B63B5]" /> Step 6: Property Policies &amp; Rules
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Configure check-in/check-out timings, cancellation policy, guest rules, and ID requirements.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!formData.check_in_time || !formData.check_out_time || !formData.cancellation_policy) {
                  showToast('Please select Check-in Time, Check-out Time, and Cancellation Policy.', 'error');
                  return;
                }
                setStep(7);
              }}
              className="space-y-6"
            >
              {/* 1. Check-in & Check-out */}
              <div className="space-y-3">
                <h3 className="text-sm font-black text-slate-900">1. Check-in &amp; Check-out Policies</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-black uppercase text-slate-700 mb-1">Check-in Time *</label>
                    <input
                      type="time"
                      required
                      name="check_in_time"
                      value={formData.check_in_time}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black uppercase text-slate-700 mb-1">Check-out Time *</label>
                    <input
                      type="time"
                      required
                      name="check_out_time"
                      value={formData.check_out_time}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5] focus:bg-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { name: 'early_check_in', label: 'Early Check-in Allowed' },
                    { name: 'late_check_out', label: 'Late Check-out Allowed' },
                    { name: 'check_in_24h', label: '24-Hour Check-in' },
                  ].map((f) => (
                    <div key={f.name}>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">{f.label}</label>
                      <select
                        name={f.name}
                        value={formData[f.name]}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      >
                        <option value="YES">Yes</option>
                        <option value="NO">No</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Cancellation Policy */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-black text-slate-900">2. Cancellation Policy</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-black uppercase text-slate-700 mb-1">Policy Type *</label>
                    <select
                      required
                      name="cancellation_policy"
                      value={formData.cancellation_policy}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                    >
                      <option value="">Select Cancellation Policy</option>
                      <option value="FREE_CANCELLATION">Free Cancellation</option>
                      <option value="PARTIAL_REFUND">Partial Refund</option>
                      <option value="NON_REFUNDABLE">Non-Refundable</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-black uppercase text-slate-700 mb-1">Policy Description</label>
                    <input
                      type="text"
                      name="cancellation_description"
                      value={formData.cancellation_description}
                      onChange={handleInputChange}
                      placeholder="Explain cancellation terms for guests..."
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Guest Policies */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-black text-slate-900">3. Guest Policies</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { name: 'children_allowed', label: 'Children Allowed' },
                    { name: 'pets_allowed', label: 'Pets Allowed' },
                    { name: 'couples_allowed', label: 'Couples Allowed' },
                    { name: 'smoking_allowed', label: 'Smoking Allowed' },
                  ].map((f) => (
                    <div key={f.name}>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">{f.label}</label>
                      <select
                        name={f.name}
                        value={formData[f.name]}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      >
                        <option value="YES">Yes</option>
                        <option value="NO">No</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="submit"
                  className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
                >
                  <span>Save &amp; Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </form>
          </div>
        )}

        {step === 7 && (() => {
          const uploadDoc = async (file, fieldName) => {
            if (!file) return;
            try {
              const res = await uploadImageToCloudinary(file, { category: 'documents' });
              const url = typeof res === 'string' ? res : res?.secure_url || res?.url;
              if (url) {
                setFormData((prev) => ({ ...prev, [fieldName]: { url, name: file.name } }));
              }
            } catch {
              showToast(`Failed to upload ${file.name}.`, 'error');
            }
          };

          return (
            <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <Landmark className="w-5 h-5 text-[#8B63B5]" /> Step 7: Finance &amp; Legal Verification
                </h2>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  Provide bank account, PAN, GST (if applicable), and legal verification documents.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!formData.account_holder_name.trim() || !formData.bank_name.trim() || !formData.account_number.trim() || !formData.ifsc_code.trim() || !formData.branch_name.trim()) {
                    showToast('Please fill out all required bank account details.', 'error');
                    return;
                  }
                  if (!/^\d{9,18}$/.test(String(formData.account_number))) {
                    showToast('Bank Account Number must be 9 to 18 digits (numbers only, no spaces or special characters).', 'error');
                    return;
                  }
                  if (formData.account_number !== formData.confirm_account_number) {
                    showToast('Account Number and Confirm Account Number must match.', 'error');
                    return;
                  }
                  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(formData.ifsc_code.trim().toUpperCase())) {
                    showToast('Please enter a valid 11-character IFSC code (e.g. SBIN0001234).', 'error');
                    return;
                  }
                  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(formData.pan_number.trim().toUpperCase())) {
                    showToast('Please enter a valid 10-character PAN number (e.g. ABCDE1234F).', 'error');
                    return;
                  }
                  if (formData.gst_registered === 'YES' && !/^[A-Z0-9]{15}$/.test(formData.gst_number.trim().toUpperCase())) {
                    showToast('Please enter a valid 15-character GSTIN.', 'error');
                    return;
                  }
                  setStep(8);
                }}
                className="space-y-6"
              >
                {/* 1. Bank Account Details */}
                <div className="space-y-3">
                  <h3 className="text-sm font-black text-slate-900">1. Bank Account Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Account Type *</label>
                      <select
                        name="account_type"
                        value={formData.account_type}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      >
                        <option value="SAVINGS">Savings Account</option>
                        <option value="CURRENT">Current Account</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Account Holder Name *</label>
                      <input
                        type="text"
                        required
                        name="account_holder_name"
                        value={formData.account_holder_name}
                        onChange={handleInputChange}
                        placeholder="As per bank passbook"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Bank Name *</label>
                      <input
                        type="text"
                        required
                        name="bank_name"
                        value={formData.bank_name}
                        onChange={handleInputChange}
                        placeholder="e.g. HDFC Bank"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Account Number *</label>
                      <input
                        type="password"
                        required
                        name="account_number"
                        value={formData.account_number}
                        onChange={handleInputChange}
                        placeholder="Enter account number"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Confirm Account Number *</label>
                      <input
                        type="text"
                        required
                        name="confirm_account_number"
                        value={formData.confirm_account_number}
                        onChange={handleInputChange}
                        placeholder="Re-enter account number"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">IFSC Code *</label>
                      <input
                        type="text"
                        required
                        name="ifsc_code"
                        value={formData.ifsc_code}
                        onChange={handleInputChange}
                        placeholder="e.g. HDFC0001234"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold uppercase outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">Branch Name *</label>
                      <input
                        type="text"
                        required
                        name="branch_name"
                        value={formData.branch_name}
                        onChange={handleInputChange}
                        placeholder="e.g. Navrangpura Branch"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. PAN Details */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-sm font-black text-slate-900">2. PAN Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">PAN Holder Name *</label>
                      <input
                        type="text"
                        required
                        name="pan_holder_name"
                        value={formData.pan_holder_name}
                        onChange={handleInputChange}
                        placeholder="Name on PAN Card"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">PAN Number *</label>
                      <input
                        type="text"
                        required
                        maxLength={10}
                        name="pan_number"
                        value={formData.pan_number}
                        onChange={handleInputChange}
                        placeholder="e.g. ABCDE1234F"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold uppercase outline-none focus:border-[#8B63B5]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. GST Details */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-900">3. GST Details</h3>
                    <select
                      name="gst_registered"
                      value={formData.gst_registered}
                      onChange={handleInputChange}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                    >
                      <option value="NO">Not GST Registered</option>
                      <option value="YES">GST Registered</option>
                    </select>
                  </div>
                  {formData.gst_registered === 'YES' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">GST Number *</label>
                        <input
                          type="text"
                          required
                          maxLength={15}
                          name="gst_number"
                          value={formData.gst_number}
                          onChange={handleInputChange}
                          placeholder="15-digit GSTIN"
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold uppercase outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-black uppercase text-slate-700 mb-1">GST Business Name *</label>
                        <input
                          type="text"
                          required
                          name="gst_business_name"
                          value={formData.gst_business_name}
                          onChange={handleInputChange}
                          placeholder="Registered legal business name"
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-[#8B63B5]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Document Uploads */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-sm font-black text-slate-900">4. Legal Document Uploads</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { key: 'pan_document', label: 'PAN Card Document' },
                      ...(formData.gst_registered === 'YES' ? [{ key: 'gst_certificate', label: 'GST Certificate' }] : []),
                      { key: 'business_registration_doc', label: 'Business Registration (Optional)' },
                      { key: 'ownership_proof_doc', label: 'Property Ownership Proof' },
                      { key: 'rent_lease_doc', label: 'Rent / Lease Agreement (Optional)' },
                    ].map((doc) => (
                      <div key={doc.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 truncate">{doc.label}</div>
                          {formData[doc.key]?.name && (
                            <div className="text-[10px] font-semibold text-emerald-700 truncate">{formData[doc.key].name}</div>
                          )}
                        </div>
                        <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                          {formData[doc.key] ? 'Replace' : 'Upload'}
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf"
                            className="hidden"
                            onChange={(e) => {
                              uploadDoc(e.target.files?.[0], doc.key);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setStep(6)}
                    className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="submit"
                    className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
                  >
                    <span>Save &amp; Continue</span>
                    <ArrowRight className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>
              </form>
            </div>
          );
        })()}

        {step === 8 && (
          <div className="space-y-8 animate-fade-in">
            
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-black text-slate-900">Step 2: Choose Your Host Subscription Plan</h2>
              <p className="text-xs text-slate-500 font-semibold max-w-lg mx-auto">
                Select a membership plan tailored for your hotel business. Unlock premium search rankings and lower booking commission.
              </p>
            </div>

            {/* 3 Subscription Plans Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                return (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan)}
                    className={`card-white p-6 rounded-3xl cursor-pointer border-2 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden ${
                      isSelected
                        ? 'border-rose-600 ring-4 ring-rose-600/15 shadow-xl scale-[1.02]'
                        : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
                    }`}
                  >
                    {plan.isPopular && (
                      <div className="absolute top-0 right-0 bg-[#8B63B5] text-white text-[10px] font-black uppercase px-3 py-1 rounded-bl-xl shadow-sm">
                        ★ Recommended
                      </div>
                    )}

                    <div className="space-y-4">
                      <div className="space-y-1">
                        <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${plan.badgeColor}`}>
                          {plan.badge}
                        </span>
                        <h3 className="text-lg font-black text-slate-900 pt-2">{plan.name}</h3>
                        <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                          {plan.description}
                        </p>
                      </div>

                      <div className="py-2 border-y border-slate-100 space-y-1">
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black text-slate-900">₹{plan.price.toLocaleString('en-IN')}</span>
                          <span className="text-xs text-slate-500 font-bold">/ year</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                          <span className="text-[#8B63B5] font-black">Billed Annually</span>
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-black text-[10px] border border-slate-200">
                            12 Months Validity
                          </span>
                        </div>
                      </div>

                      <ul className="space-y-2.5 text-xs text-slate-700 font-semibold">
                        {plan.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      className={`w-full py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#8B63B5] text-white shadow-md shadow-rose-600/25'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected ? '✓ Plan Selected' : 'Select Plan'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Direct Payment Action Box */}
            {selectedPlan ? (
              <div className="card-white p-6 border border-slate-200 shadow-xl rounded-3xl space-y-5 animate-fade-in">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Chosen Membership Plan</span>
                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-[#8B63B5]" /> {selectedPlan.name}
                    </h3>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">
                      Instant host account activation with 100% money-back guarantee.
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Payable Now</span>
                    <div className="flex items-baseline sm:justify-end gap-1">
                      <span className="text-2xl font-black text-[#8B63B5]">₹{selectedPlan.price.toLocaleString('en-IN')}</span>
                      <span className="text-xs text-slate-500 font-bold"> / year</span>
                    </div>
                    <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1 inline-block">
                      Billed Annually • 12 Months Validity
                    </span>
                  </div>
                </div>

                {/* Direct Action Buttons */}
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="btn-secondary text-xs font-extrabold flex items-center gap-1.5 px-4 py-2.5 rounded-full cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Step 1
                  </button>

                  <button
                    type="button"
                    disabled={paymentProcessing}
                    onClick={() => handleInitiateRazorpayPayment(selectedPlan)}
                    className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-black rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-2 cursor-pointer"
                  >
                    {paymentProcessing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Opening Razorpay Gateway...</span>
                      </>
                    ) : (
                      <>
                        <span>Make Payment (₹{selectedPlan.price.toLocaleString('en-IN')})</span>
                        <ArrowRight className="w-4 h-4 stroke-[3]" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-extrabold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 px-4 py-2.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> Back to Step 1
                </button>
                <p className="text-xs text-slate-500 font-bold">
                  👆 Please choose any plan above to proceed with payment.
                </p>
              </div>
            )}

          </div>
        )}

        {/* STEP 3: SECURITY & PASSWORD SETUP */}
        {step === 9 && (
          !paymentPaid ? (
            <div className="card-white p-8 border border-amber-200 bg-amber-50/60 rounded-3xl text-center space-y-4 animate-fade-in">
              <div className="w-14 h-14 bg-amber-100 border border-amber-200 rounded-full flex items-center justify-center mx-auto text-amber-700">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-black text-slate-900">Host Subscription Payment Required</h2>
              <p className="text-xs text-slate-600 font-semibold max-w-md mx-auto">
                Step 3 is locked until your host subscription plan payment is completed and verified via Razorpay.
              </p>
              <button
                type="button"
                onClick={() => setStep(8)}
                className="btn-rose py-3 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-md cursor-pointer inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Step 2 & Complete Payment</span>
              </button>
            </div>
          ) : (
          <div className="card-white p-6 sm:p-8 space-y-6 border border-slate-200 shadow-lg rounded-3xl animate-fade-in">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#8B63B5]" /> Step 3: Setup Account Credentials & Security
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Your plan payment is confirmed. Now set a password to create your Hotel Owner profile and launch your portal.
              </p>
            </div>

            {/* Payment Verified Banner */}
            <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex items-center gap-3 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <span className="font-black text-sm text-emerald-950 block">Payment Verified & Plan Activated!</span>
                <span className="text-[11px] text-emerald-700">
                  Active Plan: {selectedPlan.name} (₹{selectedPlan.price.toLocaleString('en-IN')}/year) • 12 Months Validity • Ref: {transactionId || 'TXN_HOST_8849201'}
                </span>
              </div>
            </div>

            <form onSubmit={handleFinalSubmit} className="space-y-5">
              
              {/* Username Input */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1.5">
                  Host Account Username <span className="text-[#8B63B5]">*</span>
                </label>
                <input
                  type="text"
                  required
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="rajesh_host"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600 focus:bg-white font-mono"
                />
              </div>

              {/* Hotel Owner Settlement & Payout Destination Setup */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Landmark className="w-5 h-5 text-[#8B63B5] shrink-0" />
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                        Settlement & Payout Destination
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Your hotel payouts are settled here after the 7-day post check-out holding period.
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Platform Protected
                  </span>
                </div>

                {/* Method Selector Tabs */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-200/60 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, payout_method: 'BANK_ACCOUNT' }))}
                    className={`py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 ${
                      formData.payout_method === 'BANK_ACCOUNT'
                        ? 'bg-white text-[#8B63B5] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    <span>Bank Account (NEFT/IMPS)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, payout_method: 'UPI' }))}
                    className={`py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 ${
                      formData.payout_method === 'UPI'
                        ? 'bg-white text-[#8B63B5] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>UPI Instant Settlement</span>
                  </button>
                </div>

                {formData.payout_method === 'BANK_ACCOUNT' ? (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          Account Holder Name <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          name="account_holder_name"
                          value={formData.account_holder_name}
                          onChange={handleInputChange}
                          placeholder={formData.first_name ? `${formData.first_name} ${formData.last_name}` : "Rajesh Sharma"}
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          Bank Name <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          name="bank_name"
                          value={formData.bank_name}
                          onChange={handleInputChange}
                          placeholder="HDFC Bank / State Bank of India"
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-1">
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          Bank Account Number <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="password"
                          required
                          name="account_number"
                          value={formData.account_number}
                          onChange={handleInputChange}
                          placeholder="9 to 18 digits"
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none focus:border-rose-600"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          Confirm Account Number <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          name="confirm_account_number"
                          value={formData.confirm_account_number}
                          onChange={handleInputChange}
                          placeholder="Re-enter account number"
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none focus:border-rose-600"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          IFSC Code <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          name="ifsc_code"
                          value={formData.ifsc_code}
                          onChange={(e) => setFormData(prev => ({ ...prev, ifsc_code: e.target.value.toUpperCase() }))}
                          placeholder="HDFC0001234"
                          maxLength={11}
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold uppercase outline-none focus:border-rose-600"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          Registered UPI ID (VPA) <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          name="upi_id"
                          value={formData.upi_id}
                          onChange={handleInputChange}
                          placeholder="yourhotel@okhdfcbank"
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none focus:border-rose-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                          UPI Account Holder Name <span className="text-[#8B63B5] font-black">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          name="account_holder_name"
                          value={formData.account_holder_name}
                          onChange={handleInputChange}
                          placeholder={formData.first_name ? `${formData.first_name} ${formData.last_name}` : "Rajesh Sharma"}
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-rose-600"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-slate-500 font-medium leading-relaxed bg-white p-3 rounded-xl border border-slate-200/80 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Security Notice:</strong> All guest payments are collected through Book My Room’s approved payment arrangement. Your bank account details are encrypted and masked for your security. Net payouts are disbursed after the 7-day holding period.
                  </span>
                </div>
              </div>

              {/* Hotel Photos Upload Section (Minimum 5 Required) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#8B63B5]" />
                      Hotel Photos <span className="text-[#8B63B5]">*</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      Upload at least 5 clear photos of your property (JPG, JPEG, PNG, WEBP).
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-black border ${
                      validHotelPhotosCount >= MIN_HOTEL_PHOTOS
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {validHotelPhotosCount} / {MIN_HOTEL_PHOTOS} photos uploaded
                  </span>
                </div>

                <label className="block border-2 border-dashed border-slate-300 hover:border-[#8B63B5] bg-white rounded-xl p-5 text-center cursor-pointer transition-colors">
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={handleHotelPhotoSelect}
                    disabled={submitting || uploadingPhotos}
                    className="hidden"
                  />
                  <div className="w-10 h-10 rounded-full bg-[#F4EFFA] text-[#8B63B5] flex items-center justify-center mx-auto mb-2">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-black text-slate-800">
                    Click to select hotel photos
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Supports JPG, JPEG, PNG, WEBP (Max 10MB per image)
                  </p>
                </label>

                {hotelPhotos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {hotelPhotos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className={`relative rounded-xl overflow-hidden border bg-white ${
                          photo.status === 'error'
                            ? 'border-rose-400 ring-2 ring-rose-200'
                            : photo.status === 'uploaded'
                              ? 'border-emerald-400'
                              : 'border-slate-200'
                        }`}
                      >
                        <div className="aspect-square bg-slate-100 relative">
                          <img
                            src={photo.previewUrl}
                            alt={`Hotel photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[9px] font-black uppercase">
                              Primary
                            </span>
                          )}
                          {photo.status === 'uploading' && (
                            <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white text-[10px] font-bold gap-1">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Uploading
                            </div>
                          )}
                          {photo.status === 'uploaded' && (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black flex items-center gap-0.5">
                              <Check className="w-2.5 h-2.5" /> Uploaded
                            </span>
                          )}
                          {photo.status === 'error' && (
                            <span className="absolute bottom-1.5 left-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#8B63B5] text-white text-[9px] font-bold truncate" title={photo.error}>
                              Failed
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveHotelPhoto(idx)}
                            disabled={submitting || uploadingPhotos}
                            title="Remove photo"
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-[#8B63B5] text-white hover:bg-[#764EA0] shadow-sm cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <label className="block text-center py-1 text-[10px] font-bold text-slate-600 hover:text-[#8B63B5] hover:bg-slate-50 border-t border-slate-100 cursor-pointer">
                          Replace
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            onChange={(e) => handleReplaceHotelPhoto(idx, e)}
                            disabled={submitting || uploadingPhotos}
                            className="hidden"
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                )}

                {(photoError || validHotelPhotosCount < MIN_HOTEL_PHOTOS) && (
                  <p className="text-xs font-bold text-[#8B63B5] flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{photoError || 'Please upload at least 5 hotel photos to continue.'}</span>
                  </p>
                )}
              </div>

              {/* Profile Summary Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Profile Summary</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-bold text-slate-800">
                  <div><span className="text-slate-500 font-semibold block text-[10px]">Host Name</span> {formData.first_name} {formData.last_name}</div>
                  <div><span className="text-slate-500 font-semibold block text-[10px]">Hotel Name</span> {formData.hotel_name}</div>
                  <div><span className="text-slate-500 font-semibold block text-[10px]">Location</span> {formData.city}</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(8)}
                  className="btn-secondary text-xs font-extrabold flex items-center gap-1.5 px-4 py-2 rounded-full cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> Back to Plans
                </button>

                <button
                  type="submit"
                  disabled={submitting || uploadingPhotos || validHotelPhotosCount < MIN_HOTEL_PHOTOS}
                  className={`btn-rose py-3.5 px-8 text-xs uppercase tracking-wider font-extrabold rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-2 ${
                    submitting || uploadingPhotos || validHotelPhotosCount < MIN_HOTEL_PHOTOS
                      ? 'opacity-50 cursor-not-allowed'
                      : 'cursor-pointer'
                  }`}
                >
                  {submitting || uploadingPhotos ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{uploadingPhotos ? 'Uploading Hotel Photos...' : 'Creating Profile & Hotel...'}</span>
                    </>
                  ) : (
                    <>
                      <span>Complete Profile & Launch Portal</span>
                      <Sparkles className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
          )
        )}

      </div>


    </div>
  );
};

export default BecomeHost;
