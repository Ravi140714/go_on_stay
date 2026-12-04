import React, { useState, useEffect } from 'react';
import { Menu, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * AdminSidebar – Clean White & Soft Purple Pill Navigation
 * Matches the GoOnStay Admin UI/UX redesign without affecting Owner/Customer/Staff sidebars.
 */
const AdminSidebar = ({
  menuGroups = [],
  activeTab,
  onSelectTab,
  onHeaderClick,
  title = 'GoOnStay.',
  badgeText = 'SUPERADMIN',
}) => {
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('goonstay_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('goonstay_admin_sidebar_collapsed', next ? 'true' : 'false');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleItemClick = (item) => {
    if (onSelectTab) {
      onSelectTab(item.id, item.filter);
    }
    setMobileOpen(false);
  };

  const renderBrandHeader = (collapsed = false) => (
    <div
      className={`flex items-center ${
        collapsed ? 'justify-center px-2 py-5' : 'justify-between px-5 py-5'
      } border-b border-slate-100 shrink-0`}
    >
      <button
        type="button"
        onClick={() => {
          if (collapsed) {
            toggleCollapse();
          } else if (onHeaderClick) {
            onHeaderClick();
          } else if (onSelectTab) {
            onSelectTab('OVERVIEW', '');
          }
        }}
        className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-left"
        title={collapsed ? 'Expand Sidebar' : 'Go to Dashboard'}
      >
        <img
          src="/home-logo.png"
          alt="GoOnStay Logo"
          className="w-8 h-8 object-contain shrink-0 transition-transform group-hover:scale-105"
        />
        {!collapsed && (
          <div className="min-w-0">
            <span className="text-lg font-extrabold tracking-tight text-slate-900 block leading-none">
              {title}
            </span>
            {badgeText && (
              <span className="text-[9px] font-bold uppercase tracking-widest text-[#8B63B5] block mt-1">
                {badgeText}
              </span>
            )}
          </div>
        )}
      </button>

      {!collapsed && (
        <button
          type="button"
          onClick={toggleCollapse}
          className="hidden md:flex w-7 h-7 rounded-lg items-center justify-center text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors cursor-pointer"
          title="Collapse Sidebar"
          aria-label="Collapse Sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const renderNavItems = (collapsed = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {menuGroups.map((group) => (
        <div key={group.id} className="space-y-1.5">
          {!collapsed && group.title && (
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {t(group.title)}
            </div>
          )}
          {group.items
            .filter(
              (item) =>
                !(
                  collapsed &&
                  (String(item.id || '').toLowerCase().includes('logout') ||
                    String(item.label || '').toLowerCase().includes('logout'))
                )
            )
            .map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item)}
                title={collapsed ? t(item.label) : undefined}
                className={`w-full flex items-center ${
                  collapsed ? 'justify-center px-2 py-3' : 'justify-between px-4 py-2.5'
                } rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#8E65B8] to-[#A47FD0] text-white shadow-md shadow-[#8E65B8]/25'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span className={`flex items-center ${collapsed ? '' : 'gap-3 min-w-0'}`}>
                  {Icon && (
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-400'
                      }`}
                    />
                  )}
                  {!collapsed && <span className="truncate whitespace-nowrap">{t(item.label)}</span>}
                </span>
                {!collapsed && item.badge !== null && item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F4EFFA] text-[#8B63B5]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile Drawer Trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed bottom-5 left-5 z-50 w-12 h-12 rounded-2xl bg-gradient-to-r from-[#8E65B8] to-[#A47FD0] text-white shadow-lg shadow-[#8E65B8]/30 flex items-center justify-center cursor-pointer"
        aria-label="Open Admin Menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white h-full flex flex-col shadow-2xl border-r border-slate-100 overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <img src="/home-logo.png" alt="GoOnStay Logo" className="w-8 h-8 object-contain" />
                <span className="text-lg font-extrabold text-slate-900">{title}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNavItems(false)}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-white border-r border-slate-100 sticky top-0 h-screen shrink-0 overflow-hidden ${
          isCollapsed ? 'w-[76px]' : 'w-60'
        }`}
      >
        {renderBrandHeader(isCollapsed)}
        {renderNavItems(isCollapsed)}
        {isCollapsed && (
          <div className="p-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={toggleCollapse}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors cursor-pointer"
              title="Expand Sidebar"
              aria-label="Expand Sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

export default AdminSidebar;
