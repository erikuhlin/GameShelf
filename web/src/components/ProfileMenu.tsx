'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  LogOut,
  User,
  ChevronDown,
  RefreshCw,
  QrCode,
  Sparkles,
  Trophy,
  Crown,
} from 'lucide-react';

import { UserProfile } from '@/types/profile';
import { AVATAR_PRESETS, isGotySeason } from '@/lib/profileStore';

interface ProfileMenuProps {
  profileName?: string;
  profile?: UserProfile;
  isSyncing: boolean;
  totalGames: number;
  totalCollections: number;
  onOpenPairingModal: () => void;
  onOpenProfileModal?: () => void;
  onOpenGamingGoalModal?: () => void;
  onOpenWrappedModal?: () => void;
  onLogout: () => void;
}

export function ProfileMenu({
  profileName,
  profile,
  isSyncing,
  totalGames,
  totalCollections,
  onOpenPairingModal,
  onOpenProfileModal,
  onOpenGamingGoalModal,
  onOpenWrappedModal,
  onLogout,
}: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // If not logged in / paired, render Login/Pair button
  if (!profileName) {
    return (
      <button
        type="button"
        onClick={onOpenPairingModal}
        className="h-9 flex items-center gap-2 px-3.5 text-xs font-semibold bg-zinc-900/90 hover:bg-zinc-800/90 text-zinc-200 border border-white/[0.08] hover:border-white/[0.15] rounded-xl transition shadow-sm active:scale-95 cursor-pointer"
        title="Logga in eller Skapa konto (Webb & iPhone)"
      >
        <User className="w-3.5 h-3.5 text-brand-red" />
        <span>Logga in</span>
      </button>
    );
  }

  const renderAvatar = (size: 'sm' | 'md' = 'sm') => {
    if (profile?.avatarType === 'custom' && profile.avatarCustomImage) {
      return (
        <img
          src={profile.avatarCustomImage}
          alt="Avatar"
          className={`${size === 'sm' ? 'w-6 h-6' : 'w-10 h-10'} rounded-full object-cover shadow-inner`}
        />
      );
    }
    if (profile?.avatarType?.startsWith('preset:')) {
      const preset = AVATAR_PRESETS.find((p) => p.id === profile.avatarType);
      if (preset) {
        return (
          <div
            style={{
              background: `linear-gradient(135deg, ${preset.gradientColors[0]}, ${preset.gradientColors[1]})`,
            }}
            className={`${
              size === 'sm' ? 'w-6 h-6 text-xs' : 'w-10 h-10 text-lg'
            } rounded-full flex items-center justify-center shadow-inner`}
          >
            <span>{preset.icon}</span>
          </div>
        );
      }
    }
    const initial = (profileName || profile?.username || 'S').charAt(0).toUpperCase();
    return (
      <div
        className={`${
          size === 'sm' ? 'w-6 h-6 text-xs' : 'w-10 h-10 text-sm'
        } rounded-full bg-gradient-to-tr from-brand-red to-rose-500 text-white flex items-center justify-center font-bold shadow-inner`}
      >
        {initial}
      </div>
    );
  };

  return (
    <div className="relative" ref={menuRef}>
      {/* Profile Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title={isSyncing ? 'Synkroniserar med iPhone…' : 'Synkad med iPhone'}
        className="h-9 flex items-center gap-2 px-2.5 bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/[0.08] hover:border-white/[0.15] rounded-xl transition cursor-pointer"
      >
        {/* Avatar */}
        <div className="relative">
          {renderAvatar('sm')}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[#0d0e12] ${
              isSyncing ? 'bg-amber-400' : 'bg-emerald-500'
            }`}
          />
        </div>

        {/* Name */}
        <span className="text-xs font-semibold text-zinc-200 hidden sm:inline">
          {profileName}
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 bg-[#14151b] border border-zinc-800 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header info */}
          <div className="p-3 bg-zinc-950/60 rounded-xl border border-zinc-800/80 mb-2">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                {renderAvatar('md')}
              </div>
              <div className="overflow-hidden">
                <h4 className="text-sm font-bold text-white truncate">{profileName}</h4>
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-medium ${
                    isSyncing ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {isSyncing ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                  <span>{isSyncing ? 'Synkroniserar…' : 'Synkad med iPhone'}</span>
                </div>
              </div>
            </div>

            {/* Quick Stats in Menu */}
            <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-zinc-800/80 text-center">
              <div className="bg-zinc-900/80 rounded-lg py-1.5 px-2">
                <div className="text-xs font-bold text-white">{totalGames}</div>
                <div className="text-[10px] text-zinc-400">Spel i hyllan</div>
              </div>
              <div className="bg-zinc-900/80 rounded-lg py-1.5 px-2">
                <div className="text-xs font-bold text-white">{totalCollections}</div>
                <div className="text-[10px] text-zinc-400">Samlingar</div>
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenGamingGoalModal?.();
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-amber-300 hover:text-amber-200 hover:bg-amber-950/25 rounded-xl transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>Spelmål {new Date().getFullYear()}</span>
              </div>
              {profile?.annualGamingGoal && (
                <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">
                  {profile.annualGamingGoal} spel
                </span>
              )}
            </button>

            {isGotySeason() && onOpenWrappedModal && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenWrappedModal();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-amber-300 hover:text-amber-200 hover:bg-amber-950/25 rounded-xl transition cursor-pointer"
              >
                <Crown className="w-4 h-4 text-amber-400" />
                <span>Spelåret Wrapped {new Date().getFullYear()}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenProfileModal?.();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded-xl transition cursor-pointer"
            >
              <User className="w-4 h-4 text-brand-red" />
              <span>Min profil & Spel-DNA</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenPairingModal();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded-xl transition cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-zinc-400" />
              <span>Koppla en annan iPhone / Visa kod</span>
            </button>

            <div className="border-t border-white/[0.06] pt-1.5 mt-1.5 space-y-1">
              <a
                href="/test-progress"
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] rounded-xl transition"
              >
                <Sparkles className="w-4 h-4 text-zinc-500" />
                <span>Lab: Kapitel & Framsteg</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  if (confirm('Vill du koppla från och logga ut från denna webbläsare?')) {
                    onLogout();
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-xl transition cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>Logga ut / Koppla från</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
