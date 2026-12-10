import React, { useState, useMemo } from 'react';
import {
  Building2, BedDouble, CalendarCheck, Wallet,
  ChevronLeft, ChevronRight, MoreVertical, Star
} from 'lucide-react';

/**
 * OwnerOverviewBento – Modern Blue-Themed SaaS Bento Grid for Hotel Owner Dashboard.
 * Uses 100% live OwnerDashboard state (zero dummy/hardcoded data).
 */
const OwnerOverviewBento = ({
  hotels = [],
  totalRooms = 0,
  bookings = [],
  confirmedBookings = [],
  netEarnings = 0,
  reviews = [],
  onSelectTab,
  onSelectBooking,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [calendarDate, setCalendarDate] = useState(() => new Date());

  const approvedHotelsCount = useMemo(
    () => hotels.filter((h) => h.is_approved || (h.status || '').toUpperCase() === 'APPROVED').length,
    [hotels]
  );
  const approvedRatio = hotels.length > 0 ? Math.round((approvedHotelsCount / hotels.length) * 100) : 0;

  const statusStats = useMemo(() => {
    let pending = 0;
    let active = 0;
    let completed = 0;
    bookings.forEach((b) => {
      const s = (b.booking_status || b.status || '').toUpperCase();
      if (s === 'PENDING' || s === 'CREATED' || s === 'AWAITING_PAYMENT') {
        pending += 1;
      } else if (s === 'COMPLETED' || s === 'CHECKED_OUT') {
        completed += 1;
      } else if (s === 'CONFIRMED' || s === 'CHECKED_IN' || s === 'PAID') {
        active += 1;
      }
    });
    const total = Math.max(1, pending + active + completed);
    return { pending, active, completed, total };
  }, [bookings]);

  const confirmedPct = bookings.length > 0 ? Math.round((confirmedBookings.length / bookings.length) * 100) : 0;
  const completedPct = bookings.length > 0 ? Math.round((statusStats.completed / bookings.length) * 100) : 0;

  // Build 6-month booking & revenue series from live bookings
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        monthShort: d.toLocaleString('en-US', { month: 'short' }),
        month: d.toLocaleString('en-US', { month: 'short', year: 'numeric' }),
        bookingsCount: 0,
        confirmedCount: 0,
        revenue: 0,
      });
    }
    const map = new Map(months.map((m) => [m.key, m]));
    bookings.forEach((b) => {
      const raw = b.created_at || b.check_in;
      if (!raw) return;
      const d = new Date(raw);
      if (isNaN(d.getTime())) return;
      const bucket = map.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (!bucket) return;
      bucket.bookingsCount += 1;
      const s = (b.booking_status || b.status || '').toUpperCase();
      if (['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED', 'PAID'].includes(s)) {
        bucket.confirmedCount += 1;
      }
      bucket.revenue += parseFloat(b.total_amount || b.total_price || 0) || 0;
    });
    return months;
  }, [bookings]);

  const chartGeom = useMemo(() => {
    const width = 560;
    const height = 180;
    const padX = 24;
    const padY = 20;
    const maxVal = Math.max(...monthlySeries.map((d) => Math.max(d.bookingsCount, 1)), 5);

    const buildPts = (key) =>
      monthlySeries.map((d, i) => {
        const x = padX + (i / Math.max(1, monthlySeries.length - 1)) * (width - padX * 2);
        const val = d[key] || 0;
        const y = height - padY - (val / maxVal) * (height - padY * 2);
        return { x, y, val, label: d.monthShort, full: d.month, rev: d.revenue };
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

    const totalPts = buildPts('bookingsCount');
    const confPts = buildPts('confirmedCount');
    const totalLine = toSmoothPath(totalPts);
    const confLine = toSmoothPath(confPts);
    const totalArea = `${totalLine} L ${totalPts[totalPts.length - 1].x} ${height - padY} L ${totalPts[0].x} ${height - padY} Z`;
    const confArea = `${confLine} L ${confPts[confPts.length - 1].x} ${height - padY} L ${confPts[0].x} ${height - padY} Z`;

    return { width, height, padY, totalPts, confPts, totalLine, confLine, totalArea, confArea };
  }, [monthlySeries]);

  const calendarDays = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const bookingsByDay = new Map();
    bookings.forEach((b) => {
      const raw = b.check_in || b.created_at;
      if (!raw) return;
      const d = new Date(raw);
      if (!isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month) {
        const dayNum = d.getDate();
        if (!bookingsByDay.has(dayNum)) bookingsByDay.set(dayNum, []);
        bookingsByDay.get(dayNum).push(b);
      }
    });
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const dayBookings = bookingsByDay.get(day) || [];
      cells.push({ day, hasBooking: dayBookings.length > 0, dayBookings });
    }
    return cells;
  }, [calendarDate, bookings]);

  const ringCircumference = 2 * Math.PI * 36;

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Pastel KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
        <button
          type="button"
          onClick={() => onSelectTab?.('PROPERTIES')}
          className="text-left bg-[#C8B6E2] hover:brightness-[0.98] rounded-2xl p-3.5 sm:p-5 flex items-center justify-between gap-2 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5 overflow-hidden"
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {hotels.length}
            </h3>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-1 leading-snug">
              Listed Properties
            </p>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-transparent border-2 border-[#8B63B5] flex items-center justify-center text-[#8B63B5] shrink-0">
            <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.('ROOM_OCCUPANCY')}
          className="text-left bg-[#9CE8C0] hover:brightness-[0.98] rounded-2xl p-3.5 sm:p-5 flex items-center justify-between gap-2 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5 overflow-hidden"
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {totalRooms}
            </h3>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-1 leading-snug">
              Room Categories
            </p>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-transparent border-2 border-emerald-700 flex items-center justify-center text-emerald-700 shrink-0">
            <BedDouble className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.('BOOKED_ROOMS')}
          className="text-left bg-[#FAD6A5] hover:brightness-[0.98] rounded-2xl p-3.5 sm:p-5 flex items-center justify-between gap-2 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5 overflow-hidden"
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {bookings.length}
            </h3>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-1 leading-snug">
              Reservations
            </p>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-transparent border-2 border-indigo-700 flex items-center justify-center text-indigo-700 shrink-0">
            <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab?.('SETTLEMENTS')}
          className="text-left bg-[#FADBD8] hover:brightness-[0.98] rounded-2xl p-3.5 sm:p-5 flex items-center justify-between gap-2 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer hover:-translate-y-0.5 overflow-hidden"
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
              ₹{Number(netEarnings || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </h3>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-1 leading-snug">
              Net Host Earnings
            </p>
          </div>
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-transparent border-2 border-amber-700 flex items-center justify-center text-amber-700 shrink-0">
            <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </button>
      </div>

      {/* Row 2: Left Ring + Breakdown | Right Reservation Statistic Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-100 shadow-xs flex flex-col items-center justify-center text-center">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
                <circle cx="44" cy="44" r="36" fill="none" stroke="#F4EFFA" strokeWidth="8" />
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
              <span className="absolute text-sm font-extrabold text-[#8B63B5]">{approvedRatio}%</span>
            </div>
            <div className="text-3xl font-extrabold text-slate-900 mt-3">{approvedHotelsCount}</div>
            <div className="text-xs font-semibold text-slate-400 mt-0.5">
              Live Approved Hotels ({hotels.length} Total)
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-slate-800">Bookings Breakdown</h4>
            <div className="space-y-2.5">
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FDE68A]"
                  style={{ width: `${Math.max(6, Math.round((statusStats.pending / statusStats.total) * 100))}%` }}
                />
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#8B63B5] to-[#38BDF8]"
                  style={{ width: `${Math.max(6, Math.round((statusStats.active / statusStats.total) * 100))}%` }}
                />
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#A5B4FC]"
                  style={{ width: `${Math.max(6, Math.round((statusStats.completed / statusStats.total) * 100))}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Pending
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{statusStats.pending}</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#8B63B5]" /> Active
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{statusStats.active}</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#6366F1]" /> Done
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">{statusStats.completed}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Reservation Statistic Area Chart */}
        <div className="lg:col-span-8 bg-white rounded-2xl p-4 sm:p-6 border border-slate-100 shadow-xs flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Reservation Statistic</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                6-month live booking & confirmed stay trajectory
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <span className="text-lg font-extrabold text-slate-900">{bookings.length}</span>
                <span className="text-xs text-slate-400 font-semibold ml-1.5">Total</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab?.('ANALYTICS')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA] cursor-pointer"
                title="View Detailed Analytics"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative mt-4">
            <svg viewBox={`0 0 ${chartGeom.width} ${chartGeom.height}`} className="w-full h-44 sm:h-52 overflow-visible">
              <defs>
                <linearGradient id="ownerPurpleGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B63B5" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#8B63B5" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="ownerAmberGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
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

              <path d={chartGeom.totalArea} fill="url(#ownerPurpleGrad)" />
              <path d={chartGeom.confArea} fill="url(#ownerAmberGrad)" />
              <path d={chartGeom.totalLine} fill="none" stroke="#8B63B5" strokeWidth="3" strokeLinecap="round" />
              <path d={chartGeom.confLine} fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />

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

      {/* Row 3: Calendar + Recent Reservations | Dual Rings + Properties/Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h4 className="text-sm font-bold text-slate-900">
              {calendarDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </h4>
            <button
              type="button"
              onClick={() => setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA] cursor-pointer"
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
                cell.hasBooking ? (
                  <button
                    key={cell.day}
                    type="button"
                    onClick={() => onSelectBooking?.(cell.dayBookings[0])}
                    title={`View booking (${cell.dayBookings.length})`}
                    className="py-1.5 rounded-full text-xs font-bold bg-[#8B63B5] hover:bg-[#764EA0] text-white shadow-xs cursor-pointer transition-colors"
                  >
                    {cell.day}
                  </button>
                ) : (
                  <div
                    key={cell.day}
                    className="py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {cell.day}
                  </div>
                )
              ) : (
                <div key={`empty-${idx}`} />
              )
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Recent Reservations</span>
              <button
                type="button"
                onClick={() => onSelectTab?.('BOOKED_ROOMS')}
                className="text-[11px] font-bold text-[#8B63B5] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
            {bookings.length === 0 ? (
              <p className="text-xs text-slate-400">No reservations found yet.</p>
            ) : (
              bookings.slice(0, 3).map((b) => (
                <div
                  key={b.id}
                  onClick={() => onSelectTab?.('BOOKED_ROOMS')}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8F9FB] hover:bg-[#F4EFFA] transition-colors cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      {b.guest_name || b.customer_name || 'Guest'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {b.hotel_details?.name || b.hotel_name || 'Hotel Stay'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#8B63B5] border border-[#E4D7F5]">
                    ₹{Number(b.total_amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-100 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="#F4EFFA" strokeWidth="9" />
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
                <div className="text-xs font-semibold text-slate-400">Confirmed Rate</div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="#FEF3C7" strokeWidth="9" />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="#F59E0B"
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

          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-100 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">Your Properties & Guest Feedback</h4>
              <button
                type="button"
                onClick={() => onSelectTab?.('PROPERTIES')}
                className="text-xs font-bold text-[#8B63B5] hover:underline cursor-pointer"
              >
                Manage Hotels
              </button>
            </div>
            {hotels.length === 0 ? (
              <p className="text-xs text-slate-400">No hotels listed yet.</p>
            ) : (
              <div className="space-y-2.5">
                {hotels.slice(0, 3).map((hotel) => (
                  <div
                    key={hotel.id}
                    onClick={() => onSelectTab?.('PROPERTIES')}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FB] hover:bg-[#F4EFFA] border border-slate-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#F4EFFA] text-[#8B63B5] font-extrabold text-xs flex items-center justify-center shrink-0">
                        {(hotel.name || 'H').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{hotel.name}</div>
                        <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {hotel.city}, {hotel.state}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                        hotel.is_approved || hotel.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {hotel.is_approved || hotel.status === 'APPROVED' ? 'Approved' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {reviews.length > 0 && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium truncate">
                  Latest review: &ldquo;{reviews[0].comment || 'Great stay!'}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={() => onSelectTab?.('REVIEWS')}
                  className="text-[#8B63B5] font-bold hover:underline shrink-0 ml-2 cursor-pointer"
                >
                  Reviews →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OwnerOverviewBento;
