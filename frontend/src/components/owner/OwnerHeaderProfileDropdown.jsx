import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, User, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const OwnerHeaderProfileDropdown = ({
  avatarUrl = '',
  fullNameOverride = '',
  onOpenProfile,
}) => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const containerRef = useRef(null);

  const displayName =
    fullNameOverride ||
    `${user?.first_name || ''} ${user?.last_name || ''}`.trim() ||
    user?.name ||
    user?.username ||
    'Hotel Owner';

  const initials = (
    `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.trim() ||
    displayName.charAt(0) ||
    'H'
  ).toUpperCase();

  const resolvedAvatar = avatarUrl || user?.profile_picture || user?.avatar || '';
  const email = user?.email || '';

  useEffect(() => {
    setImgError(false);
  }, [resolvedAvatar]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleProfileClick = () => {
    setOpen(false);
    onOpenProfile?.();
  };

  const handleLogoutClick = () => {
    setOpen(false);
    logout?.();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full bg-white hover:bg-slate-50 border border-slate-200 transition-colors cursor-pointer"
      >
        <div className="w-8 h-8 rounded-full bg-[#8B63B5] text-white font-black text-xs flex items-center justify-center overflow-hidden shrink-0">
          {resolvedAvatar && !imgError ? (
            <img
              src={resolvedAvatar}
              alt={displayName}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="hidden sm:block text-left leading-tight min-w-0 max-w-[140px]">
          <p className="text-xs font-black text-slate-900 truncate">{displayName}</p>
          <p className="text-[10px] font-semibold text-[#8B63B5] truncate">Hotel Owner</p>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-150 shrink-0 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-900/10 z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#8B63B5] text-white font-black text-sm flex items-center justify-center overflow-hidden shrink-0">
              {resolvedAvatar && !imgError ? (
                <img
                  src={resolvedAvatar}
                  alt={displayName}
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-slate-900 truncate">{displayName}</p>
              {email && (
                <p className="text-[11px] font-medium text-slate-500 truncate">{email}</p>
              )}
            </div>
          </div>

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={handleProfileClick}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-[#F4EFFA] hover:text-[#8B63B5] transition-colors cursor-pointer text-left"
            >
              <User className="w-4 h-4 shrink-0" />
              <span>My Profile</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleLogoutClick}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerHeaderProfileDropdown;
