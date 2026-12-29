import React, { useState, useMemo } from 'react';
import {
  ArrowUpRight, BedDouble, Calendar, ChevronRight,
  MoreHorizontal, Sparkles, Star, Users
} from 'lucide-react';

/**
 * OwnerOverviewBento – Clean SaaS Bento Grid for Hotel Owner Dashboard Overview.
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
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState(null);

  const formatDateShort = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // 1. Booking Trends (last 14 days: Booked vs Cancelled)
  const trendSeries = useMemo(() => {
    const toLocalKey = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const days = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = toLocalKey(d);
      days.push({
        key,
        label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        booked: 0,
        cancelled: 0,
      });
    }
    const map = new Map(days.map((item) => [item.key, item]));
    bookings.forEach((b) => {
      const rawStr = b.created_at || b.check_in || '';
      if (!rawStr) return;
      let key = '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(rawStr).trim())) {
        key = String(rawStr).trim();
      } else {
        const dt = new Date(rawStr);
        key = !isNaN(dt.getTime()) ? toLocalKey(dt) : String(rawStr).slice(0, 10);
      }
      const bucket = map.get(key);
      if (!bucket) return;
      const st = (b.booking_status || b.status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'REFUNDED') {
        bucket.cancelled += 1;
      } else {
        bucket.booked += 1;
      }
    });
    return days;
  }, [bookings]);

  const maxTrendVal = useMemo(() => {
    let max = 1;
    trendSeries.forEach((d) => {
      if (d.booked > max) max = d.booked;
      if (d.cancelled > max) max = d.cancelled;
    });
    return max;
  }, [trendSeries]);

  // 2. Rating summary from live reviews
  const ratingStats = useMemo(() => {
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return { avg: 0, label: 'NO REVIEWS', count: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + (parseFloat(r.rating) || 0), 0);
    const avg = sum / reviews.length;
    const label = avg >= 4.5 ? 'EXCELLENT' : avg >= 3.5 ? 'GOOD' : avg >= 2.5 ? 'AVERAGE' : 'FAIR';
    return { avg: Number(avg.toFixed(1)), label, count: reviews.length };
  }, [reviews]);

  // 3. Weekly Revenue (W1-W4 of last 28 days)
  const weeklyRevenue = useMemo(() => {
    const weeks = [
      { label: 'W1', amount: 0 },
      { label: 'W2', amount: 0 },
      { label: 'W3', amount: 0 },
      { label: 'W4', amount: 0 },
    ];
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    bookings.forEach((b) => {
      const st = (b.booking_status || b.status || '').toUpperCase();
      if (st === 'CANCELLED' || st === 'REFUNDED') return;
      const raw = b.created_at || b.check_in;
      if (!raw) return;
      const d = new Date(raw);
      if (isNaN(d.getTime())) return;
      const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
      if (diffDays < 0 || diffDays >= 28) return;
      const weekIdx = 3 - Math.floor(diffDays / 7);
      if (weeks[weekIdx]) {
        weeks[weekIdx].amount += parseFloat(b.total_amount || b.total_price || 0) || 0;
      }
    });
    const maxAmt = Math.max(1, ...weeks.map((w) => w.amount));
    return { weeks, maxAmt };
  }, [bookings]);

  // 4. Occupancy & Forecast
  const occupancyStats = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const nowMs = now.getTime();
    const activeStatuses = ['CONFIRMED', 'CHECKED_IN', 'PENDING_PAYMENT', 'PAID'];
    const excludedStatuses = ['CANCELLED', 'REJECTED', 'EXPIRED', 'CHECKED_OUT', 'COMPLETED', 'NO_SHOW', 'REFUNDED'];

    const activeTodayBookings = bookings.filter((b) => {
      const st = (b.booking_status || b.status || '').toUpperCase();
      if (!activeStatuses.includes(st) || excludedStatuses.includes(st)) return false;
      if (st === 'PENDING_PAYMENT' && b.hold_expires_at) {
        const expMs = new Date(b.hold_expires_at).getTime();
        if (!isNaN(expMs) && expMs <= nowMs) return false;
      }
      const cIn = String(b.check_in || '').slice(0, 10);
      const cOut = String(b.check_out || '').slice(0, 10);
      if (cIn && cOut) {
        if (cIn === cOut) return todayStr === cIn;
        return cIn <= todayStr && todayStr < cOut;
      }
      if (cIn) return todayStr === cIn;
      return false;
    });

    const rawOccupied = activeTodayBookings.reduce((acc, b) => acc + (Number(b.number_of_rooms) || 1), 0);
    const capacity = Math.max(1, totalRooms);
    const activeCount = Math.min(totalRooms, rawOccupied);
    const pct = totalRooms > 0 ? Math.min(100, Math.round((activeCount / capacity) * 100)) : 0;
    const nightsBooked = bookings.reduce((acc, b) => {
      const st = (b.booking_status || b.status || '').toUpperCase();
      if (excludedStatuses.includes(st)) return acc;
      return acc + (Number(b.number_of_nights) || 1);
    }, 0);
    return { activeCount, capacity: totalRooms, pct, nightsBooked };
  }, [bookings, totalRooms]);

  // 5. Flatten rooms from hotels for "My Room" card
  const allRooms = useMemo(() => {
    const list = [];
    hotels.forEach((h) => {
      (h.rooms || []).forEach((r) => {
        list.push({
          ...r,
          hotelName: h.name,
          hotelImage: h.primary_image || h.image || null,
        });
      });
    });
    return list;
  }, [hotels]);

  // 6. Latest & Arriving bookings
  const latestBookings = useMemo(() => bookings.slice(0, 3), [bookings]);
  const arrivingBookings = useMemo(() => bookings.slice(0, 5), [bookings]);

  const getStatusBadge = (statusRaw) => {
    const st = (statusRaw || '').toUpperCase();
    if (st === 'CONFIRMED' || st === 'CHECKED_IN' || st === 'COMPLETED' || st === 'CHECKED_OUT') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {st === 'CHECKED_IN' ? 'Checked In' : st === 'COMPLETED' || st === 'CHECKED_OUT' ? 'Completed' : 'Confirmed'}
        </span>
      );
    }
    if (st === 'CANCELLED' || st === 'REFUNDED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          Cancelled
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Waiting for Payment
      </span>
    );
  };

  // SVG path helpers for Booking Trends
  const chartW = 420;
  const chartH = 130;
  const bookedPoints = trendSeries.map((d, i) => {
    const x = (i / Math.max(1, trendSeries.length - 1)) * chartW;
    const y = chartH - (d.booked / maxTrendVal) * (chartH - 16) - 8;
    return `${x},${y}`;
  });
  const cancelledPoints = trendSeries.map((d, i) => {
    const x = (i / Math.max(1, trendSeries.length - 1)) * chartW;
    const y = chartH - (d.cancelled / maxTrendVal) * (chartH - 16) - 8;
    return `${x},${y}`;
  });
  const bookedPolyline = bookedPoints.join(' ');
  const bookedArea = `0,${chartH} ${bookedPolyline} ${chartW},${chartH}`;
  const cancelledPolyline = cancelledPoints.join(' ');

  const gaugePct = Math.min(100, Math.max(0, (ratingStats.avg / 5) * 100));
  const donutDash = `${occupancyStats.pct} ${100 - occupancyStats.pct}`;

  return (
    <div className="space-y-5">
      {/* Top Bento Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Booking Trends (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-800">Booking Trends</h3>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#8B63B5]" /> Booked
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-400" /> Cancelled
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-2xl font-black text-slate-900">{bookings.length}</span>
            <span className="text-xs font-semibold text-slate-500">Bookings</span>
            <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">
              {confirmedBookings.length} Confirmed
            </span>
          </div>

          <div className="relative">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-36 overflow-visible">
              <defs>
                <linearGradient id="ownerTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B63B5" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#8B63B5" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <polygon points={bookedArea} fill="url(#ownerTrendFill)" />
              <polyline
                fill="none"
                stroke="#8B63B5"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={bookedPolyline}
              />
              <polyline
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={cancelledPolyline}
              />
              {trendSeries.map((d, i) => {
                const x = (i / Math.max(1, trendSeries.length - 1)) * chartW;
                const y = chartH - (d.booked / maxTrendVal) * (chartH - 16) - 8;
                return (
                  <g
                    key={d.key}
                    onMouseEnter={() => setHoveredTrendIdx(i)}
                    onMouseLeave={() => setHoveredTrendIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect x={x - 12} y={0} width={24} height={chartH} fill="transparent" />
                    {hoveredTrendIdx === i && (
                      <circle cx={x} cy={y} r="4.5" fill="#8B63B5" stroke="#fff" strokeWidth="2" />
                    )}
                  </g>
                );
              })}
            </svg>

            {hoveredTrendIdx !== null && trendSeries[hoveredTrendIdx] && (
              <div className="absolute top-1 right-2 bg-white/95 backdrop-blur border border-slate-200 rounded-xl px-3 py-2 shadow-md text-[11px] pointer-events-none">
                <p className="font-bold text-slate-800 mb-1">{trendSeries[hoveredTrendIdx].label}</p>
                <p className="text-[#764EA0] font-semibold">Booked: {trendSeries[hoveredTrendIdx].booked}</p>
                <p className="text-slate-500 font-semibold">Cancelled: {trendSeries[hoveredTrendIdx].cancelled}</p>
              </div>
            )}

            <div className="flex justify-between text-[10px] font-medium text-slate-400 mt-1">
              <span>{trendSeries[0]?.label}</span>
              <span>{trendSeries[trendSeries.length - 1]?.label}</span>
            </div>
          </div>
        </div>

        {/* Rating (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Rating</h3>
            <button
              type="button"
              onClick={() => onSelectTab?.('REVIEWS')}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              title="View Reviews"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-center my-3">
            <div className="relative w-28 h-16 overflow-hidden flex items-end justify-center">
              <svg viewBox="0 0 100 55" className="w-full h-full">
                <path
                  d="M 10 50 A 40 40 0 0 1 90 50"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <path
                  d="M 10 50 A 40 40 0 0 1 90 50"
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${(gaugePct / 100) * 126} 126`}
                />
              </svg>
              <span className="absolute bottom-0 text-xs font-black text-emerald-600">{ratingStats.label}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-semibold mt-2">
              Score rating: <strong className="text-slate-900">{ratingStats.avg}/5.0</strong>
            </p>
          </div>

          <div className="space-y-1.5 text-[11px] border-t border-slate-100 pt-2.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Reviews</span>
              <span className="font-bold text-slate-800">{ratingStats.count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Properties</span>
              <span className="font-bold text-emerald-600">{hotels.length}</span>
            </div>
          </div>
        </div>

        {/* Revenue (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Revenue</h3>
            <button
              type="button"
              onClick={() => onSelectTab?.('SETTLEMENTS')}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              title="View Settlements"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="my-2">
            <div className="text-xl font-black text-slate-900">
              ₹{Number(netEarnings || 0).toLocaleString('en-IN')}
            </div>
            <p className="text-[11px] text-slate-400 font-medium">Net host revenue</p>
          </div>

          <div className="grid grid-cols-4 gap-2 items-end h-24 pt-2">
            {weeklyRevenue.weeks.map((w) => {
              const hPct = Math.max(15, Math.round((w.amount / weeklyRevenue.maxAmt) * 100));
              return (
                <div key={w.label} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-[#8B63B5] to-[#E4D7F5] transition-all"
                    style={{ height: `${hPct}%` }}
                    title={`${w.label}: ₹${w.amount.toLocaleString('en-IN')}`}
                  />
                  <span className="text-[10px] font-semibold text-slate-400">{w.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Forecast / Occupancy (3 cols) */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Forecast</h3>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
              Rooms
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] font-semibold text-slate-400">Occupancy</p>
              <p className="text-lg font-black text-slate-900">{occupancyStats.pct}%</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] font-semibold text-slate-400">Nights Booked</p>
              <p className="text-lg font-black text-slate-900">{occupancyStats.nightsBooked}</p>
            </div>
          </div>

          <div className="flex items-center justify-center py-1">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="14" fill="none" stroke="#E2E8F0" strokeWidth="4" />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke="#8B63B5"
                  strokeWidth="4"
                  strokeDasharray={donutDash}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute text-center">
                <p className="text-sm font-black text-slate-900 leading-none">{occupancyStats.activeCount}</p>
                <p className="text-[9px] font-semibold text-slate-400 mt-0.5">Active</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-gradient-to-r from-[#8B63B5] to-indigo-500 p-3 text-white flex items-center justify-between gap-2">
            <div className="text-[11px] leading-snug">
              <p className="font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Room Status
              </p>
              <p className="text-white/85 text-[10px] mt-0.5">
                {occupancyStats.activeCount} of {occupancyStats.capacity} rooms occupied
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab?.('ROOM_OCCUPANCY')}
              className="px-2.5 py-1.5 rounded-lg bg-white text-[#764EA0] text-[10px] font-extrabold shrink-0 cursor-pointer hover:bg-[#F4EFFA]"
            >
              View Rooms
            </button>
          </div>
        </div>
      </div>

      {/* Middle Row: My Room & Latest Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* My Room (6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-800">My Room</h3>
              <span className="text-xs font-bold text-slate-400">{totalRooms}</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab?.('ROOM_OCCUPANCY')}
              className="text-xs font-bold text-[#8B63B5] hover:text-[#764EA0] cursor-pointer"
            >
              View all
            </button>
          </div>

          {allRooms.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-semibold">
              No rooms configured yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {allRooms.slice(0, 3).map((room) => (
                <div
                  key={room.id}
                  onClick={() => onSelectTab?.('ROOM_OCCUPANCY')}
                  className="rounded-xl border border-slate-200/80 p-2.5 hover:border-[#E4D7F5] transition-all cursor-pointer bg-slate-50/40 flex flex-col justify-between"
                >
                  <div>
                    <div className="h-24 rounded-lg bg-slate-200 overflow-hidden mb-2 relative">
                      {room.primary_image || room.hotelImage ? (
                        <img
                          src={room.primary_image || room.hotelImage}
                          alt={room.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <BedDouble className="w-6 h-6" />
                        </div>
                      )}
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500 text-white">
                        {room.available_count ?? room.total_rooms ?? 0} Avail
                      </span>
                    </div>
                    <h4 className="text-xs font-extrabold text-slate-900 truncate">{room.title}</h4>
                    <p className="text-[10px] text-slate-400 font-semibold truncate">{room.room_type}</p>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                    <span className="text-xs font-black text-slate-900">
                      ₹{Number(room.price_per_night || 0).toLocaleString('en-IN')}
                      <span className="text-[10px] font-normal text-slate-400">/night</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Latest Bookings (6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800">Latest Bookings</h3>
            <button
              type="button"
              onClick={() => onSelectTab?.('BOOKED_ROOMS')}
              className="text-xs font-bold text-[#8B63B5] hover:text-[#764EA0] cursor-pointer"
            >
              View all
            </button>
          </div>

          {latestBookings.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-semibold">
              No recent bookings found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {latestBookings.map((b) => (
                <div
                  key={b.id}
                  onClick={() => onSelectBooking?.(b)}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-xl cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      <span className="font-extrabold text-slate-900">{b.guest_name || 'Guest'}</span> booked{' '}
                      <span className="font-bold text-[#764EA0]">{b.room_details?.title || b.room_type || 'Room'}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" />
                      {formatDateShort(b.check_in)} – {formatDateShort(b.check_out)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Arriving / Recent Reservations Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800">Arriving</h3>
          <button
            type="button"
            onClick={() => onSelectTab?.('BOOKED_ROOMS')}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            title="All Reservations"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] font-bold text-slate-400 border-b border-slate-100">
              <tr>
                <th className="pb-3 pr-4">Guest Name</th>
                <th className="pb-3 pr-4">Room</th>
                <th className="pb-3 pr-4">Check-in Date</th>
                <th className="pb-3 pr-4">Check-out Date</th>
                <th className="pb-3 pr-4">Total Guest</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {arrivingBookings.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-slate-400 font-semibold">
                    No arriving guests found.
                  </td>
                </tr>
              ) : (
                arrivingBookings.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => onSelectBooking?.(b)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 pr-4 font-bold text-slate-900 whitespace-nowrap">
                      {b.guest_name || 'Guest'}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 font-medium whitespace-nowrap">
                      {b.room_details?.title || b.room_type || 'Room'}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                      {formatDateShort(b.check_in)}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                      {formatDateShort(b.check_out)}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {b.number_of_guests || 1}
                      </span>
                    </td>
                    <td className="py-3 whitespace-nowrap">
                      {getStatusBadge(b.booking_status || b.status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OwnerOverviewBento;
