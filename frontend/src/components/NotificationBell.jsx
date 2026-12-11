import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell, CheckCheck, Clock, Sparkles, Volume2, X, ShieldCheck, CheckCircle2,
  ArrowRight, ExternalLink, CreditCard, Building2, FileText, Tag
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { notificationService } from '../services/common/notificationService';
import { useAuth } from '../context/AuthContext';
import { requestFcmToken, onForegroundMessage } from '../services/firebase';

// Centralized singleton polling & shared state across all NotificationBell instances
const POLL_INTERVAL_MS = 30000;
let globalUnreadPromise = null;
let lastUnreadFetchTime = 0;
let cachedUnreadCount = 0;
let sharedIntervalId = null;
let sharedVisibilityHandler = null;
const unreadSubscribers = new Set();

const notifyUnreadSubscribers = (count) => {
  cachedUnreadCount = count;
  unreadSubscribers.forEach((cb) => cb(count));
};

const getSharedUnreadCount = async (force = false) => {
  const now = Date.now();
  if (!force && now - lastUnreadFetchTime < POLL_INTERVAL_MS - 1000 && !globalUnreadPromise) {
    return cachedUnreadCount;
  }
  if (globalUnreadPromise) {
    return globalUnreadPromise;
  }
  globalUnreadPromise = notificationService.getUnreadCount()
    .then((data) => {
      lastUnreadFetchTime = Date.now();
      const count = data.unread_count || 0;
      notifyUnreadSubscribers(count);
      return count;
    })
    .catch(() => cachedUnreadCount)
    .finally(() => {
      globalUnreadPromise = null;
    });
  return globalUnreadPromise;
};

const startCentralizedPolling = () => {
  if (sharedIntervalId) return;
  if (typeof document === 'undefined' || !document.hidden) {
    getSharedUnreadCount();
  }
  sharedIntervalId = setInterval(() => {
    if (typeof document !== 'undefined' && !document.hidden) {
      getSharedUnreadCount();
    }
  }, POLL_INTERVAL_MS);

  sharedVisibilityHandler = () => {
    if (typeof document !== 'undefined' && !document.hidden) {
      getSharedUnreadCount();
    }
  };
  document.addEventListener('visibilitychange', sharedVisibilityHandler);
};

const stopCentralizedPolling = () => {
  if (sharedIntervalId) {
    clearInterval(sharedIntervalId);
    sharedIntervalId = null;
  }
  if (sharedVisibilityHandler) {
    document.removeEventListener('visibilitychange', sharedVisibilityHandler);
    sharedVisibilityHandler = null;
  }
  globalUnreadPromise = null;
  lastUnreadFetchTime = 0;
  cachedUnreadCount = 0;
};

