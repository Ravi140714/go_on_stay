import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Hotel, Mail, Phone, MapPin, ShieldCheck, Heart, Sparkles, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Footer = () => {
  const location = useLocation();
  const { t } = useLanguage();

  // Show footer strictly on Home page ('/') only
  if (location.pathname !== '/') {
    return null;
  }

  return (
    <footer className="relative bg-white text-slate-600 border-t border-slate-100 pt-14 pb-10 overflow-hidden shadow-xs">
      {/* Subtle Pastel Ambient Glow */}
      <div className="absolute -top-24 left-1/4 w-96 h-96 bg-[#8B63B5]/8 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-24 right-1/4 w-96 h-96 bg-emerald-400/8 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-slate-100">
          
          {/* Brand Info */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-3 group">
              <img
                src="/home-logo.png"
                alt="GoOnStay Logo"
                className="h-10 sm:h-11 w-auto object-contain group-hover:scale-105 transition-transform duration-300"
              />
              <div>
                <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-none block">
                  Go<span className="text-[#8B63B5]">On</span>Stay
                </span>
                <span className="text-[10px] text-[#8B63B5] font-bold uppercase tracking-widest block pt-1">
                  Premium Vacation & Hotel Stays
                </span>
              </div>
            </Link>
            <p className="text-xs text-slate-500 leading-relaxed font-medium">
              GoOnStay is an independent luxury & boutique hotel reservation engine offering direct room bookings, instant confirmation, best price guarantee, and verified reviews.
            </p>
            <div className="p-3 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center gap-2.5 text-xs text-[#764EA0] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#8B63B5] shrink-0" />
              <span>100% Verified Properties & Secure Payments</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <span>{t('quick_links')}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#8B63B5]"></span>
            </h4>
            <ul className="space-y-2.5 text-xs font-semibold text-slate-600">
              <li>
                <Link to="/search" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('find_rooms')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link to="/offers" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('available_offers')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('about')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('help_support')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
            </ul>
          </div>

          {/* For Hotel Owners */}
          <div>
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <span>{t('partner_with_us')}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            </h4>
            <ul className="space-y-2.5 text-xs font-semibold text-slate-600">
              <li>
                <Link to="/become-host" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('become_host_list')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('owner_portal')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link to="/partner-benefits" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>{t('partner_benefits')}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link to="/real-time-inventory" className="hover:text-[#8B63B5] transition-colors flex items-center gap-1 group">
                  <span>Real-Time Inventory</span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-1.5">
              <span>Customer Care</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#8B63B5]"></span>
            </h4>
            <ul className="space-y-3 text-xs font-semibold text-slate-600">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#8B63B5] shrink-0 mt-0.5" />
                <span>CG Road, Navrangpura, Ahmedabad, Gujarat 380009</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>+91 79 4000 8888 (24x7 Support)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#8B63B5] shrink-0" />
                <span>support@goonstay.com</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Footer Bottom */}
        <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-medium">
          <p>© 2026 GoOnStay Platform. {t('all_rights_reserved')}</p>
          <div className="flex items-center gap-2 font-semibold">
            <span>Crafted with</span>
            <Heart className="w-3.5 h-3.5 text-[#8B63B5] fill-[#8B63B5] animate-pulse" />
            <span>for seamless hotel booking experiences</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
