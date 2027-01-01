import React, { useState, useEffect } from 'react';
import {
  ChevronDown, ChevronRight, PanelLeftClose, LogOut, X, LayoutDashboard
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/**
 * OwnerSidebar – Dedicated Blue-Themed SaaS Sidebar for Hotel Owner Panel.
 * Preserves all menuGroups, subItems, collapse/expand, mobile drawer, and logout.
 */
const OwnerSidebar = ({
  menuGroups = [],
  activeTab,
  onSelectTab,
  onHeaderClick,
  title = 'GoOnStay',
  badgeText = 'HOTEL OWNER',
  mobileOpen = false,
  setMobileOpen,
}) => {
  const { user, logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({});

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('goonstay_owner_sidebar_collapsed', next ? 'true' : 'false');
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  const toggleGroup = (groupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: prev[groupId] === false ? true : false,
    }));
  };

  const handleItemSelect = (id, filter) => {
    if (onSelectTab) {
      onSelectTab(id, filter);
    }
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const handleHeaderClick = () => {
    if (onHeaderClick) {
      onHeaderClick();
    } else if (onSelectTab) {
      onSelectTab('OVERVIEW', '');
    }
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const renderContent = (isMobile = false) => {
    const collapsedMode = !isMobile && isCollapsed;

    return (
      <>
        {/* Header */}
        {collapsedMode ? (
          <div className="py-4 px-2 flex flex-col items-center justify-center border-b border-slate-100 bg-white shrink-0">
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105"
              title="Open Sidebar"
              aria-label="Open Sidebar"
            >
              <img src="/home-logo.png" alt="GoOnStay Logo" className="w-8 h-8 object-contain" />
            </button>
          </div>
        ) : (
          <div className="px-4 py-2.5 flex items-center justify-between border-b border-slate-100 bg-white shrink-0">
            <div
              onClick={handleHeaderClick}
              className="flex items-center gap-2.5 cursor-pointer group flex-1 min-w-0"
              title="Go to Hotel Owner Dashboard"
            >
              <img
                src="/home-logo.png"
                alt="GoOnStay Logo"
                className="w-9 h-9 object-contain shrink-0 transition-transform group-hover:scale-105"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-extrabold tracking-tight text-slate-900 group-hover:text-[#8B63B5] truncate leading-tight">
                  {title}
                </h2>
                {badgeText && (
                  <span className="mt-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#F4EFFA] text-[#8B63B5] border border-[#E4D7F5] inline-flex items-center leading-none">
                    {badgeText}
                  </span>
                )}
              </div>
            </div>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen && setMobileOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer shrink-0 ml-2"
                title="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleCollapse}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#8B63B5] hover:bg-[#F4EFFA] transition-colors cursor-pointer shrink-0 ml-1"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Navigation Groups */}
        <div
          className={`flex-1 overflow-y-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            collapsedMode ? 'px-1.5 py-2 flex flex-col items-center space-y-0.5' : 'p-3 space-y-3'
          }`}
        >
          {menuGroups.map((group, gIdx) => {
            const groupId = group.id || `group-${gIdx}`;
            const isExpanded = expandedGroups[groupId] !== false;
            const filteredItems = group.items || [];
            if (filteredItems.length === 0) return null;

            if (collapsedMode) {
              return (
                <div key={groupId} className="w-full flex flex-col items-center space-y-0.5">
                  {gIdx > 0 && <div className="w-6 my-1 border-t border-slate-100" />}
                  {filteredItems.map((item) => {
                    const Icon = item.icon || LayoutDashboard;
                    const isActive = activeTab === item.id || item.subItems?.some((s) => s.id === activeTab);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleItemSelect(item.id, item.filter)}
                        title={item.label}
                        className={`w-9 h-9 flex items-center justify-center rounded-xl cursor-pointer transition-all duration-150 ${
                          isActive
                            ? 'bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] text-white shadow-md shadow-[#8B63B5]/25'
                            : 'text-slate-600 hover:text-[#8B63B5] hover:bg-[#F4EFFA]'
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
              <div key={groupId} className="space-y-0.5">
                {group.title && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(groupId)}
                    className="w-full flex items-center justify-between px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 text-left cursor-pointer"
                  >
                    <span className="whitespace-nowrap">{group.title}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isExpanded ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>
                )}

                {isExpanded && (
                  <div className="space-y-0.5">
                    {filteredItems.map((item) => {
                      const Icon = item.icon || LayoutDashboard;
                      const isActive = activeTab === item.id || item.subItems?.some((s) => s.id === activeTab);
                      return (
                        <div key={item.id} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => handleItemSelect(item.id, item.filter)}
                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-normal text-left cursor-pointer transition-all duration-150 ${
                              isActive
                                ? 'bg-gradient-to-r from-[#8B63B5] to-[#A47FD0] text-white shadow-md shadow-[#8B63B5]/25'
                                : 'text-black hover:bg-[#F4EFFA] hover:text-[#8B63B5]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  isActive ? 'text-white' : 'text-slate-600'
                                }`}
                              />
                              <span className="truncate whitespace-nowrap text-left">{item.label}</span>
                            </div>
                          </button>

                          {item.subItems && isActive && (
                            <div className="ml-4 pl-2 space-y-0.5 my-1 border-l border-[#E4D7F5]">
                              {item.subItems.map((sub) => {
                                const isSubActive = activeTab === sub.id && (!sub.filter || sub.filterActive);
                                const SubIcon = sub.icon || ChevronRight;
                                return (
                                  <button
                                    type="button"
                                    key={sub.id}
                                    onClick={() => handleItemSelect(sub.id, sub.filter)}
                                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-normal text-left cursor-pointer transition-colors ${
                                      isSubActive
                                        ? 'bg-[#F4EFFA] text-[#8B63B5] border border-[#E4D7F5]'
                                        : 'text-black hover:bg-slate-50'
                                    }`}
                                  >
                                    <SubIcon className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{sub.label}</span>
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

        {/* Minimal Sidebar Branding Card (hidden when collapsed) */}
        {!collapsedMode && (
          <div className="mx-3 mb-3 mt-auto shrink-0">
            <div className="relative h-28 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] px-4 flex items-center justify-between overflow-hidden select-none">
              {/* Subtle decorative purple shapes */}
              <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-[#E4D7F5]/60 pointer-events-none" />
              <div className="absolute -bottom-8 left-12 w-24 h-24 rounded-full bg-[#EAE0F6]/70 pointer-events-none" />

              {/* Left: Logo + Brand Name + Partner Portal */}
              <div className="relative z-10 flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2">
                  <img
                    src="/home-logo.png"
                    alt="GoOnStay"
                    className="w-7 h-7 object-contain shrink-0"
                  />
                  <span className="text-base font-black text-slate-900 tracking-tight truncate">
                    GoOnStay
                  </span>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#8B63B5]">
                  Partner Portal
                </span>
              </div>

              {/* Right: Minimal Hotel Building SVG Illustration */}
              <svg
                viewBox="0 0 64 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="relative z-10 w-16 h-16 shrink-0"
                aria-hidden="true"
              >
                <rect x="10" y="14" width="28" height="42" rx="3" fill="#D6C3EE" />
                <rect x="38" y="26" width="16" height="30" rx="2" fill="#C4A8E6" />
                <rect x="16" y="20" width="5" height="5" rx="1" fill="#FFFFFF" />
                <rect x="27" y="20" width="5" height="5" rx="1" fill="#FFFFFF" />
                <rect x="16" y="29" width="5" height="5" rx="1" fill="#FFFFFF" />
                <rect x="27" y="29" width="5" height="5" rx="1" fill="#FFFFFF" />
                <rect x="16" y="38" width="5" height="5" rx="1" fill="#FFFFFF" />
                <rect x="27" y="38" width="5" height="5" rx="1" fill="#FFFFFF" />
                <rect x="21" y="47" width="6" height="9" rx="1" fill="#8B63B5" />
                <rect x="43" y="32" width="5" height="5" rx="1" fill="#F4EFFA" />
                <rect x="43" y="41" width="5" height="5" rx="1" fill="#F4EFFA" />
                <rect x="6" y="55" width="52" height="3" rx="1.5" fill="#8B63B5" />
              </svg>
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:flex sticky top-0 z-40 h-screen flex-col shrink-0 bg-white border-r border-slate-100 text-slate-800 font-sans select-none overflow-hidden ${
          isCollapsed ? 'w-[64px]' : 'w-64'
        }`}
      >
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen && setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white border-r border-slate-100 flex flex-col shadow-2xl font-sans select-none rounded-r-2xl overflow-hidden">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};

export default OwnerSidebar;
