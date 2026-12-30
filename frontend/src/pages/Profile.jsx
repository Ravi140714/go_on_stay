import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { cleanTemporaryUrlParams } from '../utils/urlManager';
import {
  User, Mail, Phone, Shield, FileText, CheckCircle, Lock,
  Globe, DollarSign, Bell, Sliders, Languages, Check, Moon, Sun,
  Camera, Upload
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';
import { authService, profileService } from '../services';
import { parseApiError } from '../utils/errorHandler';
import { uploadAvatarWithFallback } from '../utils/cloudinaryUpload';
import FieldError from '../components/FieldError';

const languagesList = [
  { code: 'en', name: 'English', native: 'English', flag: '🇬🇧' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', flag: '🇮🇳' },
];

const currenciesList = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
];

const Profile = () => {
  const location = useLocation();
  const [extractedUrlParams] = useState(() => cleanTemporaryUrlParams());
  const initialTab = location.state?.tab || extractedUrlParams.tab || 'profile';

  const { user, updateProfile, showToast, logout } = useAuth();
  const { currentLang, changeLanguage, currentCurrency, changeCurrency, t } = useLanguage();

  const fileInputRef = useRef(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const [activeTab, setActiveTab] = useState(initialTab); // 'profile' | 'settings' | 'security'

  useEffect(() => {
    if (location.state?.tab && ['profile', 'settings', 'security'].includes(location.state.tab)) {
      setActiveTab(location.state.tab);
    }
  }, [location.state]);

  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone_number: user?.phone_number || '',
    bio: user?.bio || '',
  });

  // Sync form data whenever user object updates from backend
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        first_name: user.first_name || prev.first_name || '',
        last_name: user.last_name || prev.last_name || '',
        email: user.email || prev.email || '',
        phone_number: user.phone_number || prev.phone_number || '',
        bio: user.bio || prev.bio || '',
      }));
      if (user.avatar && !avatarPreview) {
        setAvatarPreview(user.avatar);
      }
    }
  }, [user]);

  const [passwords, setPasswords] = useState({
    old_password: '',
    new_password: '',
  });

  const [notifications, setNotifications] = useState({
    email: user?.notification_preferences?.email ?? true,
    promo: user?.notification_preferences?.promo ?? true,
    whatsapp: user?.notification_preferences?.whatsapp ?? false,
  });
  const [savingNotifications, setSavingNotifications] = useState(false);

  // Sync notification preferences whenever backend user data loads
  useEffect(() => {
    if (user?.notification_preferences && typeof user.notification_preferences === 'object') {
      setNotifications({
        email: user.notification_preferences.email ?? true,
        promo: user.notification_preferences.promo ?? true,
        whatsapp: user.notification_preferences.whatsapp ?? false,
      });
    }
  }, [user?.notification_preferences]);

  const [loading, setLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState('');

  const isEmailChanged =
    Boolean((formData.email || '').trim()) &&
    (formData.email || '').trim().toLowerCase() !== (user?.email || '').trim().toLowerCase();

  const handleSendEmailOtp = async () => {
    const newEmail = (formData.email || '').trim();
    if (!newEmail) return;
    setSendingEmailOtp(true);
    setEmailOtpError('');
    try {
      await api.post('/users/send-otp/', { email: newEmail, purpose: 'EMAIL_CHANGE' });
      setEmailOtpSent(true);
      showToast(`6-digit OTP sent to ${newEmail}`, 'success');
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || 'Failed to send OTP for this email.';
      setEmailOtpError(msg);
      showToast(msg, 'error');
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPEG, PNG, WebP).', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size must be less than 10MB.', 'error');
      return;
    }

    // Local instant preview
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setAvatarLoading(true);

    try {
      const uploadResult = await uploadAvatarWithFallback({
        file,
        role: user?.role,
      });

      const res = await updateProfile(uploadResult.payload);
      if (res.success) {
        const savedAvatar = res.user?.avatar || res.user?.avatar_url || uploadResult.secureUrl;
        if (savedAvatar) {
          setAvatarPreview(savedAvatar);
        }
      } else {
        setAvatarPreview(user?.avatar || user?.avatar_url || null);
      }
    } catch (err) {
      console.error('Avatar upload error:', err);
      showToast(err?.message || 'Failed to upload profile photo.', 'error');
      setAvatarPreview(user?.avatar || user?.avatar_url || null);
    } finally {
      URL.revokeObjectURL(previewUrl);
      setAvatarLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    setEmailOtpError('');

    const currentEmail = (user?.email || '').trim().toLowerCase();
    const enteredEmail = (formData.email || '').trim();
    const emailChanged = Boolean(enteredEmail) && enteredEmail.toLowerCase() !== currentEmail;

    if (emailChanged && emailOtp.trim().length !== 6) {
      const msg = emailOtpSent
        ? 'Please enter the 6-digit OTP sent to your new email.'
        : 'Please click Send OTP to verify your new email address.';
      setEmailOtpError(msg);
      showToast(msg, 'error');
      return;
    }

    setLoading(true);
    const submitPayload = { ...formData };
    if (!emailChanged) {
      delete submitPayload.email;
    } else {
      submitPayload.email = enteredEmail;
      submitPayload.email_otp = emailOtp.trim();
    }
    const res = await updateProfile(submitPayload);
    if (res.success) {
      setEmailOtp('');
      setEmailOtpSent(false);
      setEmailOtpError('');
    } else {
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      if (res.error?.response?.data?.email_otp_required) {
        setEmailOtpError(res.error.response.data.error || 'OTP verification is required to change your email.');
      }
    }
    setLoading(false);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});

    if (!passwords.old_password) {
      setFieldErrors({ old_password: 'Please enter your current password.' });
      showToast('Please enter your current password.', 'error');
      return;
    }
    if (!passwords.new_password || passwords.new_password.length < 8) {
      setFieldErrors({ new_password: 'Password must be at least 8 characters long.' });
      showToast('Password must be at least 8 characters long.', 'error');
      return;
    }

    setPassLoading(true);
    try {
      await authService.changePassword(passwords);
      showToast('Password updated successfully!');
      setPasswords({ old_password: '', new_password: '' });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to change password. Please check your current password.');
      setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    } finally {
      setPassLoading(false);
    }
  };

  const toggleNotification = async (key) => {
    if (savingNotifications) return; // Prevent duplicate concurrent PATCH requests
    const previousState = { ...notifications };
    const updated = { ...notifications, [key]: !notifications[key] };
    setNotifications(updated);
    setSavingNotifications(true);

    try {
      const resData = await profileService.updateNotificationPreferences(updated);
      const returnedPrefs = resData?.notification_preferences;
      if (returnedPrefs && typeof returnedPrefs === 'object') {
        setNotifications({
          email: returnedPrefs.email ?? updated.email,
          promo: returnedPrefs.promo ?? updated.promo,
          whatsapp: returnedPrefs.whatsapp ?? updated.whatsapp,
        });
        if (updateProfile) {
          updateProfile({ notification_preferences: returnedPrefs });
        }
        showToast('Notification preference saved to your account!', 'success');
      } else {
        // Backend serializer does not yet include notification_preferences field
        console.warn('Backend profile response does not include notification_preferences.');
        if (updateProfile) {
          updateProfile({ notification_preferences: updated });
        }
        showToast('Preference updated in current session (Backend persistence pending).', 'info');
      }
    } catch (err) {
      console.error('Failed to sync notification preferences to backend:', err);
      // Revert state on failure so UI does not falsely show saved state
      setNotifications(previousState);
      const errMsg = err.response?.data?.error || err.response?.data?.detail || 'Backend support for notification preferences is pending implementation by the backend developer.';
      showToast(errMsg, 'error');
    } finally {
      setSavingNotifications(false);
    }
  };

  return (
    <div className="min-h-screen py-4 md:py-10 px-2.5 md:px-6 lg:px-8 bg-[#F8FAFC] text-slate-900">
      <div className="max-w-4xl mx-auto space-y-4 md:space-y-8">
        
        {/* Profile Header Banner */}
        <div className="card-white p-4 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 md:gap-6 border border-slate-200 shadow-md">
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            
            {/* Interactive Profile Pic Container with Camera Overlay */}
            <div
              className="relative group shrink-0 cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              title="Click to change profile picture"
            >
              <div className="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-tr from-rose-600 to-red-500 flex items-center justify-center font-black text-3xl text-white shadow-lg shadow-rose-600/30 border-4 border-white ring-2 ring-slate-200/80">
                {avatarPreview || user?.avatar ? (
                  <img
                    src={avatarPreview || user?.avatar}
                    alt={user?.first_name || user?.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user?.first_name ? user.first_name[0].toUpperCase() : user?.username[0].toUpperCase()
                )}
              </div>

              {/* Hover Dark Overlay */}
              <div className="absolute inset-0 rounded-full bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                <Camera className="w-6 h-6" />
              </div>

              {/* Camera Badge Icon */}
              <button
                type="button"
                disabled={avatarLoading}
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#8B63B5] hover:bg-[#764EA0] text-white flex items-center justify-center shadow-lg border-2 border-white transition-transform duration-200 group-hover:scale-110 cursor-pointer"
              >
                {avatarLoading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Camera className="w-4 h-4 text-white" />
                )}
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleAvatarFileChange}
                accept="image/*"
                className="hidden"
              />
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                <h1 className="text-2xl font-black text-slate-900">{user?.first_name} {user?.last_name}</h1>
                <span className={`badge badge-${user?.role?.toLowerCase()}`}>
                  {user?.role}
                </span>
              </div>
              <p className="text-sm text-slate-500 font-mono">@{user?.username} • {user?.email}</p>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-[#8B63B5] font-bold hover:underline flex items-center justify-center sm:justify-start gap-1 mt-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Upload / Change Profile Picture
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-full border border-slate-200">
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 rounded-full text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-[#8B63B5] text-white shadow-[0_4px_12px_rgba(139, 99, 181,0.25)]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <User className={`w-4 h-4 ${activeTab === 'profile' ? 'text-white' : 'text-[#475569]'}`} /> Personal
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-2 rounded-full text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#8B63B5] text-white shadow-[0_4px_12px_rgba(139, 99, 181,0.25)]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Sliders className={`w-4 h-4 ${activeTab === 'settings' ? 'text-white' : 'text-[#475569]'}`} /> Settings
            </button>
            <button
              onClick={() => setActiveTab('security')}
              className={`px-4 py-2 rounded-full text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'security'
                  ? 'bg-[#8B63B5] text-white shadow-[0_4px_12px_rgba(139, 99, 181,0.25)]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Lock className={`w-4 h-4 ${activeTab === 'security' ? 'text-white' : 'text-[#475569]'}`} /> Security
            </button>
          </div>
        </div>

        {/* TAB 1: PERSONAL DETAILS */}
        {activeTab === 'profile' && (
          <div className="card-white p-3.5 md:p-8 border border-slate-200 shadow-md space-y-4 md:space-y-6">
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-4">
              <User className="w-5 h-5 text-[#8B63B5]" />
              Personal Details & Bio
            </h2>

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:border-rose-600 focus:bg-white outline-none focus:ring-2 focus:ring-[#8B63B5]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:border-rose-600 focus:bg-white outline-none focus:ring-2 focus:ring-[#8B63B5]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      setEmailOtp('');
                      setEmailOtpSent(false);
                      setEmailOtpError('');
                    }}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:border-rose-600 focus:bg-white outline-none focus:ring-2 focus:ring-[#8B63B5]/20"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.email}</p>
                  )}
                  {isEmailChanged && (
                    <div className="mt-2 space-y-2">
                      <button
                        type="button"
                        onClick={handleSendEmailOtp}
                        disabled={sendingEmailOtp}
                        className="px-3 py-1.5 rounded-lg bg-[#8B63B5] hover:brightness-105 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                      >
                        {sendingEmailOtp ? 'Sending OTP...' : (emailOtpSent ? 'Resend OTP' : 'Send OTP')}
                      </button>
                      {emailOtpSent && (
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={emailOtp}
                          onChange={(e) => {
                            setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                            setEmailOtpError('');
                          }}
                          placeholder="Enter 6-digit OTP"
                          className="w-full px-3 py-2 bg-white border border-[#8B63B5]/50 rounded-xl text-xs font-mono font-bold tracking-widest text-slate-900 outline-none focus:border-[#8B63B5]"
                        />
                      )}
                      {emailOtpError && (
                        <p className="text-[11px] font-bold text-rose-600">{emailOtpError}</p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={formData.phone_number}
                    onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:border-rose-600 focus:bg-white outline-none focus:ring-2 focus:ring-[#8B63B5]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  Bio / Travel Preferences
                </label>
                <textarea
                  rows={3}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Share a short bio or your preferred hotel room choices..."
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:border-rose-600 focus:bg-white resize-none outline-none focus:ring-2 focus:ring-[#8B63B5]/20"
                />
              </div>

              <div className="flex justify-center pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-rose py-3 px-6 text-sm font-extrabold rounded-xl"
                >
                  {loading ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: SETTINGS & LANGUAGE PREFERENCES */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            
            {/* Language & Currency Card */}
            <div className="card-white p-3.5 md:p-8 border border-slate-200 shadow-md space-y-4 md:space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[#8B63B5]" />
                  Language & Currency Preferences
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Choose your preferred application display language and currency format
                </p>
              </div>

              {/* Language Selection */}
              <div className="space-y-3">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Languages className="w-4 h-4 text-[#8B63B5]" /> Display Language
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {languagesList.map((lang) => {
                    const isSelected = currentLang === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          changeLanguage(lang.code);
                          showToast(`Language changed to ${lang.name}!`);
                        }}
                        className={`p-3 rounded-2xl border text-left flex items-center justify-between transition-all ${
                          isSelected
                            ? 'bg-[#F4EFFA] border-rose-600 text-rose-900 ring-2 ring-[#8B63B5]/20 font-black'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 font-semibold'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-base">{lang.flag}</span>
                          <div className="truncate">
                            <div className="text-xs truncate">{lang.native}</div>
                            <div className="text-[10px] text-slate-400 truncate">{lang.name}</div>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#8B63B5] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Currency Selection */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-[#8B63B5]" /> Preferred Currency
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {currenciesList.map((curr) => {
                    const isSelected = currentCurrency === curr.code;
                    return (
                      <button
                        key={curr.code}
                        type="button"
                        onClick={() => {
                          changeCurrency(curr.code);
                          showToast(`Currency set to ${curr.code} (${curr.symbol})!`);
                        }}
                        className={`p-3 rounded-2xl border text-center transition-all ${
                          isSelected
                            ? 'bg-[#F4EFFA] border-rose-600 text-rose-900 ring-2 ring-[#8B63B5]/20 font-black'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 font-semibold'
                        }`}
                      >
                        <div className="text-lg font-black text-[#8B63B5]">{curr.symbol}</div>
                        <div className="text-xs font-bold">{curr.code}</div>
                        <div className="text-[9.5px] text-slate-400 truncate">{curr.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Notification Preferences Card */}
            <div className="card-white p-3.5 md:p-8 border border-slate-200 shadow-md space-y-4 md:space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#8B63B5]" />
                  Notification Preferences
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Manage how GoOnStay alerts and updates are delivered to you
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900">Email Booking Receipts</h4>
                    <p className="text-[11px] text-slate-500">Receive instant booking confirmations and e-receipts via email</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifications.email}
                    disabled={savingNotifications}
                    onChange={() => toggleNotification('email')}
                    className="w-5 h-5 accent-rose-600 rounded cursor-pointer disabled:opacity-50"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900">Promotional Discounts & Deals</h4>
                    <p className="text-[11px] text-slate-500">Get exclusive hotel discount codes and seasonal offers</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifications.promo}
                    disabled={savingNotifications}
                    onChange={() => toggleNotification('promo')}
                    className="w-5 h-5 accent-rose-600 rounded cursor-pointer disabled:opacity-50"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900">WhatsApp Booking Alerts</h4>
                    <p className="text-[11px] text-slate-500">Receive check-in details & directions directly on WhatsApp</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifications.whatsapp}
                    disabled={savingNotifications}
                    onChange={() => toggleNotification('whatsapp')}
                    className="w-5 h-5 accent-rose-600 rounded cursor-pointer disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: SECURITY & PASSWORD */}
        {activeTab === 'security' && (
          <div className="card-white p-3.5 md:p-8 border border-slate-200 shadow-md space-y-4 md:space-y-6">
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-4">
              <Lock className="w-5 h-5 text-[#8B63B5]" />
              Account Security & Password
            </h2>

            <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={passwords.old_password}
                  onChange={(e) => {
                    setPasswords({ ...passwords, old_password: e.target.value });
                    if (fieldErrors.old_password) setFieldErrors((prev) => ({ ...prev, old_password: '' }));
                  }}
                  placeholder="Enter old password"
                  className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-900 focus:bg-white outline-none transition-all ${
                    fieldErrors.old_password
                      ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20 bg-[#F4EFFA]/10 focus:border-rose-600'
                      : 'border-slate-300 focus:border-rose-600 focus:ring-2 focus:ring-[#8B63B5]/20'
                  }`}
                />
                <FieldError error={fieldErrors.old_password} />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={passwords.new_password}
                  onChange={(e) => {
                    setPasswords({ ...passwords, new_password: e.target.value });
                    if (fieldErrors.new_password) setFieldErrors((prev) => ({ ...prev, new_password: '' }));
                  }}
                  placeholder="Enter new password"
                  className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-900 focus:bg-white outline-none transition-all ${
                    fieldErrors.new_password
                      ? 'border-[#8B63B5] ring-2 ring-[#8B63B5]/20 bg-[#F4EFFA]/10 focus:border-rose-600'
                      : 'border-slate-300 focus:border-rose-600 focus:ring-2 focus:ring-[#8B63B5]/20'
                  }`}
                />
                <FieldError error={fieldErrors.new_password} />
              </div>

              <button
                type="submit"
                disabled={passLoading}
                className="btn-rose w-full py-3 text-xs uppercase tracking-wider font-extrabold rounded-xl"
              >
                {passLoading ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}

        {/* Logout Section */}
        <div className="pt-2 pb-20 md:pb-4">
          <button
            type="button"
            onClick={logout}
            className="w-full py-3 px-4 rounded-2xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            Log Out
          </button>
        </div>

      </div>
    </div>
  );
};

export default Profile;
