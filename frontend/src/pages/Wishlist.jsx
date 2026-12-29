import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, Star } from 'lucide-react';
import { wishlistService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { isHotelActive } from '../utils/hotelFilter';
import GoOnStayLoader from '../components/GoOnStayLoader';

const Wishlist = () => {
  const { showToast } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchWishlist = async () => {
    try {
      const data = await wishlistService.getWishlist();
      setItems(data.results || data);
    } catch (err) {
      console.error('Failed to load wishlist:', err);
      showToast('Failed to load wishlist.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWishlist();
  }, []);

  const handleRemove = async (hotelId, name) => {
    try {
      await wishlistService.toggleWishlist(hotelId);
      showToast(`Removed "${name}" from wishlist.`);
      setItems(items.filter((item) => item.hotel !== hotelId));
    } catch (err) {
      showToast('Failed to update wishlist.', 'error');
    }
  };

  const activeItems = useMemo(() => {
    return (items || []).filter((item) => item?.hotel_details && isHotelActive(item.hotel_details));
  }, [items]);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#eaf3f9] via-[#f1f7fb] to-[#f8fafc] text-slate-900">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F4EFFA] border border-[#E4D7F5] text-[#764EA0] text-xs font-bold uppercase tracking-wider mb-2">
            <Heart className="w-3.5 h-3.5 fill-[#8B63B5] text-[#8B63B5]" /> {t('saved_stays')}
          </div>
          <h1 className="text-3xl font-black text-slate-900">{t('my_wishlist_title')}</h1>
          <p className="text-xs text-slate-500 font-semibold">{t('wishlist_subtitle')}</p>
        </div>

        {loading ? (
          <div className="text-center py-16 card-white">
            <GoOnStayLoader variant="inline" size="md" />
          </div>
        ) : activeItems.length === 0 ? (
          <div className="card-white p-12 text-center space-y-4">
            <Heart className="w-12 h-12 text-[#8B63B5] mx-auto opacity-50" />
            <h3 className="text-lg font-black text-slate-900">{t('wishlist_empty')}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t('wishlist_empty_desc')}
            </p>
            <Link to="/search" className="btn-teal py-2.5 px-6 text-xs font-extrabold inline-flex">
              {t('browse_rooms')}
            </Link>
          </div>
        ) : (
          <div className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 pb-20 md:pb-0">
            {activeItems.map((item) => {
              const h = item.hotel_details;
              if (!h || !isHotelActive(h)) return null;
              return (
                <div key={item.id} className="card-white overflow-hidden flex flex-col group border border-slate-200 hover:shadow-lg transition-all">
                  {/* Compact Mobile Horizontal Card (< 768px) */}
                  <div className="md:hidden flex gap-3 p-3">
                    <Link to={`/hotels/${h.id}`} className="shrink-0">
                      <img
                        src={h.primary_image}
                        alt={h.name}
                        className="w-20 h-20 rounded-xl object-cover bg-slate-200"
                      />
                    </Link>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link to={`/hotels/${h.id}`} className="text-sm font-bold text-slate-900 truncate">
                            {t(h.name)}
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleRemove(h.id, h.name)}
                            className="text-[#8B63B5] shrink-0 cursor-pointer"
                            title="Remove from Wishlist"
                          >
                            <Heart className="w-4 h-4 fill-current" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {h.address ? t(h.address) : ''}{h.city ? `, ${t(h.city)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-xs font-black text-[#8B63B5]">₹{h.starting_price}/{t('night')}</span>
                        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {h.reviews_count > 0 && h.guest_rating ? Number(h.guest_rating).toFixed(1) : 'New'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Desktop Card (md and above) */}
                  <div className="hidden md:block relative h-48 bg-slate-200">
                    <img
                      src={h.primary_image}
                      alt={h.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3 glass-pill px-3 py-1 rounded-full text-[11px] font-black text-white flex items-center gap-1.5 border border-white/30 shadow-lg">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                      {h.reviews_count > 0 && h.guest_rating ? (
                        <>
                          <span className="font-black text-amber-300">{Number(h.guest_rating).toFixed(1)}</span>
                          <span className="text-[10px] text-white/80 font-semibold">({h.reviews_count})</span>
                        </>
                      ) : (
                        <span className="text-amber-300 font-black text-[10.5px]">New</span>
                      )}
                    </div>
                    <button
                      onClick={() => handleRemove(h.id, h.name)}
                      className="absolute top-3 right-3 p-2 rounded-full bg-white/90 backdrop-blur-md text-[#8B63B5] shadow-md hover:bg-[#8B63B5] hover:text-white transition-colors"
                      title="Remove from Wishlist"
                    >
                      <Heart className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  <div className="hidden md:block p-5 flex-grow space-y-3">
                    <h3 className="text-lg font-extrabold text-slate-900 line-clamp-1">{t(h.name)}</h3>
                    <p className="text-xs font-bold text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8B63B5] shrink-0" />
                      {h.address ? t(h.address) : ''}{h.city ? `, ${t(h.city)}` : ''}
                    </p>
                    <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100 font-bold">
                      <span className="text-slate-500">{t('price_from')}:</span>
                      <span className="text-[#8B63B5] font-black text-sm">₹{h.starting_price}/{t('night')}</span>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 border-t border-slate-100">
                    <Link
                      to={`/hotels/${h.id}`}
                      className="btn-teal w-full py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      {t('view_details')}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
};

export default Wishlist;
