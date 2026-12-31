import React, { useState, useMemo } from 'react';
import {
  ArrowRight, ArrowUpRight, BedDouble, CalendarCheck,
  LogIn, LogOut, Search, Users
} from 'lucide-react';

/**
 * OwnerOverviewBento – Clean Hotel Owner Dashboard layout.
 * Uses 100% live OwnerDashboard state (zero dummy/hardcoded data).
 */
const OwnerOverviewBento = ({
  hotels = [],
  totalRooms = 0,
  bookings = [],
  confirmedBookings = [],
  netEarnings = 0,
  onSelectTab,
  onSelectBooking,
}) => {
  const [bookingSubTab, setBookingSubTab] = useState('ARRIVALS'); // 'ARRIVALS' | 'DEPARTURE'
  const [bookingSearch, setBookingSearch] = useState('');

  const toLocalKey = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const parseKey = (raw) => {
    if (!raw) return '';
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    return isNaN(d.getTime()) ? s.slice(0, 10) : toLocalKey(d);
  };

  const todayKey = useMemo(() => toLocalKey(new Date()), []);

  // Last 7 days keys (Sun–Sat style rolling 7 days ending today)
  const last7Days = useMemo(() => {
    const arr = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      arr.push({
        key: toLocalKey(d),
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        revenue: 0,
        guests: 0,
        booked: 0,
      });
    }
    return arr;
  }, []);

  // Top KPI stats (this week vs previous week)
  const kpiStats = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const inRange = (dateStr, minDaysAgo, maxDaysAgo) => {
      const k = parseKey(dateStr);
      if (!k) return false;
      const d = new Date(`${k}T00:00:00`);
      if (isNaN(d.getTime())) return false;
      const diff = Math.floor((now - d) / (1000 * 60 * 60 * 24));
      return diff >= minDaysAgo && diff <= maxDaysAgo;
    };

    let arrivalsThis = 0, arrivalsPrev = 0;
    let departuresThis = 0, departuresPrev = 0;
    let bookingsThis = 0, bookingsPrev = 0;
    let bookedRoomsToday = 0;
    let totalGuestsToday = 0;

    bookings.forEach((b) => {
      const st = String(b.booking_status || b.status || '').toUpperCase();
      const isCancelled = st === 'CANCELLED' || st === 'REFUNDED';
      if (isCancelled) return;

      if (inRange(b.check_in, 0, 6)) arrivalsThis += 1;
      if (inRange(b.check_in, 7, 13)) arrivalsPrev += 1;
      if (inRange(b.check_out, 0, 6)) departuresThis += 1;
      if (inRange(b.check_out, 7, 13)) departuresPrev += 1;
      if (inRange(b.created_at || b.check_in, 0, 6)) bookingsThis += 1;
      if (inRange(b.created_at || b.check_in, 7, 13)) bookingsPrev += 1;

      const ci = parseKey(b.check_in);
      const co = parseKey(b.check_out);
      if (ci && co && todayKey >= ci && todayKey < co) {
        bookedRoomsToday += Number(b.num_rooms || b.rooms_count || 1) || 1;
        totalGuestsToday += Number(b.guests || b.num_guests || b.guest_count || 1) || 1;
      }
    });

    const pct = (cur, prev) => {
      if (prev <= 0) return cur > 0 ? 100 : 0;
      return Math.round(((cur - prev) / prev) * 100);
    };

    const effectiveBooked = Math.min(totalRooms || bookedRoomsToday, bookedRoomsToday);
    const availableRooms = Math.max(0, (totalRooms || 0) - effectiveBooked);

    return {
      arrivalsThis,
      arrivalsPrev,
      arrivalsPct: pct(arrivalsThis, arrivalsPrev),
      departuresThis,
      departuresPrev,
      departuresPct: pct(departuresThis, departuresPrev),
      bookingsThis,
      bookingsPrev,
      bookingsPct: pct(bookingsThis, bookingsPrev),
      bookedRoomsToday: effectiveBooked,
      availableRooms,
      totalGuestsToday,
    };
  }, [bookings, totalRooms, todayKey]);

  // Populate 7-day chart series from live bookings
  const chartDays = useMemo(() => {
    const map = new Map(last7Days.map((d) => [d.key, { ...d }]));
    bookings.forEach((b) => {
      const st = String(b.booking_status || b.status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'REFUNDED') return;
      const key = parseKey(b.created_at || b.check_in);
      const bucket = map.get(key);
      if (!bucket) return;
      bucket.revenue += parseFloat(b.total_amount || b.total_price || 0) || 0;
      bucket.guests += Number(b.guests || b.num_guests || b.guest_count || 1) || 1;
      bucket.booked += Number(b.num_rooms || b.rooms_count || 1) || 1;
    });
    return Array.from(map.values());
  }, [bookings, last7Days]);

  const maxRev = Math.max(1, ...chartDays.map((d) => d.revenue));
  const maxGuests = Math.max(1, ...chartDays.map((d) => d.guests));
  const maxRooms = Math.max(1, totalRooms || 1, ...chartDays.map((d) => d.booked));

  // Smooth SVG path for Guests area chart
  const guestW = 280;
  const guestH = 120;
  const guestPts = chartDays.map((d, i) => ({
    x: (i / Math.max(1, chartDays.length - 1)) * guestW,
    y: guestH - 12 - (d.guests / maxGuests) * (guestH - 28),
  }));
  const guestLine = guestPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const guestArea = `${guestLine} L ${guestW} ${guestH} L 0 ${guestH} Z`;

  // Filtered Today's Bookings table rows
  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings
      .filter((b) => {
        const ci = parseKey(b.check_in);
        const co = parseKey(b.check_out);
        if (bookingSubTab === 'ARRIVALS') {
          if (ci && ci !== todayKey) return false;
        } else {
          if (co && co !== todayKey) return false;
        }
        if (!q) return true;
        const name = String(b.guest_name || b.user_name || '').toLowerCase();
        const bid = String(b.booking_id || b.id || '').toLowerCase();
        const phone = String(b.guest_phone || b.phone || '').toLowerCase();
        return name.includes(q) || bid.includes(q) || phone.includes(q);
      })
      .slice(0, 6);
  }, [bookings, bookingSubTab, bookingSearch, todayKey]);

  const displayRows = filteredBookings.length > 0 ? filteredBookings : bookings.slice(0, 5);

  const calcNights = (ci, co) => {
    if (!ci || !co) return 1;
    const d1 = new Date(ci);
    const d2 = new Date(co);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 1;
    return Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  };

  return (
    <div className="space-y-4">
      {/* Row 1: Weekly KPIs + Today Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          {/* Arrival */}
          <div className="flex items-start gap-3 sm:pr-4">
            <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <LogIn className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Arrival <span className="text-slate-400">(This week)</span></p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900">{kpiStats.arrivalsThis}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${kpiStats.arrivalsPct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {kpiStats.arrivalsPct >= 0 ? `▲ +${kpiStats.arrivalsPct}%` : `▼ ${kpiStats.arrivalsPct}%`}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Previous week: <strong className="text-slate-700">{kpiStats.arrivalsPrev}</strong></p>
            </div>
          </div>

          {/* Departure */}
          <div className="flex items-start gap-3 pt-3 sm:pt-0 sm:px-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <LogOut className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Departure <span className="text-slate-400">(This week)</span></p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900">{kpiStats.departuresThis}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${kpiStats.departuresPct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {kpiStats.departuresPct >= 0 ? `▲ +${kpiStats.departuresPct}%` : `▼ ${kpiStats.departuresPct}%`}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Previous week: <strong className="text-slate-700">{kpiStats.departuresPrev}</strong></p>
            </div>
          </div>

          {/* Booking */}
          <div className="flex items-start gap-3 pt-3 sm:pt-0 sm:pl-4">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Booking <span className="text-slate-400">(This week)</span></p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900">{kpiStats.bookingsThis}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${kpiStats.bookingsPct >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {kpiStats.bookingsPct >= 0 ? `▲ +${kpiStats.bookingsPct}%` : `▼ ${kpiStats.bookingsPct}%`}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Previous week: <strong className="text-slate-700">{kpiStats.bookingsPrev}</strong></p>
            </div>
          </div>
        </div>

        {/* Today Activities */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <h3 className="text-xs font-bold text-slate-700 mb-3">Today Activities</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center items-start">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-sky-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
                {kpiStats.availableRooms}
              </div>
              <span className="text-[10px] font-semibold text-slate-500 mt-1.5 leading-tight">Room Available</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                {kpiStats.bookedRoomsToday}
              </div>
              <span className="text-[10px] font-semibold text-slate-500 mt-1.5 leading-tight">Room Booked</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-indigo-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
                {kpiStats.totalGuestsToday}
              </div>
              <span className="text-[10px] font-semibold text-slate-500 mt-1.5 leading-tight">Total Guest</span>
            </div>
            <div className="flex flex-col items-center justify-center pt-1">
              <div className="text-sm font-black text-slate-900 whitespace-nowrap">
                ₹{netEarnings >= 1000 ? `${(netEarnings / 1000).toFixed(1)}k` : Math.round(netEarnings)}
              </div>
              <span className="text-[10px] font-semibold text-slate-500 mt-1.5 leading-tight">Total Revenue</span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: 3 Charts (Revenue | Guests | Rooms) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Bar Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Revenue</h3>
            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">this week</span>
          </div>
          <div className="h-36 flex items-end justify-between gap-2 pt-2">
            {chartDays.map((d) => {
              const h = d.revenue > 0 ? Math.max(12, Math.round((d.revenue / maxRev) * 100)) : 6;
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center h-full justify-end" title={`${d.label}: ₹${d.revenue.toLocaleString('en-IN')}`}>
                  <div
                    style={{ height: `${h}%` }}
                    className={`w-2.5 rounded-full transition-all ${d.revenue > 0 ? 'bg-amber-400' : 'bg-amber-100'}`}
                  />
                  <span className="text-[10px] font-semibold text-slate-400 mt-1.5">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Guests Area Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Guests</h3>
            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">this week</span>
          </div>
          <div className="h-36 flex flex-col justify-between">
            <svg viewBox={`0 0 ${guestW} ${guestH}`} className="w-full h-28 overflow-visible">
              <defs>
                <linearGradient id="guestAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={guestArea} fill="url(#guestAreaFill)" />
              <path d={guestLine} fill="none" stroke="#0EA5E9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {guestPts.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#fff" stroke="#0EA5E9" strokeWidth="2" />
              ))}
            </svg>
            <div className="flex justify-between text-[10px] font-semibold text-slate-400">
              {chartDays.map((d) => <span key={d.key}>{d.label}</span>)}
            </div>
          </div>
        </div>

        {/* Rooms Grouped Bar Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-slate-900">Rooms</h3>
            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">this week</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-500 mb-2">
            <span>Total {totalRooms} Rooms</span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500" />Booked</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Available</span>
            </div>
          </div>
          <div className="h-32 flex items-end justify-between gap-1.5 pt-2">
            {chartDays.map((d) => {
              const bookedH = Math.max(6, Math.round((Math.min(maxRooms, d.booked) / maxRooms) * 100));
              const availVal = Math.max(0, (totalRooms || 0) - d.booked);
              const availH = Math.max(6, Math.round((availVal / maxRooms) * 100));
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center h-full justify-end">
                  <div className="flex items-end gap-0.5 h-full">
                    <div style={{ height: `${bookedH}%` }} className="w-1.5 rounded-t bg-indigo-500" />
                    <div style={{ height: `${availH}%` }} className="w-1.5 rounded-t bg-emerald-400" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400 mt-1.5">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Today's Booking Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">
              Today&apos;s Booking <span className="text-xs font-semibold text-slate-400">({kpiStats.totalGuestsToday} Guests today)</span>
            </h3>
            <div className="flex items-center gap-4 mt-2 border-b border-slate-100">
              {['ARRIVALS', 'DEPARTURE'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBookingSubTab(tab)}
                  className={`pb-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    bookingSubTab === tab
                      ? 'border-sky-500 text-sky-600'
                      : 'border-transparent text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {tab === 'ARRIVALS' ? 'Arrivals' : 'Departure'}
                </button>
              ))}
            </div>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={bookingSearch}
              onChange={(e) => setBookingSearch(e.target.value)}
              placeholder="Search guest name or booking ID"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-100">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 px-3">Booking ID</th>
                <th className="py-2 px-3">Nights</th>
                <th className="py-2 px-3">Room Type</th>
                <th className="py-2 px-3">Guests</th>
                <th className="py-2 px-3">Paid</th>
                <th className="py-2 px-3">Cost</th>
                <th className="py-2 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayRows.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-400 font-semibold">
                    No bookings found.
                  </td>
                </tr>
              ) : (
                displayRows.map((b) => {
                  const st = String(b.payment_status || b.booking_status || b.status || '').toUpperCase();
                  const isPaid = st === 'PAID' || st === 'CONFIRMED' || st === 'COMPLETED';
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{b.guest_name || b.user_name || 'Guest'}</div>
                        <div className="text-[10px] text-slate-400">{b.guest_phone || b.phone || ''}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                        #{b.booking_id || b.id}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 font-semibold">
                        {calcNights(b.check_in, b.check_out)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 truncate max-w-[160px]">
                        {b.room_type || b.room_details?.room_type || b.room_name || 'Standard Room'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {Number(b.guests || b.num_guests || b.guest_count || 1)} Guests
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {isPaid ? 'Paid' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                        ₹{Number(b.total_amount || b.total_price || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectBooking ? onSelectBooking(b) : onSelectTab?.('BOOKED_ROOMS')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 cursor-pointer"
                          title="View Booking"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-2.5">
          {displayRows.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 font-semibold">
              No bookings found.
            </div>
          ) : (
            displayRows.map((b) => {
              const st = String(b.payment_status || b.booking_status || b.status || '').toUpperCase();
              const isPaid = st === 'PAID' || st === 'CONFIRMED' || st === 'COMPLETED';
              return (
                <div
                  key={`m-${b.id}`}
                  className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {b.guest_name || b.user_name || 'Guest'}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        #{b.booking_id || b.id}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {isPaid ? 'Paid' : 'Pending'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                    <div className="truncate">
                      <span className="text-slate-400">Room:</span> {b.room_type || b.room_details?.room_type || b.room_name || 'Standard'}
                    </div>
                    <div className="text-right">
                      {calcNights(b.check_in, b.check_out)} Night(s) • {Number(b.guests || b.num_guests || b.guest_count || 1)} Guest(s)
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70">
                    <span className="text-sm font-black text-slate-900">
                      ₹{Number(b.total_amount || b.total_price || 0).toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectBooking ? onSelectBooking(b) : onSelectTab?.('BOOKED_ROOMS')}
                      className="min-h-[36px] px-3 rounded-lg bg-sky-50 text-sky-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      View <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onSelectTab?.('BOOKED_ROOMS')}
            className="text-xs font-bold text-sky-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            See other Bookings <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default OwnerOverviewBento;