const NotificationBell = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const getNotificationTargetUrl = (n) => {
    if (!n) return user?.role === 'HOTEL_OWNER' ? '/owner/dashboard' : '/my-bookings';
    const text = `${n.title || ''} ${n.message || ''}`;
    
    // Extract booking ID (matches #KH-2026-19026A or KH-2026-19026A or #98)
    const bookingMatch = text.match(/#?([A-Za-z]{2,4}-\d{4}-[A-Za-z0-9]+)/i) || text.match(/#([A-Za-z0-9_-]+)/);
    const rawBookingId = n.booking_id || n.booking?.booking_id || n.booking?.id || n.data?.booking_id || (bookingMatch ? bookingMatch[1] : null);
    const bookingId = rawBookingId ? String(rawBookingId).replace(/^#/, '').trim() : null;

    const isPayoutType = 
      n.notification_type === 'PAYOUT_DUE' ||
      n.notification_type === 'PAYOUT_DISBURSED' ||
      n.notification_type === 'PAYOUT_HOLD' ||
      n.notification_type === 'PAYOUT_RELEASED' ||
      /payout|escrow|settlement|holding period|matured/i.test(text);

    const isOwner = user?.role === 'HOTEL_OWNER' || user?.is_owner;
    const isAdmin = user?.role === 'ADMIN' || user?.is_superuser;

    const isOwnerBookingType = 
      n.notification_type === 'NEW_BOOKING_OWNER' ||
      n.notification_type === 'BOOKING_CANCELLED_OWNER' ||
      (/booking/i.test(text) && /hotel|room|guest|reserved/i.test(text) && isOwner);

    const isHotelApprovalType = 
      n.notification_type === 'HOTEL_APPROVED' ||
      n.notification_type === 'HOTEL_REJECTED' ||
      /hotel approved|hotel rejected/i.test(text);

    // 1. Admin Payout Due notification
    if (isAdmin && (n.notification_type === 'PAYOUT_DUE' || isPayoutType)) {
      return bookingId 
        ? `/admin/dashboard?tab=SETTLEMENTS&search=${encodeURIComponent(bookingId)}&highlight=${encodeURIComponent(bookingId)}`
        : '/admin/dashboard?tab=SETTLEMENTS&filter=ELIGIBLE';
    }

    // 2. Owner Payout / Escrow notification (e.g. Payout Hold Released)
    if (isOwner && isPayoutType) {
      return bookingId 
        ? `/owner/dashboard/settlements?search=${encodeURIComponent(bookingId)}&highlight=${encodeURIComponent(bookingId)}`
        : '/owner/dashboard/settlements';
    }

    // 3. Owner Booking notification (e.g. New Booking, Cancelled)
    if (isOwner && isOwnerBookingType) {
      return bookingId 
        ? `/owner/dashboard/reservations?search=${encodeURIComponent(bookingId)}&bookingId=${encodeURIComponent(bookingId)}`
        : '/owner/dashboard/reservations';
    }

    // 4. Hotel Verification
    if (isOwner && isHotelApprovalType) {
      return '/owner/dashboard/properties';
    }

    // 5. Customer Booking notifications
    if (bookingId) {
      return `/my-bookings?search=${encodeURIComponent(bookingId)}&bookingId=${encodeURIComponent(bookingId)}&highlight=${encodeURIComponent(bookingId)}`;
    }

    return isOwner ? '/owner/dashboard/properties' : '/my-bookings';
  };
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const onToggleNotifications = () => {
      setIsOpen((prev) => {
        const next = !prev;
        if (next && typeof fetchNotifications === 'function') {
          fetchNotifications();
        }
        return next;
      });
    };
    window.addEventListener('toggle-notifications', onToggleNotifications);
    return () => window.removeEventListener('toggle-notifications', onToggleNotifications);
  }, []);
  const [loading, setLoading] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [pushPermission, setPushPermission] = useState('default');
  const dropdownRef = useRef(null);
  const prevUnreadRef = useRef(0);

  useEffect(() => {
    if ("Notification" in window) {
      setPushPermission(window.Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      if (unreadSubscribers.size === 0) {
        stopCentralizedPolling();
      }
      return;
    }

    unreadSubscribers.add(setUnreadCount);
    setUnreadCount(cachedUnreadCount);
    startCentralizedPolling();

    return () => {
      unreadSubscribers.delete(setUnreadCount);
      if (unreadSubscribers.size === 0) {
        stopCentralizedPolling();
      }
    };
  }, [user]);

  // Firebase Cloud Messaging Push Listener
  useEffect(() => {
    if (user) {
      const unsubscribe = onForegroundMessage((payload) => {
        const title = payload.notification?.title || payload.data?.title || '🔥 GoOnStay Alert';
        const body = payload.notification?.body || payload.data?.body || 'New live update received.';
        playNotificationTone();
        triggerNativePushNotification(title, body);
        fetchUnreadCount();
      });
      return () => unsubscribe();
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Audio chime tone for realistic notification sound
  const playNotificationTone = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc1.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(880, ctx.currentTime);
      osc2.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12); // D6

      gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.45);
      osc2.stop(ctx.currentTime + 0.45);
    } catch (e) {
      console.debug('Notification audio playback error:', e);
    }
  };

  const triggerNativePushNotification = async (title, body) => {
    if (!("Notification" in window)) {
      console.warn('[Notification] Notifications not supported in this browser.');
      return;
    }

    try {
      let perm = window.Notification.permission;
      if (perm !== "granted") {
        perm = await window.Notification.requestPermission();
        setPushPermission(perm);
        if (perm !== "granted") {
          console.warn('[Notification] Permission not granted:', perm);
          return;
        }
      }

      // Haptic vibration feedback for mobile devices
      if ("vibrate" in navigator) {
        try {
          navigator.vibrate([200, 100, 200]);
        } catch (e) {}
      }

      const options = {
        body: body,
        icon: '/home-logo.png',
        badge: '/home-logo.png',
        vibrate: [200, 100, 200],
        tag: 'bmr-notif-' + Date.now(),
        renotify: true,
        requireInteraction: true,
        data: { url: window.location.origin }
      };

      let shown = false;

      // 1. Primary for Mobile Android: ServiceWorker Registration showNotification
      // In Android Chrome, window.Notification constructor is FORBIDDEN. ServiceWorker is mandatory.
      if ('serviceWorker' in navigator) {
        try {
          let reg = await navigator.serviceWorker.getRegistration();
          if (!reg) {
            reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
          }
          await navigator.serviceWorker.ready;

          if (reg && reg.showNotification) {
            await reg.showNotification(title, options);
            shown = true;
            console.log('[Notification] Displayed in Android status bar via ServiceWorker!');
          }

          // Direct postMessage trigger to service worker
          if (reg && reg.active) {
            reg.active.postMessage({ type: 'SHOW_NOTIFICATION', title, body });
          }
        } catch (swErr) {
          console.warn('[Notification] ServiceWorker display error:', swErr);
        }
      }

      // 2. Desktop Browser fallback (Only if SW showNotification was not supported and NOT Android Chrome)
      if (!shown) {
        try {
          new window.Notification(title, {
            body: body,
            icon: '/home-logo.png',
            badge: '/home-logo.png'
          });
          console.log('[Notification] Displayed via window.Notification (desktop)');
        } catch (winErr) {
          console.warn('[Notification] window.Notification fallback error:', winErr?.message);
        }
      }
    } catch (err) {
      console.error('[Notification] Global trigger error:', err);
    }
  };

  const requestBrowserPushPermission = async () => {
    if (!("Notification" in window)) return;
    try {
      const token = await requestFcmToken();
      if (token) {
        setFcmToken(token);
        setPushPermission('granted');
        triggerNativePushNotification(
          "🔥 Firebase Push Notifications Activated!",
          "Firebase Cloud Messaging is live for instant stay alerts, hotel approvals, and booking updates."
        );
      } else {
        const perm = await window.Notification.requestPermission();
        setPushPermission(perm);
      }
    } catch (e) {
      console.error('Failed to request notification permission:', e);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const newCount = await getSharedUnreadCount();
      
      // If unread count increased, fetch latest notification and trigger native push
      if (newCount > prevUnreadRef.current && prevUnreadRef.current !== 0) {
        const listData = await notificationService.getNotifications();
        const list = listData.results || listData || [];
        const latest = list[0];
        if (latest && !latest.is_read) {
          playNotificationTone();
          triggerNativePushNotification(latest.title, latest.message);
        }
      }

      prevUnreadRef.current = newCount;
      setUnreadCount(newCount);
    } catch (err) {
      console.error('Failed to fetch unread notification count:', err);
    }
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const data = await notificationService.getNotifications();
      const rawList = data.results || data || [];
      const isCustomer = !user?.role || user?.role === 'CUSTOMER';
      const list = isCustomer
        ? rawList.filter((n) => {
            const type = (n.notification_type || '').toUpperCase();
            const text = `${n.title || ''} ${n.message || ''}`;
            const isPayoutOrAdmin =
              type.startsWith('PAYOUT_') ||
              type === 'NEW_BOOKING_OWNER' ||
              type === 'BOOKING_CANCELLED_OWNER' ||
              type === 'HOTEL_APPROVED' ||
              type === 'HOTEL_REJECTED' ||
              /payout|escrow|settlement|host payout/i.test(text);
            return !isPayoutOrAdmin;
          })
        : rawList;
      setNotifications(list);
      setUnreadCount(list.filter(n => !n.is_read).length);
    } catch (err) {
      console.error('Failed to fetch notifications list:', err);
    } finally {
      setLoading(false);
    }
  };



  const handleToggle = () => {
    if (!isOpen) {
      fetchNotifications();
    }
    setIsOpen(!isOpen);
  };

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      cachedUnreadCount = 0;
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all read:', err);
    }
  };

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      const diffSec = Math.floor((new Date() - d) / 1000);
      if (diffSec < 60) return 'Just now';
      if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
      if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
      return `${Math.floor(diffSec / 86400)}d ago`;
    } catch (e) {
      return dateStr;
    }
  };

  useEffect(() => {
    if (selectedNotification) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedNotification]);

  if (!user) return null;

  return (
    <div className="relative flex items-center" ref={dropdownRef}>

      {/* Bell Button (Only if user logged in) */}
      {user && (
        <button
          onClick={handleToggle}
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
          aria-expanded={isOpen}
          aria-haspopup="true"
          className="relative w-8 h-8 rounded-full bg-white hover:bg-[#F8FAFC] text-[#475569] transition-all cursor-pointer border border-[#E2E8F0] shadow-2xs flex items-center justify-center shrink-0"
          title="Notifications & Stay Reminders"
        >
          <Bell className="w-3.5 h-3.5 text-[#475569]" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#8B63B5] ring-2 ring-white shadow-sm"
              aria-hidden="true"
            />
          )}
        </button>
      )}

      {/* Dropdown Popover */}
      {user && isOpen && createPortal(
        <div
          role="region"
          aria-label="Notifications Panel"
          className="fixed inset-x-3 top-16 bottom-20 md:inset-auto md:right-6 md:top-16 md:w-96 md:max-h-[75vh] flex flex-col rounded-2xl md:rounded-3xl bg-white border border-slate-300 shadow-2xl p-4 animate-in fade-in zoom-in-95 duration-200 z-[9998] text-left overflow-y-auto"
        >
          
          {/* Header */}
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-xl bg-[#F4EFFA] text-[#8B63B5]">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">Live Push Alerts</h4>
                <p className="text-[10px] text-slate-400 font-bold">Stay reminders, bookings & approvals</p>
              </div>
            </div>

            {(unreadCount > 0 || notifications.length > 0) && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="text-[11px] font-extrabold text-[#8B63B5] hover:text-[#764EA0] flex items-center gap-1 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>


          {/* Browser Native Push Permission Banner */}
          {pushPermission !== 'granted' && (
            <div className="mb-3 p-2.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Volume2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-bold text-[11px] truncate">Enable Desktop Push Notifications</span>
              </div>
              <button
                onClick={requestBrowserPushPermission}
                className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-[10px] shrink-0 cursor-pointer shadow-xs"
              >
                Enable
              </button>
            </div>
          )}

          {/* List */}
          {loading ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-[11px] font-bold text-slate-400">Loading alerts...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-600">No Notifications Yet</p>
              <p className="text-[10px] text-slate-400 max-w-xs mx-auto">
                Real-time alerts for hotel bookings, stay reminders, and approvals will appear here.
              </p>
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) handleMarkAsRead(n.id);
                    setIsOpen(false);
                    navigate(getNotificationTargetUrl(n));
                  }}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer space-y-1.5 relative ${
                    n.is_read
                      ? 'bg-slate-50/60 border-slate-100 text-slate-600'
                      : 'bg-[#F4EFFA]/50 border-[#E4D7F5]/80 text-slate-900 shadow-2xs hover:bg-[#F4EFFA]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="text-xs font-black leading-snug flex items-center gap-1.5">
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#8B63B5] shrink-0"></span>}
                      {n.title}
                    </h5>
                    <span className="text-[10px] font-bold text-slate-400 shrink-0 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatTimeAgo(n.created_at)}
                    </span>
                  </div>

                  <p className="text-[11px] font-semibold text-slate-600 leading-relaxed whitespace-pre-line">
                    {n.message}
                  </p>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100/80 text-[10px] font-bold text-slate-500">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!n.is_read) handleMarkAsRead(n.id);
                        setIsOpen(false);
                        setSelectedNotification(n);
                      }}
                      className="text-teal-600 font-extrabold hover:underline cursor-pointer flex items-center gap-1"
                    >
                      View Details →
                    </button>

                    {!n.is_read && (
                      <button
                        onClick={(e) => handleMarkAsRead(n.id, e)}
                        aria-label={`Mark notification "${n.title || ''}" as read`}
                        className="text-[#8B63B5] hover:text-[#764EA0] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}

      {/* DEDICATED NOTIFICATION DETAILS MODAL: OPENS ONLY THE SPECIFIC SELECTED NOTIFICATION */}
      {selectedNotification && (() => {
        const text = `${selectedNotification.title || ''} ${selectedNotification.message || ''}`;
        const bookingMatch = text.match(/#?([A-Za-z]{2,4}-\d{4}-[A-Za-z0-9]+)/i) || text.match(/#([A-Za-z0-9_-]+)/);
        const rawBookingId = selectedNotification.booking_id || selectedNotification.booking?.booking_id || selectedNotification.booking?.id || (bookingMatch ? bookingMatch[1] : null);
        const bookingId = rawBookingId ? String(rawBookingId).replace(/^#/, '').trim() : null;
        
        const amountMatch = text.match(/(?:Net amount:?\s*|refund of\s*|amount:?\s*|₹\s*)([₹Rs.]*\s*[0-9,]+(?:\.[0-9]{1,2})?)/i);
        const amountStr = amountMatch ? amountMatch[1].replace(/[₹\s]|Rs\.?/gi, '').trim() : null;

        const isRefund = /refund|reversal|cancelled/i.test(text);
        const isPayout = /payout|settlement|disburs/i.test(text);
        const amountLabel = isRefund ? 'Refund Amount' : isPayout ? 'Net Released Payout Amount' : 'Amount';

        const hotelMatch = text.match(/hotel\s*['"]?([^'"]+)['"]?/i);
        const hotelName = hotelMatch ? hotelMatch[1] : null;

        const targetUrl = getNotificationTargetUrl(selectedNotification);
        const isOwner = user?.role === 'HOTEL_OWNER' || user?.is_owner;

        const modalContent = (
          <div 
            className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-950/75 backdrop-blur-xs p-4 sm:p-6"
            onClick={() => setSelectedNotification(null)}
          >
            <div className="min-h-full flex items-center justify-center py-4 sm:py-8">
              <div 
                className="relative bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200 space-y-5 text-slate-900 text-left my-auto"
                onClick={(e) => e.stopPropagation()}
              >
              
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      Notification Details
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 mt-1 leading-snug">
                      {selectedNotification.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-bold flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {formatTimeAgo(selectedNotification.created_at)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedNotification(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Message Body */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2">
                <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedNotification.message}
                </p>
              </div>

              {/* Extracted Itemized Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {bookingId && (
                  <div className="p-3 rounded-2xl bg-[#F4EFFA]/70 border border-[#E4D7F5] space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-sky-700 block">Booking Reference</span>
                    <span className="font-black font-mono text-sky-950 text-sm">#{bookingId}</span>
                  </div>
                )}
                {hotelName && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Hotel / Property</span>
                    <span className="font-black text-slate-900 text-sm capitalize">{hotelName}</span>
                  </div>
                )}
                {amountStr && (
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-0.5 sm:col-span-2">
                    <span className="text-[10px] font-black uppercase text-emerald-700 block">{amountLabel}</span>
                    <span className="font-black font-mono text-emerald-950 text-base">₹{amountStr}</span>
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedNotification(null)}
                  className="px-5 py-2.5 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const url = targetUrl;
                    setSelectedNotification(null);
                    navigate(url);
                  }}
                  className="px-6 py-2.5 rounded-full bg-[#8B63B5] hover:bg-sky-700 text-white text-xs font-black shadow-md shadow-sky-600/20 flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <span>{isOwner ? 'Open Full Statement Record' : 'Open Booking Details'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>
        </div>
        );

        return typeof document !== 'undefined'
          ? createPortal(modalContent, document.body)
          : modalContent;
      })()}
    </div>
  );
};

export default NotificationBell;
