import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Heart, MapPin, Star, X, ArrowRight, Building2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { wishlistService } from '../services/customer/wishlistService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { isHotelActive } from '../utils/hotelFilter';

const WishlistDropdown = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const fetchWishlist = async () => {
    if (!user || (user.role && user.role !== 'CUSTOMER')) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const data = await wishlistService.getWishlist();
      const list = data?.results || (Array.isArray(data) ? data : []);
      const activeList = list.filter(item => item?.hotel_details && isHotelActive(item.hotel_details));
      setItems(activeList);
    } catch (err) {
      console.warn('Failed to fetch wishlist in header:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWishlist();

    const handleWishlistUpdate = () => {
      fetchWishlist();
    };

    window.addEventListener('wishlist:updated', handleWishlistUpdate);
    window.addEventListener('wishlistUpdated', handleWishlistUpdate);

    return () => {
      window.removeEventListener('wishlist:updated', handleWishlistUpdate);
      window.removeEventListener('wishlistUpdated', handleWishlistUpdate);
    };
  }, [user]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      fetchWishlist();
    }
  };

  const handleRemove = async (e, hotelId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await wishlistService.toggleWishlist(hotelId);
      setItems((prev) => prev.filter((item) => {
        const id = item.hotel_details?.id || item.hotel || item.id;
        return Number(id) !== Number(hotelId);
      }));
    } catch (err) {
      console.error('Failed to remove hotel from wishlist:', err);
    }
  };

  return (
    <div className="relative flex items-center" ref={dropdownRef}>
      {/* Wishlist Header Icon Button */}
      <button
        type="button"
        onClick={handleToggle}
        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer relative shrink-0 shadow-2xs ${
          isOpen
            ? 'bg-[#F4EFFA] text-[#8B63B5] border border-rose-300 ring-2 ring-rose-200'
            : 'bg-white hover:bg-[#F8FAFC] text-[#475569] hover:text-[#8B63B5] border border-[#E2E8F0]'
        }`}
        title={user ? `Saved Wishlist (${items.length})` : 'Wishlist'}
      >
        <Heart
          className={`w-3.5 h-3.5 transition-colors ${
            items.length > 0 ? 'fill-rose-500 text-[#8B63B5]' : 'text-[#475569]'
          }`}
        />
        {items.length > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F4EFFA]0 text-white text-[9px] font-black flex items-center justify-center shadow-md shadow-rose-500/30">
            {items.length > 9 ? '9+' : items.length}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-3 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 animate-in fade-in zoom-in-95 duration-200 z-50 text-left">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-xl bg-[#F4EFFA] text-[#8B63B5]">
                <Heart className="w-4 h-4 fill-rose-600 text-[#8B63B5]" />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <span>My Wishlist</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-[#764EA0] text-[10px] font-black">
                    {items.length}
                  </span>
                </h4>
                <p className="text-[10px] text-slate-400 font-bold">Saved stays & favorite hotels</p>
              </div>
            </div>

            <Link
              to="/wishlist"
              onClick={() => setIsOpen(false)}
              className="text-[11px] font-extrabold text-[#8B63B5] hover:text-[#764EA0] flex items-center gap-1 hover:underline cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* Body Content */}
          {loading && items.length === 0 ? (
            <div className="py-8 text-center">
              <div className="w-6 h-6 border-2 border-[#8B63B5] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs font-bold text-slate-400">Loading saved hotels...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-[#F4EFFA] text-[#A47FD0] flex items-center justify-center mx-auto">
                <Heart className="w-5 h-5 stroke-[1.5]" />
              </div>
              <p className="text-xs font-black text-slate-800">Your wishlist is empty</p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                Tap the heart on any hotel stay to save it here for quick access later.
              </p>
              <Link
                to="/search"
                onClick={() => setIsOpen(false)}
                className="inline-block mt-2 px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-xs"
              >
                Explore Stays
              </Link>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => {
                const h = item.hotel_details || (item.name ? item : null);
                if (!h) return null;
                const hotelId = h.id || item.hotel || item.id;
                const imgUrl = h.primary_image || h.cover_image || (h.images && h.images[0]?.display_url) || '/placeholder.jpg';
                const rating = h.guest_rating || h.star_rating;
                const price = h.starting_price || h.price_per_night;

                return (
                  <Link
                    key={item.id || hotelId}
                    to={`/hotels/${hotelId}`}
                    onClick={() => setIsOpen(false)}
                    className="p-2 rounded-2xl hover:bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 transition-all group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={imgUrl}
                        alt={h.name}
                        className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-100 group-hover:scale-105 transition-transform"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 group-hover:text-[#8B63B5] transition-colors truncate">
                          {t(h.name)}
                        </p>
                        <p className="text-[10px] text-slate-500 font-semibold flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-[#8B63B5] shrink-0" />
                          <span className="truncate">{t(h.city || 'India')}</span>
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          {rating ? (
                            <span className="text-[10px] font-black text-amber-600 flex items-center gap-0.5">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              <span>{Number(rating).toFixed(1)}</span>
                            </span>
                          ) : null}
                          {price ? (
                            <span className="text-[10px] font-black text-slate-900">
                              ₹{parseFloat(price).toLocaleString('en-IN')} <span className="text-slate-400 font-normal">/ night</span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleRemove(e, hotelId)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors cursor-pointer shrink-0"
                      title="Remove from Wishlist"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Footer */}
          {items.length > 0 && (
            <div className="pt-3 mt-2 border-t border-slate-100">
              <Link
                to="/wishlist"
                onClick={() => setIsOpen(false)}
                className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                <span>View Full Wishlist ({items.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WishlistDropdown;
