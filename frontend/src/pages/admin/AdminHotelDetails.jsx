import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  User,
  ShieldCheck,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  BedDouble,
  Users,
  IndianRupee,
  CalendarCheck,
  Sparkles,
  Image as ImageIcon,
  Layers,
  CreditCard,
  Loader2,
  AlertCircle,
  Star,
} from 'lucide-react';
import apiClient from '../../services/apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';
import { roomService } from '../../services/customer/roomService';
import { adminBookingService } from '../../services/admin/adminBookingService';

const formatINR = (val) => Number(val || 0).toLocaleString('en-IN');

const TABS = [
  { id: 'overview', label: 'Property Overview', icon: Building2 },
  { id: 'rooms', label: 'Room & Inventory', icon: BedDouble },
  { id: 'bookings', label: 'View Bookings', icon: CalendarCheck },
];

const StatusBadge = ({ status }) => {
  const normalized = (status || 'PENDING').toUpperCase();
  const styles = {
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    COMPLETED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    CHECKED_IN: 'bg-blue-50 text-blue-700 border-blue-200',
    CHECKED_OUT: 'bg-slate-100 text-slate-700 border-slate-200',
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
    SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
    FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
    AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    UNAVAILABLE: 'bg-slate-100 text-slate-600 border-slate-200',
    MAINTENANCE: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${
        styles[normalized] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {normalized.replace(/_/g, ' ')}
    </span>
  );
};

const AdminHotelDetails = () => {
  const { hotelId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [hotel, setHotel] = useState(null);
  const [hotelLoading, setHotelLoading] = useState(true);
  const [hotelError, setHotelError] = useState('');

  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState('');

  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId }, { replace: true });
  };

  const fetchHotelDetails = useCallback(async () => {
    if (!hotelId) return;
    setHotelLoading(true);
    setHotelError('');
    try {
      const response = await apiClient.get(ENDPOINTS.HOTELS.DETAIL(hotelId));
      setHotel(response.data);
    } catch (err) {
      setHotelError(
        err?.response?.data?.detail ||
          err?.message ||
          'Failed to load hotel details.'
      );
    } finally {
      setHotelLoading(false);
    }
  }, [hotelId]);

  const fetchHotelRooms = useCallback(async () => {
    if (!hotelId) return;
    setRoomsLoading(true);
    setRoomsError('');
    try {
      const data = await roomService.getRoomsByHotel(hotelId);
      const list = Array.isArray(data) ? data : data?.results || [];
      setRooms(list);
    } catch (err) {
      setRoomsError(
        err?.response?.data?.detail ||
          err?.message ||
          'Failed to load room inventory.'
      );
    } finally {
      setRoomsLoading(false);
    }
  }, [hotelId]);

  const fetchHotelBookings = useCallback(async () => {
    if (!hotelId) return;
    setBookingsLoading(true);
    setBookingsError('');
    try {
      const data = await adminBookingService.getAllBookings({
        hotel: hotelId,
        hotel_id: hotelId,
        page: 1,
        page_size: 100,
      });
      const rawList = Array.isArray(data) ? data : data?.results || [];
      const filtered = rawList.filter((b) => {
        const bHotelId =
          b.hotel?.id ?? b.hotel ?? b.hotel_id ?? b.hotel_details?.id;
        return String(bHotelId) === String(hotelId);
      });
      setBookings(filtered);
    } catch (err) {
      setBookingsError(
        err?.response?.data?.detail ||
          err?.message ||
          'Failed to load hotel bookings.'
      );
    } finally {
      setBookingsLoading(false);
    }
  }, [hotelId]);

  useEffect(() => {
    fetchHotelDetails();
    fetchHotelRooms();
    fetchHotelBookings();
  }, [fetchHotelDetails, fetchHotelRooms, fetchHotelBookings]);

  const hotelImages = Array.isArray(hotel?.images)
    ? hotel.images
    : hotel?.image
    ? [hotel.image]
    : hotel?.thumbnail
    ? [hotel.thumbnail]
    : [];

  const amenitiesList = Array.isArray(hotel?.amenities)
    ? hotel.amenities
    : Array.isArray(hotel?.amenities_list)
    ? hotel.amenities_list
    : [];

  const ownerInfo = hotel?.owner_details || hotel?.owner || {};

  return (
    <div className="min-h-screen bg-slate-50/80 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Navigation Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/admin/dashboard/hotels')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Hotels
            </button>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Admin Panel • Hotel Details
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {hotelLoading
                  ? 'Loading Property...'
                  : hotel?.name || `Hotel #${hotelId}`}
              </h1>
            </div>
          </div>

          {hotel && (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={hotel.approval_status || hotel.status} />
              {hotel.is_verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              )}
            </div>
          )}
        </div>

        {/* Section / Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white border border-slate-200/80 rounded-2xl w-fit shadow-xs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
                {tab.id === 'rooms' && !roomsLoading && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {rooms.length}
                  </span>
                )}
                {tab.id === 'bookings' && !bookingsLoading && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {bookings.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Error State for Hotel */}
        {hotelError && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-center gap-3 text-rose-700 text-sm font-medium">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{hotelError}</span>
          </div>
        )}

        {/* TAB A: PROPERTY OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {hotelLoading ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-slate-700" />
                <p className="text-sm font-semibold">
                  Loading property overview...
                </p>
              </div>
            ) : (
              hotel && (
                <>
                  {/* Main Info + Status Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h2 className="text-lg font-extrabold text-slate-900">
                            {hotel.name}
                          </h2>
                          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {[
                              hotel.address,
                              hotel.city,
                              hotel.state,
                              hotel.country,
                              hotel.pincode || hotel.zip_code,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'Address not provided'}
                          </p>
                        </div>
                        {hotel.star_rating && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            {hotel.star_rating} Star
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                          Property Description
                        </h3>
                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {hotel.description || 'No description provided.'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400">
                            Property Type
                          </p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {hotel.property_type || hotel.category || 'Hotel'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400">
                            Approval Status
                          </p>
                          <div className="mt-1">
                            <StatusBadge
                              status={hotel.approval_status || hotel.status}
                            />
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400">
                            Verification
                          </p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5 flex items-center gap-1.5">
                            {hotel.is_verified ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                Verified
                              </>
                            ) : (
                              <>
                                <Clock className="w-4 h-4 text-amber-500" />
                                Pending
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Contact & Owner Card */}
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                          Contact Information
                        </h3>
                        <div className="space-y-2.5 text-sm text-slate-700">
                          <div className="flex items-center gap-2.5">
                            <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>
                              {hotel.contact_phone ||
                                hotel.phone ||
                                'Not provided'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="truncate">
                              {hotel.contact_email ||
                                hotel.email ||
                                'Not provided'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                          Hotel Owner Information
                        </h3>
                        <div className="space-y-2 text-sm text-slate-700">
                          <div className="flex items-center gap-2.5">
                            <User className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="font-semibold">
                              {ownerInfo.full_name ||
                                ownerInfo.name ||
                                hotel.owner_name ||
                                'N/A'}
                            </span>
                          </div>
                          {(ownerInfo.email || hotel.owner_email) && (
                            <div className="flex items-center gap-2.5">
                              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                              <span className="truncate">
                                {ownerInfo.email || hotel.owner_email}
                              </span>
                            </div>
                          )}
                          {(ownerInfo.phone || hotel.owner_phone) && (
                            <div className="flex items-center gap-2.5">
                              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                              <span>
                                {ownerInfo.phone || hotel.owner_phone}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Amenities */}
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Amenities
                    </h3>
                    {amenitiesList.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No amenities listed for this property.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {amenitiesList.map((amenity, idx) => (
                          <span
                            key={amenity.id || idx}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
                          >
                            {typeof amenity === 'string'
                              ? amenity
                              : amenity.name || amenity.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Hotel Images */}
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-slate-500" />
                      Hotel Images ({hotelImages.length})
                    </h3>
                    {hotelImages.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No images uploaded for this property.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {hotelImages.map((img, idx) => {
                          const src =
                            typeof img === 'string'
                              ? img
                              : img.image || img.url;
                          return (
                            <div
                              key={img.id || idx}
                              className="aspect-video rounded-xl overflow-hidden bg-slate-100 border border-slate-200"
                            >
                              <img
                                src={src}
                                alt={`${hotel.name} ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        )}

        {/* TAB B: ROOM & INVENTORY */}
        {activeTab === 'rooms' && (
          <div className="space-y-4">
            {roomsLoading ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-slate-700" />
                <p className="text-sm font-semibold">
                  Loading room & inventory...
                </p>
              </div>
            ) : roomsError ? (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-center gap-3 text-rose-700 text-sm font-medium">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{roomsError}</span>
              </div>
            ) : rooms.length === 0 ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center text-slate-500">
                <BedDouble className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-bold text-slate-700">
                  No rooms found for this hotel
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  This property has not added any room types yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {rooms.map((room) => {
                  const roomImg =
                    (Array.isArray(room.images) && room.images[0]?.image) ||
                    (Array.isArray(room.images) && room.images[0]) ||
                    room.image ||
                    null;
                  const totalInventory =
                    room.total_rooms ?? room.total_inventory ?? room.quantity ?? 0;
                  const availableInventory =
                    room.available_rooms ??
                    room.available_inventory ??
                    totalInventory;
                  const price =
                    room.price_per_night ?? room.base_price ?? room.price ?? 0;

                  return (
                    <div
                      key={room.id}
                      className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs flex flex-col"
                    >
                      {roomImg && (
                        <div className="h-44 bg-slate-100 border-b border-slate-200">
                          <img
                            src={roomImg}
                            alt={room.name || room.room_type}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                                {room.room_type || 'Standard'}
                              </span>
                              <h3 className="text-base font-extrabold text-slate-900">
                                {room.name || room.title || `Room #${room.id}`}
                              </h3>
                            </div>
                            <StatusBadge
                              status={
                                room.status ||
                                (room.is_available !== false
                                  ? 'AVAILABLE'
                                  : 'UNAVAILABLE')
                              }
                            />
                          </div>
                          {room.description && (
                            <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                              {room.description}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">
                              Price / Night
                            </p>
                            <p className="font-extrabold text-slate-900 mt-0.5 flex items-center gap-0.5">
                              <IndianRupee className="w-3 h-3" />
                              {formatINR ? formatINR(price) : price}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">
                              Capacity
                            </p>
                            <p className="font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {room.max_guests || room.capacity || 2} Guests
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">
                              Total Units
                            </p>
                            <p className="font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                              <Layers className="w-3.5 h-3.5 text-slate-400" />
                              {totalInventory}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">
                              Available
                            </p>
                            <p className="font-extrabold text-emerald-700 mt-0.5">
                              {availableInventory}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB C: VIEW BOOKINGS */}
        {activeTab === 'bookings' && (
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
            {bookingsLoading ? (
              <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-slate-700" />
                <p className="text-sm font-semibold">
                  Loading hotel bookings...
                </p>
              </div>
            ) : bookingsError ? (
              <div className="p-6 flex items-center gap-3 text-rose-700 text-sm font-medium">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{bookingsError}</span>
              </div>
            ) : bookings.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <CalendarCheck className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-bold text-slate-700">
                  No bookings found for this hotel
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Reservations made for this property will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-4">Booking ID</th>
                      <th className="py-3.5 px-4">Customer</th>
                      <th className="py-3.5 px-4">Room</th>
                      <th className="py-3.5 px-4">Check-in / Out</th>
                      <th className="py-3.5 px-4">Amount</th>
                      <th className="py-3.5 px-4">Payment</th>
                      <th className="py-3.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {bookings.map((b) => {
                      const customerName =
                        b.guest_name ||
                        b.customer_name ||
                        b.user_details?.full_name ||
                        b.user?.full_name ||
                        'Guest';
                      const customerEmail =
                        b.guest_email ||
                        b.customer_email ||
                        b.user_details?.email ||
                        b.user?.email ||
                        '';
                      const roomName =
                        b.room_name ||
                        b.room_details?.name ||
                        b.room?.name ||
                        `Room #${b.room || ''}`;
                      const amount = b.total_amount ?? b.total_price ?? 0;

                      return (
                        <tr
                          key={b.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-extrabold text-slate-900">
                            #{b.booking_reference || b.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-800">
                              {customerName}
                            </p>
                            {customerEmail && (
                              <p className="text-[11px] text-slate-500">
                                {customerEmail}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-700">
                            {roomName}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">
                            <div>In: {b.check_in_date || b.check_in}</div>
                            <div>Out: {b.check_out_date || b.check_out}</div>
                          </td>
                          <td className="py-3.5 px-4 font-extrabold text-slate-900">
                            <span className="inline-flex items-center gap-0.5">
                              <IndianRupee className="w-3 h-3" />
                              {formatINR ? formatINR(amount) : amount}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge
                              status={b.payment_status || 'PENDING'}
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={b.booking_status || b.status || 'PENDING'} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminHotelDetails;
