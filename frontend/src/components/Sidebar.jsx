import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ChevronDown, ChevronRight, Search, LogOut,
  LayoutDashboard, Hotel, HelpCircle,
  PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

/**
 * Professional Widescreen Sidebar Navigation
 * - Supports collapse/expand toggle from top header with persistent state
 * - GoOnStay Logo remains prominently displayed in both collapsed and expanded states
 * - Supports default crisp light theme and Five-Star Luxury Dark Charcoal & Metallic Gold theme ('luxury')
 */
const Sidebar = ({
  menuGroups = [],
  activeTab = '',
  onSelectTab,
  onHeaderClick,
  title = 'Admin Panel',
  subtitle = 'Super Master Controls',
  badgeText = 'FULL ACCESS',
  variant = 'default', // 'default' | 'luxury'
  mobileOpen = false,
  setMobileOpen = () => {}
}) => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('goonstay_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [expandedGroups, setExpandedGroups] = useState(() => {
    const initial = {};
    menuGroups.forEach((group, idx) => {
      initial[group.id || idx] = true;
    });
    return initial;
  });
  const [filterQuery, setFilterQuery] = useState('');

  const isLuxury = variant === 'luxury';

  const toggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('goonstay_sidebar_collapsed', next ? 'true' : 'false');
      } catch (err) {}
      return next;
    });
  };

  const toggleGroup = (groupId) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  return (
    <aside
      className={`sticky top-0 z-40 h-screen flex flex-col shrink-0 font-sans select-none transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-[58px]' : 'w-[225px] lg:w-[240px]'
      } ${
        isLuxury
          ? 'bg-[#121316] border-r border-[#22242B] text-slate-200 shadow-2xl'
          : 'bg-white border-r border-slate-200 text-slate-800'
      }`}
    >
      {/* Sidebar Header - Top with Collapse/Expand Toggle and Logo */}
      {isCollapsed ? (
        <div
          className={`py-3 px-2 flex flex-col items-center justify-center border-b shrink-0 transition-all ${
            isLuxury ? 'bg-[#121316] border-[#22242B]' : 'bg-white border-slate-200'
          }`}
        >
          {/* Logo / Profile Box - Clicking opens sidebar */}
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105 overflow-hidden ${
              isLuxury
                ? 'bg-[#18191E] border border-[#2D3039]'
                : 'bg-transparent border-0'
            }`}
            title="Open Sidebar"
            aria-label="Open Sidebar"
          >
            <img
              src="/home-logo.png"
              alt="GoOnStay Logo"
              className={`w-9 h-9 object-contain ${isLuxury ? 'brightness-0 invert' : ''}`}
            />
          </button>
        </div>
      ) : (
        <div
          className={`px-3.5 py-3 flex items-center justify-between border-b shrink-0 transition-all ${
            isLuxury
              ? 'bg-[#121316] border-[#22242B]'
              : 'bg-white border-slate-200'
          }`}
        >
          <div
            onClick={() => {
              if (onHeaderClick) {
                onHeaderClick();
              } else if (onSelectTab) {
                onSelectTab('OVERVIEW', '');
              }
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer group"
            title="Go to Executive Overview"
          >
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-all overflow-hidden ${
                isLuxury
                  ? 'bg-[#18191E] border border-[#2D3039] group-hover:scale-105'
                  : 'bg-transparent border-0 group-hover:scale-105'
              }`}
            >
              <img
                src="/home-logo.png"
                alt="GoOnStay Logo"
                className={`w-10 h-10 object-contain ${isLuxury ? 'brightness-0 invert' : ''}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                className={`text-[14px] font-black tracking-tight truncate transition-colors leading-snug ${
                  isLuxury
                    ? 'text-white group-hover:text-[#F3E5AB]'
                    : 'text-slate-900 group-hover:text-sky-700'
                }`}
              >
                {t(title)}
              </h2>
              {badgeText && (
                <div className="mt-0.5 flex items-center">
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-black uppercase tracking-wider whitespace-nowrap inline-flex items-center leading-none ${
                      isLuxury
                        ? 'bg-[#D4AF37]/15 text-[#F3E5AB] border border-[#D4AF37]/40 shadow-xs'
                        : 'bg-[#eaf3f9] text-sky-800 border border-sky-200 shadow-2xs'
                    }`}
                  >
                    {badgeText}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Top Collapse Button */}
          <button
            type="button"
            onClick={toggleCollapse}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ml-1 outline-none focus:outline-none ${
              isLuxury
                ? 'text-slate-400 hover:text-white hover:bg-[#1E2028]'
                : 'text-slate-500 hover:text-sky-700 hover:bg-sky-50'
            }`}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Menu Items Scrollable Section */}
      <div className={`flex-1 overflow-y-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        isCollapsed ? 'px-1 py-2 flex flex-col items-center space-y-1.5' : 'px-2 py-2.5 space-y-2'
      }`}>
        {menuGroups.map((group, gIdx) => {
          const groupId = group.id || `group-${gIdx}`;
          const isExpanded = expandedGroups[groupId] !== false || !!filterQuery;

          const filteredItems = group.items.filter(item =>
            !filterQuery ||
            item.label.toLowerCase().includes(filterQuery.toLowerCase()) ||
            (item.subItems && item.subItems.some(sub => sub.label.toLowerCase().includes(filterQuery.toLowerCase())))
          );

          if (filterQuery && filteredItems.length === 0) return null;

          if (isCollapsed) {
            return (
              <div key={groupId} className="w-full flex flex-col items-center space-y-1">
                {gIdx > 0 && (
                  <div className={`w-6 my-1.5 border-t ${isLuxury ? 'border-slate-800' : 'border-slate-200'}`} />
                )}
                {filteredItems.map((item) => {
                  const Icon = item.icon || LayoutDashboard;
                  const isActive = activeTab === item.id || item.subItems?.some(s => s.id === activeTab);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id, item.filter)}
                      title={t(item.label)}
                      className={`w-9 h-9 flex items-center justify-center rounded-xl relative cursor-pointer transition-all duration-150 outline-none focus:outline-none select-none ${
                        isActive
                          ? isLuxury
                            ? 'bg-gradient-to-r from-[#BF8E36] via-[#D8A74B] to-[#BF8E36] text-white shadow-md shadow-amber-950/40'
                            : 'bg-[#0284C7] text-white shadow-[0_4px_12px_rgba(2,132,199,0.25)]'
                          : isLuxury
                          ? 'text-slate-400 hover:text-[#F3E5AB] hover:bg-[#1A1C22]'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100/80'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                    </button>
                  );
                })}
              </div>
            );
          }

          return (
            <div key={groupId} className="space-y-1">
              {/* Group Title Accordion Header */}
              {group.title && (
                <button
                  type="button"
                  onClick={() => toggleGroup(groupId)}
                  className={`sidebar-group-header w-full flex items-center justify-between px-2.5 pt-1.5 pb-1 text-[10.5px] font-black uppercase tracking-wider text-left transition-colors cursor-pointer outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 ${
                    isLuxury
                      ? 'text-[#D4AF37] hover:text-[#F3E5AB]'
                      : 'text-sky-700/80 hover:text-sky-900'
                  }`}
                >
                  <span className="sidebar-group-title flex items-center gap-1.5 font-bold">
                    {group.icon && (
                      <group.icon className={`w-3.5 h-3.5 ${isLuxury ? 'text-[#D4AF37]' : 'text-sky-600'}`} />
                    )}
                    {t(group.title)}
                  </span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''} ${isLuxury ? 'text-[#D4AF37]' : 'text-slate-400'}`} />
                </button>
              )}

              {/* Sub-menu Items */}
              {isExpanded && (
                <div className="space-y-1">
                  {filteredItems.map((item) => {
                    const Icon = item.icon || LayoutDashboard;
                    const isActive = activeTab === item.id || item.subItems?.some(s => s.id === activeTab);

                    return (
                      <div key={item.id} className="space-y-0.5">
                        {/* Main Menu Button */}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id, item.filter);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-left cursor-pointer transition-colors duration-150 outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 select-none ${
                            isActive
                              ? isLuxury
                                ? 'bg-gradient-to-r from-[#BF8E36] via-[#D8A74B] to-[#BF8E36] text-white shadow-md shadow-amber-950/40 font-bold'
                                : 'bg-[#0284C7] text-white font-black shadow-[0_4px_12px_rgba(2,132,199,0.25)]'
                              : isLuxury
                              ? 'text-slate-400 hover:text-[#F3E5AB] hover:bg-[#1A1C22] font-medium'
                              : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100/80 font-bold'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                              isActive
                                ? isLuxury ? 'text-white' : 'text-white'
                                : isLuxury ? 'text-slate-400 group-hover:text-white' : 'text-[#475569] group-hover:text-[#0F172A]'
                            }`} />
                            <span className="truncate text-left">{t(item.label)}</span>
                          </div>
                        </button>

                        {/* Nested Sub-Menu List */}
                        {item.subItems && item.subItems.length > 0 && (
                          <div className={`ml-5 pl-2 border-l space-y-0.5 py-0.5 ${isLuxury ? 'border-slate-800' : 'border-sky-100'}`}>
                            {item.subItems.map((sub) => {
                              const isSubActive = activeTab === sub.id && (!sub.filter || sub.filterActive);
                              const SubIcon = sub.icon || ChevronRight;

                              return (
                                <button
                                  type="button"
                                  key={sub.id}
                                  onClick={() => {
                                    onSelectTab(sub.id, sub.filter);
                                  }}
                                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold transition-colors duration-150 text-left cursor-pointer outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 ${
                                    isSubActive
                                      ? isLuxury
                                        ? 'bg-[#BF8E36] text-white font-bold shadow-sm'
                                        : 'bg-[#0284C7] text-white font-black shadow-[0_2px_8px_rgba(2,132,199,0.25)]'
                                      : isLuxury
                                      ? 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 truncate flex-1 pr-1">
                                    <SubIcon className={`w-3 h-3 ${
                                      isSubActive
                                        ? isLuxury ? 'text-[#D4AF37]' : 'text-white'
                                        : 'text-[#475569]'
                                    }`} />
                                    <span className="truncate text-left">{t(sub.label)}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sidebar User Profile Card Footer */}
      <div
        className={`border-t shrink-0 ${
          isLuxury ? 'bg-[#121316] border-[#22242B]' : 'bg-slate-50/50 border-slate-200'
        } ${isCollapsed ? 'p-2 flex flex-col items-center gap-1.5' : 'px-3.5 py-2.5'}`}
      >
        {isCollapsed ? (
          <>
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                isLuxury
                  ? 'bg-gradient-to-br from-[#D4AF37] to-[#C5A880] text-slate-950 shadow-xs'
                  : 'bg-[#eaf3f9] border border-sky-200 text-sky-700'
              }`}
              title="Open Sidebar"
            >
              {user?.username?.charAt(0).toUpperCase() || 'A'}
            </button>
            <button
              type="button"
              onClick={logout}
              className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer outline-none focus:outline-none ${
                isLuxury
                  ? 'text-slate-400 hover:text-rose-400 hover:bg-rose-950/40'
                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
              }`}
              title={t('logout')}
              aria-label={t('logout')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </>
        ) : (
          <div
            className={`p-2 px-2.5 rounded-xl border flex items-center justify-between gap-2 ${
              isLuxury ? 'bg-[#18191E] border-[#2A2D35] shadow-md' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                  isLuxury
                    ? 'bg-gradient-to-br from-[#D4AF37] to-[#C5A880] text-slate-950 shadow-xs'
                    : 'bg-[#eaf3f9] border border-sky-200 text-sky-700'
                }`}
              >
                {user?.username?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-bold truncate leading-tight ${isLuxury ? 'text-white' : 'text-slate-900'}`}>
                  @{user?.username || 'admin'}
                </div>
                <div className={`text-[10px] font-medium uppercase truncate leading-tight ${isLuxury ? 'text-[#D4AF37]' : 'text-sky-700 font-bold'}`}>
                  {user?.role || 'HOTEL_OWNER'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer outline-none focus:outline-none focus:ring-0 active:outline-none focus-visible:outline-none border-0 ring-0 ${
                isLuxury
                  ? 'text-slate-400 hover:text-rose-400 hover:bg-rose-950/40'
                  : 'text-slate-400 hover:text-sky-700 hover:bg-sky-50'
              }`}
              title={t('logout')}
              aria-label={t('logout')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
