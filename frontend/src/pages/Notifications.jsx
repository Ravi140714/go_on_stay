import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Clock, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { notificationService } from '../services';
import { useAuth } from '../context/AuthContext';

const Notifications = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await notificationService.getNotifications();
      const list = data?.results || (Array.isArray(data) ? data : []);
      setNotifications(list);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, [user]);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all notifications read:', err);
    }
  };

  const getNotificationTargetUrl = (n) => {
    if (!n) return user?.role === 'HOTEL_OWNER' ? '/owner/dashboard' : '/my-bookings';
    const text = `${n.title || ''} ${n.message || n.body || ''}`;

    const bookingMatch = text.match(/#?([A-Za-z]{2,4}-\d{4}-[A-Za-z0-9]+)/i) || text.match(/#([A-Za-z0-9_-]+)/);
    const rawBookingId =
      n.booking_id ||
      n.booking?.booking_id ||
      n.booking?.id ||
      n.data?.booking_id ||
      (bookingMatch ? bookingMatch[1] : null);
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

    if (isAdmin && (n.notification_type === 'PAYOUT_DUE' || isPayoutType)) {
      return bookingId
        ? `/admin/dashboard?tab=SETTLEMENTS&search=${encodeURIComponent(bookingId)}&highlight=${encodeURIComponent(bookingId)}`
        : '/admin/dashboard?tab=SETTLEMENTS&filter=ELIGIBLE';
    }

    if (isOwner && isPayoutType) {
      return bookingId
        ? `/owner/dashboard/settlements?search=${encodeURIComponent(bookingId)}&highlight=${encodeURIComponent(bookingId)}`
        : '/owner/dashboard/settlements';
    }

    if (isOwner && isOwnerBookingType) {
      return bookingId
        ? `/owner/dashboard/reservations?search=${encodeURIComponent(bookingId)}&bookingId=${encodeURIComponent(bookingId)}`
        : '/owner/dashboard/reservations';
    }

    if (isOwner && isHotelApprovalType) {
      return '/owner/dashboard/properties';
    }

    if (bookingId) {
      return `/my-bookings?search=${encodeURIComponent(bookingId)}&bookingId=${encodeURIComponent(bookingId)}&highlight=${encodeURIComponent(bookingId)}`;
    }

    return isOwner ? '/owner/dashboard/properties' : '/my-bookings';
  };

  const handleOpenNotification = (n) => {
    if (!n.is_read) handleMarkAsRead(n.id);
    navigate(getNotificationTargetUrl(n));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-[#F7F7F7] pb-24 pt-4 px-3 sm:px-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Notifications</h1>
            <p className="text-xs text-slate-500">
              {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            </p>
          </div>
        </div>

        {notifications.length > 0 && unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            className="text-xs font-bold text-[#8B63B5] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs font-semibold text-slate-500">
          Loading notifications...
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No notifications yet</p>
          <p className="text-xs text-slate-500">Booking updates, stay reminders, and alerts will appear here.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleOpenNotification(n)}
              className={`bg-white rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                n.is_read ? 'border-slate-200/80' : 'border-[#8B63B5]/40 bg-[#F4EFFA]/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{n.title || 'Notification'}</h3>
                {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#8B63B5] shrink-0 mt-1.5" />}
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message || n.body || ''}</p>
              <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-100">
                {n.created_at ? (
                  <p className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(n.created_at).toLocaleString('en-IN')}
                  </p>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkAsRead(n.id);
                      }}
                      className="text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenNotification(n);
                    }}
                    className="text-[#8B63B5] hover:underline cursor-pointer"
                  >
                    View Details →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;
