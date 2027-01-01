import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, BedDouble, CalendarCheck, IndianRupee,
  CheckCircle2, Clock, XCircle, Star, LogIn, LogOut,
  Plus, ArrowRight, Crown, Bell
} from 'lucide-react';

/**
 * OwnerOverviewBento – Compact single-screen Hotel Owner Dashboard (1366x768).
 * Zero graphs, zero charts, zero dummy data. Uses live backend state passed from OwnerDashboard.
 */
const OwnerOverviewBento = ({
  hotels = [],
  totalRooms = 0,
  bookings = [],
  confirmedBookings = [],
  netEarnings = 0,
  reviews = [],
  subscriptionData = null,
  ownerName = '',
  selectedHotelFilter = 'ALL',
  onSelectHotel,
  selectedDateProp,
  onDateChange,
  onSelectTab,
  onSelectBooking,
}) => {
  const [internalDate, setInternalDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const selectedDate = selectedDateProp ?? internalDate;
  const handleDateChange = (val) => {
    setInternalDate(val);
    onDateChange?.(val);
  };

  const parseDateKey = (raw) => {
    if (!raw) return '';
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const scopedBookings = useMemo(() => {
    if (!selectedHotelFilter || selectedHotelFilter === 'ALL') return bookings;
    return bookings.filter(
      (b) => String(b.hotel ?? b.hotel_id ?? b.hotel_details?.id) === String(selectedHotelFilter)
    );
  }, [bookings, selectedHotelFilter]);

  const scopedHotels = useMemo(() => {
    if (!selectedHotelFilter || selectedHotelFilter === 'ALL') return hotels;
    return hotels.filter((h) => String(h.id) === String(selectedHotelFilter));
  }, [hotels, selectedHotelFilter]);

  const stats = useMemo(() => {
    let confirmed = 0;
    let pending = 0;
    let cancelled = 0;
    let revenue = 0;
    let checkIns = 0;
    let checkOuts = 0;
    let occupied = 0;

    scopedBookings.forEach((b) => {
      const st = String(b.booking_status || b.status || '').toUpperCase();
      const pay = String(b.payment_status || '').toUpperCase();
      const amt = parseFloat(b.total_amount ?? b.total_price ?? 0) || 0;
      const roomsCount = Number(b.number_of_rooms || b.num_rooms || 1) || 1;
      const ci = parseDateKey(b.check_in);
      const co = parseDateKey(b.check_out);

      if (['CANCELLED', 'CANCEL_REQUESTED', 'REJECTED'].includes(st)) {
        cancelled += 1;
      } else if (['PENDING', 'AWAITING_PAYMENT', 'CREATED'].includes(st)) {
        pending += 1;
      } else {
        confirmed += 1;
        if (pay === 'PAID' || pay === 'CONFIRMED' || pay === 'CAPTURED') {
          revenue += amt;
        }
      }

      if (ci === selectedDate && st !== 'CANCELLED') checkIns += 1;
      if (co === selectedDate && st !== 'CANCELLED') checkOuts += 1;
      if (ci && co && ci <= selectedDate && selectedDate < co && st !== 'CANCELLED') {
        occupied += roomsCount;
      }
    });

    const computedRooms = scopedHotels.reduce(
      (sum, h) => sum + (Number(h.total_rooms ?? h.rooms_count ?? h.rooms?.length ?? 0) || 0),
      0
    );
    const effectiveRooms = selectedHotelFilter === 'ALL' ? (totalRooms || computedRooms) : computedRooms;
    const availableRooms = Math.max(0, effectiveRooms - occupied);

    const ratingVals = (Array.isArray(reviews) ? reviews : [])
      .map((r) => parseFloat(r.rating))
      .filter((n) => Number.isFinite(n) && n > 0);
    const avgRating = ratingVals.length > 0
      ? (ratingVals.reduce((a, b) => a + b, 0) / ratingVals.length).toFixed(1)
      : '0.0';

    return {
      totalHotels: scopedHotels.length,
      totalRooms: effectiveRooms,
      totalBookings: scopedBookings.length,
      revenue: selectedHotelFilter === 'ALL' && netEarnings > 0 ? netEarnings : revenue,
      confirmed: selectedHotelFilter === 'ALL' && confirmedBookings?.length > 0 ? confirmedBookings.length : confirmed,
      pending,
      cancelled,
      avgRating,
      totalReviews: ratingVals.length,
      checkIns,
      checkOuts,
      availableRooms,
      occupiedRooms: occupied,
    };
  }, [scopedBookings, scopedHotels, selectedDate, totalRooms, reviews, netEarnings, confirmedBookings, selectedHotelFilter]);

  const recentBookings = useMemo(() => scopedBookings.slice(0, 3), [scopedBookings]);
  const topHotels = useMemo(() => scopedHotels.slice(0, 3), [scopedHotels]);

  const currentPlan = subscriptionData?.currentPlan;
  const remainingDays = useMemo(() => {
    if (!currentPlan?.expiry_date) return null;
    const diff = new Date(currentPlan.expiry_date).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [currentPlan?.expiry_date]);

  const statusBadge = (st) => {
    const u = String(st || '').toUpperCase();
    if (['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(u)) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (['CANCELLED', 'CANCEL_REQUESTED', 'REJECTED'].includes(u)) {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  const displayName = ownerName || 'Hotel Owner';

  return (
    <div className="flex flex-col justify-between gap-4 min-h-[calc(100vh-115px)]">
      {/* Row 1: Welcome Header & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-2.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
            Welcome back, <span className="text-[#8B63B5]">{displayName}</span>
          </h2>
          <p className="text-[11px] text-slate-500 font-medium">
            Compact overview of your properties, reservations, and activity
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedHotelFilter}
            onChange={(e) => onSelectHotel?.(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#8B63B5] cursor-pointer"
          >
            <option value="ALL">All Hotels ({hotels.length})</option>
            {hotels.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#8B63B5] cursor-pointer"
          />
        </div>
      </div>

      {/* Row 2: Primary Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Hotels', value: stats.totalHotels, icon: Building2, tone: 'bg-[#F4EFFA] text-[#8B63B5]' },
          { label: 'Total Rooms', value: stats.totalRooms, icon: BedDouble, tone: 'bg-sky-50 text-sky-600' },
          { label: 'Total Bookings', value: stats.totalBookings, icon: CalendarCheck, tone: 'bg-indigo-50 text-indigo-600' },
          { label: 'Total Revenue', value: `₹${Number(stats.revenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, icon: IndianRupee, tone: 'bg-emerald-50 text-emerald-600' },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-2xs flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-slate-500">{label}</p>
              <p className="text-lg sm:text-xl font-black text-slate-900 leading-tight mt-0.5">{value}</p>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
              <Icon className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Row 3: Secondary Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Confirmed Bookings', value: stats.confirmed, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
          { label: 'Pending Bookings', value: stats.pending, icon: Clock, tone: 'text-amber-600 bg-amber-50' },
          { label: 'Cancelled Bookings', value: stats.cancelled, icon: XCircle, tone: 'text-rose-600 bg-rose-50' },
          { label: `Avg Rating (${stats.totalReviews} reviews)`, value: `${stats.avgRating} ★`, icon: Star, tone: 'text-amber-500 bg-amber-50' },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200/80 px-4 py-2.5 shadow-2xs flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 truncate">{label}</p>
              <p className="text-base sm:text-lg font-black text-slate-900 leading-tight mt-0.5">{value}</p>
            </div>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
              <Icon className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Row 4: Today's Activity Strip */}
      <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-2.5 shadow-2xs grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Today's Check-ins", value: stats.checkIns, icon: LogIn, color: 'text-[#8B63B5]' },
          { label: "Today's Check-outs", value: stats.checkOuts, icon: LogOut, color: 'text-sky-600' },
          { label: 'Available Rooms', value: stats.availableRooms, icon: BedDouble, color: 'text-emerald-600' },
          { label: 'Occupied Rooms', value: stats.occupiedRooms, icon: Building2, color: 'text-indigo-600' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-2.5">
            <Icon className={`w-4 h-4 shrink-0 ${color}`} />
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-base font-black text-slate-900">{value}</span>
              <span className="text-[11px] font-bold text-slate-500 truncate">{label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Row 5: Recent Bookings (60%) & My Hotels (40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">Recent Bookings</h3>
            <button
              type="button"
              onClick={() => onSelectTab?.('BOOKED_ROOMS')}
              className="text-[11px] font-black text-[#8B63B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentBookings.length === 0 ? (
            <div className="text-xs text-slate-500 font-medium py-5 text-center">No bookings found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-100">
                  <tr>
                    <th className="py-1.5 pr-2">Booking ID</th>
                    <th className="py-1.5 px-2">Guest</th>
                    <th className="py-1.5 px-2">Amount</th>
                    <th className="py-1.5 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentBookings.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => onSelectBooking?.(b)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-2 pr-2 font-mono font-bold text-slate-800 whitespace-nowrap">
                        #{b.booking_id || b.id}
                      </td>
                      <td className="py-2 px-2 font-semibold text-slate-900 truncate max-w-[160px]">
                        {b.guest_name || b.customer_name || 'Guest'}
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-900 whitespace-nowrap">
                        ₹{Number(b.total_amount ?? b.total_price ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border uppercase ${statusBadge(b.booking_status || b.status)}`}>
                          {b.booking_status || b.status || 'PENDING'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">My Hotels</h3>
            <button
              type="button"
              onClick={() => onSelectTab?.('PROPERTIES')}
              className="text-[11px] font-black text-[#8B63B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {topHotels.length === 0 ? (
            <div className="text-xs text-slate-500 font-medium py-5 text-center">No hotels listed yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {topHotels.map((h) => {
                const hRooms = Number(h.total_rooms ?? h.rooms_count ?? h.rooms?.length ?? 0) || 0;
                const hAvail = Number(h.available_rooms ?? hRooms);
                return (
                  <div key={h.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{h.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{h.city || 'India'}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-slate-800">{hRooms} Rooms</span>
                      <span className="block text-[10px] font-semibold text-emerald-700">{hAvail} Available</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Row 6: Subscription & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F4EFFA] text-[#8B63B5] flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-slate-900 truncate">
                  {currentPlan?.name || 'No Active Plan'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${currentPlan?.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                  {currentPlan?.status || 'INACTIVE'}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                {currentPlan?.expiry_date
                  ? `Expires: ${new Date(currentPlan.expiry_date).toLocaleDateString('en-IN')}${remainingDays !== null ? ` • ${remainingDays} days left` : ''}`
                  : 'Select a plan to unlock full listing features'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab?.('SUBSCRIPTION')}
            className="px-3 py-1.5 rounded-xl bg-[#F4EFFA] hover:bg-[#8B63B5] text-[#8B63B5] hover:text-white border border-[#E4D7F5] text-[11px] font-black transition-colors cursor-pointer shrink-0"
          >
            Manage Subscription
          </button>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/owner/hotels/new"
              className="px-3 py-1.5 rounded-xl bg-[#8B63B5] hover:bg-[#764EA0] text-white text-[11px] font-black inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Hotel
            </Link>
            <button
              type="button"
              onClick={() => onSelectTab?.('PROPERTIES')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <BedDouble className="w-3.5 h-3.5" /> Add Room
            </button>
            <button
              type="button"
              onClick={() => onSelectTab?.('BOOKED_ROOMS')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <CalendarCheck className="w-3.5 h-3.5" /> Manage Bookings
            </button>
          </div>
          {stats.pending > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab?.('BOOKED_ROOMS')}
              className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Bell className="w-3 h-3" /> {stats.pending} Pending
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OwnerOverviewBento;
