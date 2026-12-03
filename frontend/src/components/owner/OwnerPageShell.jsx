import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, BedDouble, CalendarCheck, Wallet, Star, MessageSquare,
  Crown, User, Landmark, Bell, TrendingUp, ClipboardList,
  ArrowLeft, Menu, ChevronRight
} from 'lucide-react';
import OwnerSidebar from './OwnerSidebar';
import NotificationBell from '../NotificationBell';

const OWNER_MENU_GROUPS = [
  {
    id: 'property_mgmt',
    title: 'Property Management',
    items: [
      { id: 'OVERVIEW', label: 'Dashboard', icon: TrendingUp },
      { id: 'PROPERTIES', label: 'My Hotels', icon: Building2 },
      { id: 'ROOM_OCCUPANCY', label: 'Room Status', icon: BedDouble },
      { id: 'TASKS', label: 'Tasks', icon: ClipboardList },
    ],
  },
  {
    id: 'booking_guests',
    title: 'Booking & Guests',
    items: [
      { id: 'BOOKED_ROOMS', label: 'Reservations', icon: CalendarCheck },
      { id: 'REVIEWS', label: 'Reviews', icon: Star },
      { id: 'TICKETS', label: 'Support Tickets', icon: MessageSquare },
    ],
  },
  {
    id: 'finance_perf',
    title: 'Finance & Performance',
    items: [
      { id: 'SETTLEMENTS', label: 'Settlements & Escrow', icon: Wallet },
      { id: 'ANALYTICS', label: 'Revenue & Analytics', icon: TrendingUp },
      { id: 'SUBSCRIPTION', label: 'Subscription', icon: Crown },
    ],
  },
  {
    id: 'account_settings',
    title: 'Account & Settings',
    items: [
      { id: 'SETTING_PROFILE', label: 'My Profile', icon: User },
      { id: 'SETTING_PAYOUT', label: 'Bank & Payouts', icon: Landmark },
      { id: 'SETTING_NOTIFICATIONS', label: 'Notifications', icon: Bell },
    ],
  },
];

const TAB_TO_ROUTE = {
  OVERVIEW: '/owner/dashboard/overview',
  PROPERTIES: '/owner/dashboard/properties',
  ROOM_OCCUPANCY: '/owner/dashboard/rooms',
  TASKS: '/owner/dashboard/tasks',
  BOOKED_ROOMS: '/owner/dashboard/reservations',
  REVIEWS: '/owner/dashboard/reviews',
  TICKETS: '/owner/dashboard/tickets',
  SETTLEMENTS: '/owner/dashboard/settlements',
  ANALYTICS: '/owner/dashboard/analytics',
  SUBSCRIPTION: '/owner/dashboard/subscription',
  SETTING_PROFILE: '/owner/dashboard/profile',
  SETTING_PAYOUT: '/owner/dashboard/payouts',
  SETTING_NOTIFICATIONS: '/owner/dashboard/notifications',
};

/**
 * OwnerPageShell – Shared Blue SaaS Sidebar + Topbar + Breadcrumbs for standalone Owner pages
 * (AddEditHotel, ManageRooms, AddEditRoom).
 */
const OwnerPageShell = ({
  title,
  subtitle,
  activeTab = 'PROPERTIES',
  breadcrumb = [],
  backTo = '/owner/dashboard/properties',
  headerActions = null,
  children,
}) => {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelectTab = (tabId) => {
    navigate(TAB_TO_ROUTE[tabId] || '/owner/dashboard/overview');
  };

  return (
    <div className="hotel-owner-panel min-h-screen overflow-x-clip bg-[#F8F9FB] text-slate-900 flex font-sans">
      <OwnerSidebar
        menuGroups={OWNER_MENU_GROUPS}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onHeaderClick={() => navigate('/owner/dashboard/overview')}
        title="GoOnStay"
        badgeText="HOTEL OWNER"
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex-1 min-w-0 min-h-screen flex flex-col py-3 sm:py-5 px-3.5 sm:px-6 lg:px-7 gap-3.5 sm:gap-5">
        {/* Topbar */}
        <div className="bg-white border border-slate-100 px-3 sm:px-6 py-2.5 sm:py-3.5 rounded-2xl shadow-xs flex flex-row items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => navigate(backTo)}
              className="p-2 rounded-xl bg-[#F4EFFA] text-[#8B63B5] hover:bg-[#EAE0F5] border border-[#E4D7F5] transition-colors cursor-pointer shrink-0"
              title="Go Back"
              aria-label="Go Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              {breadcrumb.length > 0 && (
                <div className="hidden sm:flex items-center gap-1 text-[11px] font-semibold text-slate-400 mb-0.5 flex-wrap">
                  {breadcrumb.map((item, idx) => (
                    <React.Fragment key={item.label}>
                      {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-300" />}
                      {item.to ? (
                        <button
                          type="button"
                          onClick={() => navigate(item.to)}
                          className="hover:text-[#8B63B5] transition-colors cursor-pointer"
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className="text-[#8B63B5] font-bold">{item.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
              <h1 className="text-sm sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
            <NotificationBell />
            {headerActions}
          </div>
        </div>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
};

export default OwnerPageShell;
