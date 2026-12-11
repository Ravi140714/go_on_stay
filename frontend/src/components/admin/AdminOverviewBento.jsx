import React, { useState, useMemo } from 'react';
import {
  Building2, CalendarCheck, Users, IndianRupee,
  ChevronLeft, ChevronRight, Check, X, MoreVertical, Star
} from 'lucide-react';

/**
 * AdminOverviewBento – Purchased UI/UX Overview Grid
 * Renders 100% live AdminDashboard data with zero dummy/hardcoded metrics.
 */
const AdminOverviewBento = ({
  hotelsList = [],
  approvedHotelsCount = 0,
  pendingHotelsCount = 0,
  bookingsList = [],
  confirmedBookingsCount = 0,
  regularUsersList = [],
  totalOwnersCount = 0,
  totalRevenue = 0,
  capturedPaymentsCount = 0,
  monthlyAnalyticsData = [],
  onSelectTab,
  onApproveHotel,
  onRejectHotel,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [calendarDate, setCalendarDate] = useState(() => new Date());

  // Booking status breakdown (live)
  const statusStats = useMemo(() => {
    let pending = 0;
    let confirmed = 0;
    let completed = 0;
    bookingsList.forEach((b) => {
      const s = (b.status || b.booking_status || '').toUpperCase();
      if (s === 'PENDING' || s === 'CREATED' || s === 'AWAITING_PAYMENT') {
        pending += 1;
      } else if (s === 'COMPLETED' || s === 'CHECKED_OUT') {
        completed += 1;
      } else if (s === 'CONFIRMED' || s === 'CHECKED_IN' || s === 'PAID') {
        confirmed += 1;
      }
    });
    const total = Math.max(1, pending + confirmed + completed);
    return { pending, confirmed, completed, total };
  }, [bookingsList]);

  const approvedRatio = hotelsList.length > 0
    ? Math.round((approvedHotelsCount / hotelsList.length) * 100)
    : 0;

  const confirmedPct = bookingsList.length > 0
    ? Math.round((confirmedBookingsCount / bookingsList.length) * 100)
    : 0;
  const completedPct = bookingsList.length > 0
    ? Math.round((statusStats.completed / bookingsList.length) * 100)
    : 0;

  // Calendar grid for selected month
  const calendarDays = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const bookingDays = new Set();
    bookingsList.forEach((b) => {
      const raw = b.check_in || b.created_at;
      if (!raw) return;
      const d = new Date(raw);
      if (!isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month) {
        bookingDays.add(d.getDate());
      }
    });

    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, hasBooking: bookingDays.has(day) });
    }
    return cells;
  }, [calendarDate, bookingsList]);

  // Smooth SVG area path helper
  const chartGeom = useMemo(() => {
    const data = monthlyAnalyticsData.length > 0
      ? monthlyAnalyticsData
      : [{ monthShort: 'Now', revenue: 0, bookingsCount: 0, confirmedCount: 0 }];
    const width = 560;
    const height = 180;
    const padX = 24;
    const padY = 20;
    const maxVal = Math.max(...data.map((d) => Math.max(d.bookingsCount || 0, 1)), 5);

    const buildPoints = (key) =>
      data.map((d, i) => {
        const x = data.length === 1
          ? width / 2
          : padX + (i / (data.length - 1)) * (width - padX * 2);
        const val = d[key] || 0;
        const y = height - padY - (val / maxVal) * (height - padY * 2);
        return { x, y, val, label: d.monthShort, full: d.month, rev: d.revenue || 0 };
      });

    const toSmoothPath = (pts) => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const cx = (p0.x + p1.x) / 2;
        d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
      }
      return d;
    };

    const totalPts = buildPoints('bookingsCount');
    const confPts = buildPoints('confirmedCount');
    const totalLine = toSmoothPath(totalPts);
    const confLine = toSmoothPath(confPts);
    const totalArea = totalPts.length
      ? `${totalLine} L ${totalPts[totalPts.length - 1].x} ${height - padY} L ${totalPts[0].x} ${height - padY} Z`
      : '';
    const confArea = confPts.length
      ? `${confLine} L ${confPts[confPts.length - 1].x} ${height - padY} L ${confPts[0].x} ${height - padY} Z`
      : '';

    return { width, height, padY, totalPts, confPts, totalLine, confLine, totalArea, confArea };
  }, [monthlyAnalyticsData]);

  const pendingHotels = useMemo(
    () => hotelsList.filter((h) => !h.is_approved && (h.status || '').toUpperCase() !== 'REJECTED').slice(0, 3),
    [hotelsList]
  );

  const newestBookings = useMemo(() => bookingsList.slice(0, 3), [bookingsList]);

  const ringCircumference = 2 * Math.PI * 36;

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Pastel KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-5">
        <button
          type="button"
          onClick={() => onSelectTab?.('HOTELS')}
          className="text-left bg-[#C8B6E2] hover:brightness-[0.98] rounded-2xl p-3 md:p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <h3 className="text-xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              {hotelsList.length}
            </h3>
            <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg md:rounded-xl bg-white/30 flex items-center justify-center text-slate-900 shrink-0">
              <Building2 className="w-4 h-4 md:w-5 md:h-5" />
            </div>
          </div>
          <div className="mt-2">
            <p className="text-xs font-semibold text-slate-900">Total Hotels</p>
            <p className="text-[11px] font-medium text-slate-800/80">{approvedHotelsCount} Live</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.('BOOKINGS')}
          className="text-left bg-[#9CE8C0] hover:brightness-[0.98] rounded-2xl p-3 md:p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <h3 className="text-xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              {bookingsList.length.toLocaleString('en-IN')}
            </h3>
            <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg md:rounded-xl bg-white/30 flex items-center justify-center text-slate-900 shrink-0">
              <CalendarCheck className="w-4 h-4 md:w-5 md:h-5" />
            </div>
          </div>
          <div className="mt-2">
            <p className="text-xs font-semibold text-slate-900">Total Bookings</p>
            <p className="text-[11px] font-medium text-slate-800/80">{confirmedBookingsCount} Confirmed</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.('USERS')}
          className="text-left bg-[#FAD6A5] hover:brightness-[0.98] rounded-2xl p-3 md:p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <h3 className="text-xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              {regularUsersList.length.toLocaleString('en-IN')}
            </h3>
            <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg md:rounded-xl bg-white/30 flex items-center justify-center text-slate-900 shrink-0">
              <Users className="w-4 h-4 md:w-5 md:h-5" />
            </div>
          </div>
          <div className="mt-2">
            <p className="text-xs font-semibold text-slate-900">Customers</p>
            <p className="text-[11px] font-medium text-slate-800/80">{totalOwnersCount} Owners</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.('PAYMENTS')}
          className="text-left bg-[#FADBD8] hover:brightness-[0.98] rounded-2xl p-3 md:p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <h3 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">
              ₹{Number(totalRevenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </h3>
            <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg md:rounded-xl bg-white/30 flex items-center justify-center text-slate-900 shrink-0">
              <IndianRupee className="w-4 h-4 md:w-5 md:h-5" />
            </div>
          </div>
          <div className="mt-2">
            <p className="text-xs font-semibold text-slate-900">Revenue</p>
            <p className="text-[11px] font-medium text-slate-800/80">{capturedPaymentsCount} Captured</p>
          </div>
        </button>
      </div>

      {/* Row 2: Left Ring + Breakdown | Right Reservation Statistic Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-5">
          {/* Ring Gauge Card */}
          <div className="bg-white rounded-2xl p-4 md:p-6 border border-slate-100 shadow-xs flex flex-row md:flex-col items-center md:justify-center gap-4 md:gap-0 text-left md:text-center">
            <div className="relative w-16 h-16 md:w-24 md:h-24 flex items-center justify-center shrink-0">
              <svg className="w-16 h-16 md:w-24 md:h-24 -rotate-90" viewBox="0 0 88 88">
                <circle cx="44" cy="44" r="36" fill="none" stroke="#F1EEF7" strokeWidth="8" />
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke="#8B63B5"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - approvedRatio / 100)}
                />
              </svg>
              <span className="absolute text-xs md:text-sm font-extrabold text-[#8B63B5]">{approvedRatio}%</span>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-extrabold text-slate-900 md:mt-3">{approvedHotelsCount}</div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">
                Live Properties ({pendingHotelsCount} Pending)
              </div>
            </div>
          </div>

          {/* Booking Status Progress Card */}
          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-slate-800">Bookings Breakdown</h4>
            <div className="space-y-2.5">
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F5A623] to-[#FAD6A5]"
                  style={{ width: `${Math.max(6, Math.round((statusStats.pending / statusStats.total) * 100))}%` }}
                />
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#7DD3FC]"
                  style={{ width: `${Math.max(6, Math.round((statusStats.confirmed / statusStats.total) * 100))}%` }}
                />
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#8B63B5] to-[#C8B6E2]"
                  style={{ width: `${Math.max(6, Math.round((statusStats.completed / statusStats.total) * 100))}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#F5A623]" /> Pending
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{statusStats.pending}</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#38BDF8]" /> Active
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{statusStats.confirmed}</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#8B63B5]" /> Done
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{statusStats.completed}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Reservation Statistic Area Chart */}
        <div className="lg:col-span-8 bg-white rounded-2xl p-6 border border-slate-100 shadow-xs flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Reservation Statistic</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                6-month live booking & confirmed stay trajectory
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <span className="text-lg font-extrabold text-slate-900">{bookingsList.length}</span>
                <span className="text-xs text-slate-400 font-semibold ml-1.5">Total</span>
              </div>
              <div>
                <span className="text-lg font-extrabold text-slate-900">{confirmedBookingsCount}</span>
                <span className="text-xs text-slate-400 font-semibold ml-1.5">Confirmed</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab?.('BOOKINGS')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 cursor-pointer"
                title="View All Reservations"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative mt-4">
            <svg viewBox={`0 0 ${chartGeom.width} ${chartGeom.height}`} className="w-full h-52 overflow-visible">
              <defs>
                <linearGradient id="adminPurpleGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B63B5" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#8B63B5" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="adminAmberGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F5A623" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#F5A623" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((t) => {
                const y = chartGeom.padY + t * (chartGeom.height - chartGeom.padY * 2);
                return (
                  <line
                    key={t}
                    x1="16"
                    x2={chartGeom.width - 16}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                );
              })}

              {chartGeom.totalArea && <path d={chartGeom.totalArea} fill="url(#adminPurpleGrad)" />}
              {chartGeom.confArea && <path d={chartGeom.confArea} fill="url(#adminAmberGrad)" />}
              {chartGeom.totalLine && (
                <path d={chartGeom.totalLine} fill="none" stroke="#8B63B5" strokeWidth="3" strokeLinecap="round" />
              )}
              {chartGeom.confLine && (
                <path d={chartGeom.confLine} fill="none" stroke="#F5A623" strokeWidth="2.5" strokeLinecap="round" />
              )}

              {chartGeom.totalPts.map((pt, i) => (
                <g key={pt.label + i}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === i ? 6 : 4}
                    fill="#8B63B5"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    className="pointer-events-none"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={16}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx((prev) => (prev === i ? null : i))}
                  />
                  <text
                    x={pt.x}
                    y={chartGeom.height - 2}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-semibold pointer-events-none"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>

            {hoveredIdx !== null && chartGeom.totalPts[hoveredIdx] && (
              <div className="absolute top-1 left-4 z-20 pointer-events-none inline-flex items-center gap-3 px-3.5 py-2 rounded-xl bg-white border border-slate-100 shadow-md text-xs">
                <span className="font-bold text-slate-800">{chartGeom.totalPts[hoveredIdx].full}</span>
                <span className="text-[#8B63B5] font-extrabold">
                  {chartGeom.totalPts[hoveredIdx].val} Bookings
                </span>
                <span className="text-amber-600 font-bold">
                  ₹{Number(chartGeom.totalPts[hoveredIdx].rev).toLocaleString('en-IN')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Calendar + Newest Bookings | Dual Donut % + Pending Approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Calendar & Newest Bookings */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h4 className="text-sm font-bold text-slate-900">
              {calendarDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </h4>
            <button
              type="button"
              onClick={() => setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="font-semibold text-slate-400 py-1">{d}</div>
            ))}
            {calendarDays.map((cell, idx) =>
              cell ? (
                <div
                  key={cell.day}
                  onClick={() => cell.hasBooking && onSelectTab?.('BOOKINGS')}
                  className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
                    cell.hasBooking
                      ? 'bg-[#8B63B5] text-white font-bold shadow-xs cursor-pointer hover:brightness-95'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cell.day}
                </div>
              ) : (
                <div key={`empty-${idx}`} />
              )
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Newest Bookings</span>
              <button
                type="button"
                onClick={() => onSelectTab?.('BOOKINGS')}
                className="text-[11px] font-bold text-[#8B63B5] hover:underline cursor-pointer"
              >
                More
              </button>
            </div>
            {newestBookings.length === 0 ? (
              <p className="text-xs text-slate-400">No bookings recorded yet.</p>
            ) : (
              newestBookings.map((b) => (
                <div
                  key={b.id}
                  onClick={() => onSelectTab?.('BOOKINGS')}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8F9FB] hover:bg-[#F4EFFA] transition-colors cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      {b.guest_name || b.user_name || `Guest #${b.id}`}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {b.hotel_name || 'Hotel Stay'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#8B63B5] border border-[#E6DCF2]">
                    ₹{Number(b.total_amount || b.total_price || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Dual Percentage Rings + Pending Approvals */}
        <div className="lg:col-span-7 space-y-5">
          <div
            className="bg-white rounded-2xl p-3.5 md:p-6 border border-slate-100 shadow-xs grid grid-cols-2 gap-3 md:gap-6"
            style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
          >
            <div className="flex items-center gap-2.5 md:gap-4">
              <div className="relative w-12 h-12 md:w-20 md:h-20 flex items-center justify-center shrink-0">
                <svg className="w-12 h-12 md:w-20 md:h-20 -rotate-90" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="#F1EEF7" strokeWidth="9" />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="#8B63B5"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - confirmedPct / 100)}
                  />
                </svg>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">{confirmedPct}%</div>
                <div className="text-xs font-semibold text-slate-400">Confirmed Stays</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 md:gap-4">
              <div className="relative w-12 h-12 md:w-20 md:h-20 flex items-center justify-center shrink-0">
                <svg className="w-12 h-12 md:w-20 md:h-20 -rotate-90" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="#FDF3E4" strokeWidth="9" />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="#F5A623"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - completedPct / 100)}
                  />
                </svg>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">{completedPct}%</div>
                <div className="text-xs font-semibold text-slate-400">Completed Stays</div>
              </div>
            </div>
          </div>

          {/* Pending Hotel Verifications / Activity Card */}
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">Pending Property Approvals</h4>
              <button
                type="button"
                onClick={() => onSelectTab?.('HOTELS')}
                className="text-xs font-bold text-[#8B63B5] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>

            {pendingHotels.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#F8F9FB] text-xs text-slate-500 font-medium">
                All submitted properties have been reviewed.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingHotels.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FB] border border-slate-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#EFE7F8] text-[#8B63B5] font-extrabold text-xs flex items-center justify-center shrink-0">
                        {(h.name || 'H').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{h.name}</div>
                        <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {h.city || 'India'} • {h.owner_name || 'Host'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onApproveHotel?.(h.id)}
                        className="w-8 h-8 rounded-full bg-[#22C55E] hover:bg-emerald-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                        title="Approve Hotel"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectHotel?.(h)}
                        className="w-8 h-8 rounded-full bg-[#F97316] hover:bg-rose-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                        title="Reject Hotel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminOverviewBento;
