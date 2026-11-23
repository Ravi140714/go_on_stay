import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, Star } from 'lucide-react';
import { wishlistService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { isHotelActive } from '../utils/hotelFilter';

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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold uppercase tracking-wider mb-2">
            <Heart className="w-3.5 h-3.5 fill-teal-600 text-teal-600" /> {t('saved_stays')}
          </div>
          <h1 className="text-3xl font-black text-slate-900">{t('my_wishlist_title')}</h1>
          <p className="text-xs text-slate-500 font-semibold">{t('wishlist_subtitle')}</p>
        </div>

        {loading ? (
          <div className="text-center py-20 card-white">
            <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-xs font-bold text-slate-500">Loading saved wishlist properties...</p>
          </div>
        ) : activeItems.length === 0 ? (
          <div className="card-white p-12 text-center space-y-4">
            <Heart className="w-12 h-12 text-teal-600 mx-auto opacity-50" />
            <h3 className="text-lg font-black text-slate-900">{t('wishlist_empty')}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t('wishlist_empty_desc')}
            </p>
            <Link to="/search" className="btn-teal py-2.5 px-6 text-xs font-extrabold inline-flex">
              {t('browse_rooms')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeItems.map((item) => {
              const h = item.hotel_details;
              if (!h || !isHotelActive(h)) return null;
              return (
                <div key={item.id} className="card-white overflow-hidden flex flex-col group border border-slate-200 hover:shadow-lg transition-all">
                  <div className="relative h-48 bg-slate-200">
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
                      className="absolute top-3 right-3 p-2 rounded-full bg-white/90 backdrop-blur-md text-rose-600 shadow-md hover:bg-rose-600 hover:text-white transition-colors"
                      title="Remove from Wishlist"
                    >
                      <Heart className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  <div className="p-5 flex-grow space-y-3">
                    <h3 className="text-lg font-extrabold text-slate-900 line-clamp-1">{t(h.name)}</h3>
                    <p className="text-xs font-bold text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      {h.address ? t(h.address) : ''}{h.city ? `, ${t(h.city)}` : ''}
                    </p>
                    <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100 font-bold">
                      <span className="text-slate-500">{t('price_from')}:</span>
                      <span className="text-teal-600 font-black text-sm">₹{h.starting_price}/{t('night')}</span>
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
