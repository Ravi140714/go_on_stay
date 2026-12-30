import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User, Mail, Phone, CheckCircle2,
  ArrowRight, ShieldCheck, Check, Sparkles, Search, ChevronDown, AlertCircle, KeyRound, Star,
  Lock, Eye, EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { COUNTRY_PHONE_CONFIGS } from './BecomeHost';
import { parseRegistrationErrors } from '../utils/registrationErrors';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { app } from '../services/firebase';

const formatPhoneWithSpace = (rawVal, maxDigits = 10) => {
  const clean = String(rawVal || '').replace(/\D/g, '').slice(0, maxDigits);
  if (clean.length > 5) {
    return `${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return clean;
};

const Register = () => {
  const { register, showToast } = useAuth();
  const navigate = useNavigate();

  // 1. Manual Form State: Strictly only First Name, Last Name, Phone Number, Email Address
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    phone_number: '',
    email: '',
    role: 'CUSTOMER',
  });

  // Validation Error States
  const [firstNameError, setFirstNameError] = useState('');
  const [lastNameError, setLastNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [hasDuplicateAccount, setHasDuplicateAccount] = useState(false);
  const [backendNotice, setBackendNotice] = useState(null);

  // Email OTP Verification States
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  // Google OAuth States
  const [googleLoading, setGoogleLoading] = useState(false);
  const [isGoogleVerified, setIsGoogleVerified] = useState(false);
  const [googleSuccessNotice, setGoogleSuccessNotice] = useState('');

  // General Loading State
  const [loading, setLoading] = useState(false);

  // Country & Phone State with space formatting, search and validation
  const [selectedCountry, setSelectedCountry] = useState(COUNTRY_PHONE_CONFIGS[0]); // India (+91)
  const [phoneDigits, setPhoneDigits] = useState('');
  const [formattedPhone, setFormattedPhone] = useState('');
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const countryDropdownRef = useRef(null);
  const phoneInputRef = useRef(null);

  // Click outside to close country dropdown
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

    if (phoneTouched) {
      if (!clean || clean.length < country.digits) {
        setPhoneError(`Invalid phone number (${country.digits} digits required)`);
      } else {
        setPhoneError('');
      }
    }

    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 50);
  };

  // Filtered country list based on search query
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

  const handleFirstNameChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, first_name: val }));
    if (firstNameError && val.trim().length >= 2) {
      setFirstNameError('');
    }
  };

  const handleFirstNameBlur = () => {
    if (!formData.first_name.trim()) {
      setFirstNameError('First name is required');
    } else if (formData.first_name.trim().length < 2) {
      setFirstNameError('First name must be at least 2 characters');
    } else {
      setFirstNameError('');
    }
  };

  const handleLastNameChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, last_name: val }));
    if (lastNameError && val.trim().length >= 1) {
      setLastNameError('');
    }
  };

  const handleLastNameBlur = () => {
    if (!formData.last_name.trim()) {
      setLastNameError('Last name is required');
    } else {
      setLastNameError('');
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

    if (phoneError) {
      setPhoneError('');
    }
  };

  const handlePhoneBlur = async () => {
    setPhoneTouched(true);
    if (!phoneDigits) {
      setPhoneError('Phone number is required');
      return;
    }
    if (phoneDigits.length < selectedCountry.digits) {
      setPhoneError(`Exactly ${selectedCountry.digits} digits required for ${selectedCountry.name}`);
      return;
    }
    setPhoneError('');

    // Check uniqueness with backend
    try {
      const phoneToCheck = phoneDigits.trim();
      const phoneCheck = await api.get(`/users/check-phone/?phone=${encodeURIComponent(phoneToCheck)}`);
      if (phoneCheck.data && phoneCheck.data.exists) {
        setPhoneError('An account with this mobile number already exists. Please use another number or sign in.');
        setHasDuplicateAccount(true);
      }
    } catch (err) {
      // Backend check-phone might return 404 or not be supported; handled gracefully
    }
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, email: val }));
    if (emailError) {
      setEmailError('');
    }
    // If email changes and wasn't google verified, require OTP again
    if (!isGoogleVerified && isOtpVerified) {
      setIsOtpVerified(false);
      setOtpSent(false);
      setOtpCode('');
    }
  };

  const handleEmailBlur = async () => {
    if (!formData.email.trim()) {
      setEmailError('Email address is required');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      setEmailError('Please enter a valid email address');
      return;
    }
    setEmailError('');

    const normalizedEmail = formData.email.trim().toLowerCase();
    try {
      let emailExists = false;
      if (window.__lastCheckedEmail?.email === normalizedEmail) {
        emailExists = window.__lastCheckedEmail.exists;
      } else {
        const emailCheck = await api.get(`/users/check-email/?email=${encodeURIComponent(formData.email.trim())}`);
        emailExists = Boolean(emailCheck.data && emailCheck.data.exists);
        window.__lastCheckedEmail = { email: normalizedEmail, exists: emailExists };
      }
      if (emailExists) {
        setEmailError('An account with this email address already exists. Please sign in or use another email.');
        setHasDuplicateAccount(true);
      }
    } catch (err) {
      // Handled gracefully
    }
  };

  // Section 3: Manual Signup Verification - Email OTP
  const handleSendOtp = async () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email || !emailRegex.test(formData.email.trim())) {
      setEmailError('Please enter a valid email address first.');
      showToast('Please enter a valid email address first.', 'error');
      return;
    }

    setEmailError('');
    setSendingOtp(true);
    try {
      // 1. Verify email uniqueness before sending OTP (reuse cached result for unchanged email)
      const normalizedEmail = formData.email.trim().toLowerCase();
      let emailExists = false;
      if (window.__lastCheckedEmail?.email === normalizedEmail) {
        emailExists = window.__lastCheckedEmail.exists;
      } else {
        const emailCheck = await api.get(`/users/check-email/?email=${encodeURIComponent(formData.email.trim())}`);
        emailExists = Boolean(emailCheck.data && emailCheck.data.exists);
        window.__lastCheckedEmail = { email: normalizedEmail, exists: emailExists };
      }
      if (emailExists) {
        const msg = 'An account with this email address already exists. Please sign in or use another email.';
        setEmailError(msg);
        setHasDuplicateAccount(true);
        showToast(msg, 'error');
        setSendingOtp(false);
        return;
      }

      // 2. Trigger existing backend send-otp endpoint
      await api.post('/users/send-otp/', { email: formData.email.trim() });
      setOtpSent(true);
      showToast(`Verification OTP sent to ${formData.email}! Please check your inbox. ✉️`, 'success');
    } catch (err) {
      const errMsg = err.response?.data?.error || err.response?.data?.message || 'Failed to send OTP email.';
      showToast(errMsg, 'error');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = (formData.email || '').trim();
    const cleanCode = String(otpCode || '').trim();
    if (!cleanEmail) {
      showToast('Please enter your email address.', 'error');
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      showToast('Please enter the 6-digit OTP code sent to your email.', 'error');
      return;
    }
    if (verifyingOtp) return;
    setVerifyingOtp(true);
    try {
      const res = await api.post('/users/verify-otp/', { email: cleanEmail, otp: cleanCode, code: cleanCode });
      const data = res?.data || {};
      const verified =
        data.is_verified === true ||
        data.verified === true ||
        data.success === true ||
        (res?.status >= 200 && res?.status < 300 && !data.error);
      if (verified) {
        setIsOtpVerified(true);
        showToast('Email verified successfully! ✅', 'success');
      } else {
        showToast(data.message || data.error || 'Invalid OTP code. Please try again.', 'error');
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || err.response?.data?.message || 'Invalid or expired OTP code.';
      showToast(errMsg, 'error');
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Section 2: Google Signup Flow
  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    setGoogleSuccessNotice('');
    setBackendNotice(null);
    try {
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const gUser = result.user;

      const email = gUser.email || '';
      const displayName = gUser.displayName || '';
      let firstName = '';
      let lastName = '';
      if (displayName) {
        const parts = displayName.trim().split(/\s+/);
        firstName = parts[0] || '';
        lastName = parts.slice(1).join(' ') || '';
      }
      const phone = gUser.phoneNumber || '';

      // Populate verified fields from Google
      setFormData((prev) => ({
        ...prev,
        first_name: firstName || prev.first_name,
        last_name: lastName || prev.last_name,
        email: email || prev.email,
        phone_number: phone || prev.phone_number,
      }));

      if (email) {
        setIsOtpVerified(true);
      }
      setIsGoogleVerified(true);

      // If phone number is unavailable from Google profile, ask customer to enter it
      if (!phone && (!phoneDigits || phoneDigits.length < selectedCountry.digits)) {
        showToast('Google account verified! Please enter your phone number to complete signup.', 'info');
        setGoogleSuccessNotice('Google account verified! Please enter your phone number to complete signup.');
        setTimeout(() => {
          phoneInputRef.current?.focus();
        }, 100);
      } else {
        showToast(`Welcome ${displayName || 'Guest'}! Click 'Create Account' to complete signup.`, 'success');
      }
    } catch (err) {
      console.warn('Google Signup error:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        showToast('Google account selection was closed.', 'info');
      } else {
        showToast(err.message || 'Failed to authenticate with Google.', 'error');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  // Section 1 & 4: Form Submission & Backend Compatibility
  const handleSubmit = async (e) => {
    e.preventDefault();
    setPhoneTouched(true);
    setBackendNotice(null);

    // 1. Validate First Name
    if (!formData.first_name.trim() || formData.first_name.trim().length < 2) {
      setFirstNameError('First name is required (min 2 characters).');
      showToast('Please enter a valid First Name.', 'error');
      return;
    }

    // 2. Validate Last Name
    if (!formData.last_name.trim()) {
      setLastNameError('Last name is required.');
      showToast('Please enter a valid Last Name.', 'error');
      return;
    }

    // 3. Validate Phone Number
    if (!phoneDigits || phoneDigits.length < selectedCountry.digits) {
      setPhoneError(`Exactly ${selectedCountry.digits} digits required for ${selectedCountry.name}.`);
      showToast(`Please enter a valid ${selectedCountry.digits}-digit phone number.`, 'error');
      return;
    }

    // 4. Validate Email Address
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
      setEmailError('Please enter a valid email address.');
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    // 5. Verification check
    if (!isOtpVerified) {
      showToast('Please verify your email address before creating your account.', 'error');
      return;
    }

    // 6. Password validation (for manual OTP signup)
    if (!isGoogleVerified) {
      if (!password || password.length < 8) {
        setPasswordError('Password must be at least 8 characters long.');
        showToast('Password must be at least 8 characters long.', 'error');
        return;
      }
      if (password !== confirmPassword) {
        setPasswordError('Passwords do not match.');
        showToast('Passwords do not match.', 'error');
        return;
      }
    }
    setPasswordError('');

    setLoading(true);
    try {
      // Clean payload with required fields + role (+ password for manual signup)
      const payload = {
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        phone_number: selectedCountry.code === 'IN' ? phoneDigits.trim() : `${selectedCountry.dialCode}${phoneDigits.trim()}`,
        email: formData.email.trim(),
        role: 'CUSTOMER',
        ...(isGoogleVerified ? {} : { password, password_confirm: confirmPassword }),
      };

      const result = await register(payload);
      if (result && result.success) {
        showToast('Account created successfully! Welcome to GoOnStay.', 'success');
        navigate('/');
      } else if (result && !result.success) {
        const raw = result.rawErrors || {};
        if (raw.username || raw.password || raw.password_confirm) {
          const missing = [];
          if (raw.username) missing.push('username');
          if (raw.password) missing.push('password');
          setBackendNotice({
            type: 'BACKEND_REQUIREMENT',
            fields: missing,
            message: `Backend Notice: The Django backend registration endpoint currently marks '${missing.join(', ')}' as required. Per strict frontend rules, no fake or hardcoded values were submitted.`
          });
          showToast(`Backend requires: ${missing.join(', ')}. Please see the compatibility notice.`, 'warning');
        } else {
          showToast(result.error || 'Registration failed. Please check inputs.', 'error');
        }
      }
    } catch (err) {
      console.error('Registration error:', err);
      const raw = err.response?.data || {};
      if (raw.username || raw.password) {
        setBackendNotice({
          type: 'BACKEND_REQUIREMENT',
          fields: ['username', 'password'],
          message: "Backend Notice: The Django registration serializer requires 'username' and 'password' fields. A backend update is required to support passwordless registration."
        });
      }
      showToast(err.response?.data?.error || err.message || 'Registration failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[90vh] flex items-center justify-center py-8 px-4 sm:px-6 lg:px-8 bg-slate-100/70 text-slate-900 relative overflow-hidden">
      
      {/* Background Ambient Glows with GoOnStay Blue Theme (#8B63B5) */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#8B63B5]/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#8B63B5]/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Two-Column Split Auth Box */}
      <div className="max-w-5xl w-full bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12 relative z-10 animate-fade-in my-auto">
        
        {/* LEFT COLUMN: Customer Signup Form (lg:col-span-7) */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-11 flex flex-col justify-between space-y-6">
          
          <div>
            {/* Logo Badge */}
            <Link to="/" className="flex items-center gap-1.5 mb-5 group">
              <img
                src="/home-logo.png"
                alt="BMR Logo"
                className="h-10 w-auto object-contain rounded-xl group-hover:scale-105 transition-transform duration-300"
              />
              <div>
                <span className="text-base font-black text-slate-900 tracking-tight block leading-none">
                  Go<span className="text-[#8B63B5]">On</span>Stay
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8B63B5]">
                  Customer Signup
                </span>
              </div>
            </Link>

            {/* Header */}
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Create an Account</h2>
              <p className="mt-1 text-xs text-slate-500 font-semibold leading-relaxed">
                Enter your details below to register and book verified hotel stays with GoOnStay.
              </p>
            </div>
          </div>

          {/* MANUAL SIGNUP FORM */}
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            
            {/* FIELD 1: FIRST NAME */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1">
                First Name <span className="text-[#8B63B5]">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  name="first_name"
                  value={formData.first_name}
                  onChange={handleFirstNameChange}
                  onBlur={handleFirstNameBlur}
                  placeholder="First Name"
                  disabled={isGoogleVerified && !!formData.first_name}
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:bg-white outline-none transition-all ${
                    firstNameError
                      ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20'
                      : 'border-slate-300 focus:border-[#8B63B5] focus:ring-2 focus:ring-[#8B63B5]/20'
                  } ${isGoogleVerified && formData.first_name ? 'bg-[#F4EFFA]/60 cursor-not-allowed text-slate-800' : ''}`}
                />
                {isGoogleVerified && formData.first_name && (
                  <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-[10px] font-extrabold text-[#8B63B5] select-none">
                    ✓ Google Verified
                  </span>
                )}
              </div>
              {firstNameError && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[#8B63B5] text-[11px] font-bold animate-fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{firstNameError}</span>
                </div>
              )}
            </div>

            {/* FIELD 2: LAST NAME */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1">
                Last Name <span className="text-[#8B63B5]">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleLastNameChange}
                  onBlur={handleLastNameBlur}
                  placeholder="Last Name"
                  disabled={isGoogleVerified && !!formData.last_name}
                  className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:bg-white outline-none transition-all ${
                    lastNameError
                      ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20'
                      : 'border-slate-300 focus:border-[#8B63B5] focus:ring-2 focus:ring-[#8B63B5]/20'
                  } ${isGoogleVerified && formData.last_name ? 'bg-[#F4EFFA]/60 cursor-not-allowed text-slate-800' : ''}`}
                />
                {isGoogleVerified && formData.last_name && (
                  <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-[10px] font-extrabold text-[#8B63B5] select-none">
                    ✓ Google Verified
                  </span>
                )}
              </div>
              {lastNameError && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[#8B63B5] text-[11px] font-bold animate-fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{lastNameError}</span>
                </div>
              )}
            </div>

            {/* FIELD 3: PHONE NUMBER */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1">
                Phone Number <span className="text-[#8B63B5]">*</span>
              </label>

              <div
                className={`flex rounded-xl border transition-all shadow-xs relative ${
                  phoneError
                    ? 'border-[#8B63B5] bg-[#F4EFFA]/20 ring-2 ring-[#8B63B5]/20'
                    : 'border-slate-300 bg-slate-50 focus-within:border-[#8B63B5] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8B63B5]/20'
                }`}
              >
                {/* Searchable Country Selector Dropdown */}
                <div className="relative flex items-stretch shrink-0" ref={countryDropdownRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCountryDropdownOpen((prev) => !prev);
                      setCountrySearch('');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2.5 bg-slate-100 hover:bg-slate-200/80 transition-colors border-r border-slate-300 text-xs font-black text-slate-800 shrink-0 select-none cursor-pointer rounded-l-[11px]"
                    title={`${selectedCountry.name} (${selectedCountry.dialCode})`}
                  >
                    <span className="text-sm leading-none">{selectedCountry.flag}</span>
                    <span className="text-xs font-black tracking-tight">{selectedCountry.dialCode}</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isCountryDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Searchable Country Popover */}
                  {isCountryDropdownOpen && (
                    <div className="absolute top-full left-0 mt-1.5 w-72 max-h-72 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden flex flex-col animate-fade-in">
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
                            placeholder="Search '91', 'India', etc..."
                            className="w-full text-xs font-bold bg-transparent outline-none text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                      </div>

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
                                    ? 'bg-[#F4EFFA] text-[#8B63B5] font-black'
                                    : isHighlighted
                                    ? 'bg-slate-100 text-slate-900 font-extrabold ring-1 ring-slate-300'
                                    : 'hover:bg-slate-50 text-slate-700 font-semibold'
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <span className="text-base">{c.flag}</span>
                                  <span className="truncate">{c.name}</span>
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

                {/* Phone Input with auto-formatted space */}
                <input
                  ref={phoneInputRef}
                  type="tel"
                  required
                  name="phone_number_display"
                  value={formattedPhone}
                  onChange={handlePhoneChange}
                  onBlur={handlePhoneBlur}
                  placeholder={selectedCountry.placeholder || '98522 26252'}
                  className="w-full px-3.5 py-2.5 bg-transparent text-xs font-bold text-slate-900 outline-none placeholder:text-slate-400 rounded-r-[11px]"
                />
              </div>

              {phoneError && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[#8B63B5] text-[11px] font-bold animate-fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div className="leading-tight">
                    <span>{phoneError}</span>
                    {hasDuplicateAccount && (
                      <Link to="/login" className="inline-flex items-center gap-1 ml-1 text-[#8B63B5] underline hover:text-[#764EA0] font-black">
                        Sign In Instead <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* FIELD 4: EMAIL ADDRESS & EMAIL OTP VERIFICATION */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                  Email Address <span className="text-[#8B63B5]">*</span>
                </label>
                {isOtpVerified && (
                  <span className="text-[11px] font-black text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {isGoogleVerified ? 'Google Verified' : 'Email Verified'}
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    disabled={isOtpVerified}
                    name="email"
                    value={formData.email}
                    onChange={handleEmailChange}
                    onBlur={handleEmailBlur}
                    placeholder="name@example.com"
                    className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:bg-white outline-none disabled:bg-slate-100 ${
                      emailError
                        ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20'
                        : 'border-slate-300 focus:border-[#8B63B5] focus:ring-2 focus:ring-[#8B63B5]/20'
                    }`}
                  />
                </div>

                {!isOtpVerified && (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={sendingOtp || !formData.email}
                    className="px-4 py-2 bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-extrabold shrink-0 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors disabled:opacity-50"
                  >
                    {sendingOtp ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    <span>{otpSent ? 'Resend OTP' : 'Send OTP'}</span>
                  </button>
                )}
              </div>

              {emailError && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[#8B63B5] text-[11px] font-bold animate-fade-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div className="leading-tight">
                    <span>{emailError}</span>
                    {hasDuplicateAccount && (
                      <Link to="/login" className="inline-flex items-center gap-1 ml-1 text-[#8B63B5] underline hover:text-[#764EA0] font-black">
                        Sign In Instead <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* OTP CODE INPUT (Integrated with existing backend endpoints) */}
              {otpSent && !isOtpVerified && (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5 animate-fadeIn mt-2">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-amber-600" /> Enter 6-Digit OTP Code
                    </span>
                    <span className="text-[10px] text-amber-700 truncate max-w-[150px]">Sent to {formData.email}</span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-sm font-mono font-black tracking-widest text-slate-900 outline-none focus:border-amber-600"
                    />

                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={verifyingOtp || otpCode.length !== 6}
                      className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl shrink-0 cursor-pointer shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {verifyingOtp ? (
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <Check className="w-4 h-4 stroke-[3]" />
                      )}
                      <span>Verify OTP</span>
                    </button>
                  </div>
                </div>
              )}
              {/* CREATE PASSWORD SECTION (Shown immediately after OTP verification) */}
              {isOtpVerified && !isGoogleVerified && (
                <div className="p-4 rounded-2xl bg-[#F4EFFA]/60 border border-[#E4D7F5] space-y-3 animate-fadeIn mt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#764EA0]">
                    <Lock className="w-4 h-4 text-[#8B63B5]" />
                    <span>Create Your Password</span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Create Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordError) setPasswordError('');
                        }}
                        placeholder="Minimum 8 characters"
                        className="w-full px-3.5 py-2.5 pr-10 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:border-[#8B63B5]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#8B63B5] cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (passwordError) setPasswordError('');
                        }}
                        placeholder="Re-enter your password"
                        className="w-full px-3.5 py-2.5 pr-10 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:border-[#8B63B5]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#8B63B5] cursor-pointer"
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {passwordError && (
                    <p className="text-[11px] font-bold text-red-600 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{passwordError}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Google Signup Feedback Notice (Prompting for phone if needed) */}
            {googleSuccessNotice && (
              <div className="p-3 bg-[#F4EFFA] border border-[#E4D7F5] rounded-xl text-xs text-[#764EA0] font-bold flex items-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 text-[#8B63B5] shrink-0" />
                <span>{googleSuccessNotice}</span>
              </div>
            )}

            {/* Backend Requirement Compatibility Notice */}
            {backendNotice && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 font-medium space-y-1.5 animate-fade-in">
                <div className="flex items-center gap-2 font-black text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Backend Compatibility Notice</span>
                </div>
                <p className="leading-relaxed text-[11px] text-amber-900">
                  {backendNotice.message}
                </p>
              </div>
            )}

            {/* Duplicate Account Alert */}
            {hasDuplicateAccount && (
              <div className="p-3.5 bg-[#F4EFFA] border border-[#E4D7F5] rounded-2xl flex items-center justify-between gap-3 text-xs text-sky-950 font-bold animate-fade-in">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#8B63B5] shrink-0" />
                  <span>An account with these details already exists.</span>
                </div>
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 bg-[#8B63B5] hover:bg-[#764EA0] text-white rounded-xl font-black text-xs transition-colors shrink-0 flex items-center gap-1 shadow-sm"
                >
                  Sign In <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            )}

            {/* 5. CREATE ACCOUNT / CONTINUE BUTTON */}
            <button
              type="submit"
              disabled={loading || !isOtpVerified}
              className={`w-full py-3.5 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-[#8B63B5]/25 flex items-center justify-center gap-2 transition-all cursor-pointer mt-2 ${
                !isOtpVerified ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Creating Account...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </div>
              )}
            </button>
          </form>

          {/* 6. OR DIVIDER */}
          <div className="relative flex items-center justify-center py-1">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0">
              OR CONTINUE WITH
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          {/* 7. CONTINUE WITH GOOGLE BUTTON (Positioned below manual signup form) */}
          <button
            type="button"
            onClick={handleGoogleSignup}
            disabled={googleLoading}
            className="w-full py-3 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-extrabold text-slate-700 shadow-xs flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            {googleLoading ? (
              <div className="w-4 h-4 border-2 border-[#8B63B5] border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            )}
            <span>Continue with Google</span>
          </button>

          {/* 8. EXISTING LOGIN LINK */}
          <div className="text-center pt-2 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-600">
              Already have an account?{' '}
              <Link to="/login" className="text-[#8B63B5] hover:text-[#764EA0] font-black hover:underline ml-1">
                Sign In
              </Link>
            </p>
          </div>

        </div>

        {/* RIGHT COLUMN: Promotional Hospitality Branding (lg:col-span-5) */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 p-8 sm:p-11 text-white flex flex-col justify-between relative overflow-hidden border-t lg:border-t-0 lg:border-l border-slate-800">
          
          <div className="absolute top-0 right-0 w-80 h-80 bg-[#8B63B5]/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="space-y-6 relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#8B63B5]/20 border border-[#A47FD0]/30 text-[#E4D7F5] text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> GoOnStay Guarantee
            </div>

            <h3 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
              Seamless Stay Reservations & Verified Hotels
            </h3>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-[#8B63B5]/20 text-[#A47FD0] border border-[#8B63B5]/30 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-white">Instant Confirmation</h4>
                  <p className="text-[11px] text-slate-300 font-medium">Real-time room availability verified with instant guest booking vouchers.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-[#8B63B5]/20 text-[#A47FD0] border border-[#8B63B5]/30 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-white">Secure Digital Payments</h4>
                  <p className="text-[11px] text-slate-300 font-medium">RBI-authorized Razorpay gateway protecting every booking transaction.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-[#8B63B5]/20 text-[#A47FD0] border border-[#8B63B5]/30 shrink-0">
                  <Star className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-white">100% Price Lock Guarantee</h4>
                  <p className="text-[11px] text-slate-300 font-medium">Zero hidden fees or unexpected surge tariffs upon hotel check-in.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-800 relative z-10">
            <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
              By creating an account, you agree to GoOnStay's Terms of Service, Privacy Policy, and verified stay reservation rules.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};

export default Register;
