'use client';

import React from 'react';
import {
  Library,
  Search,
  BarChart3,
  Sparkles,
  Newspaper,
  Trophy,
  Calendar,
  LogIn,
  RefreshCw,
  User,
} from 'lucide-react';
import { ProfileMenu } from './ProfileMenu';

import { UserProfile } from '@/types/profile';

export type ViewMode = 'shelf' | 'grid' | 'list' | 'discover' | 'collections' | 'stats';

interface HeaderProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenLibrary: () => void;
  onOpenPairingModal: () => void;
  onOpenProfileModal?: () => void;
  onOpenGamingGoalModal?: () => void;
  onOpenWrappedModal?: () => void;
  onOpenSearchModal: () => void;
  onLogout: () => void;
  collectionsCount: number;
  isSyncing: boolean;
  totalGames: number;
  profileName?: string;
  profile?: UserProfile;
  discoverTab?: 'discover' | 'calendar' | 'toplist' | 'news';
  onDiscoverTabChange?: (tab: 'discover' | 'calendar' | 'toplist' | 'news') => void;
}

export function Header({
  viewMode,
  onViewModeChange,
  onOpenLibrary,
  onOpenPairingModal,
  onOpenProfileModal,
  onOpenGamingGoalModal,
  onOpenWrappedModal,
  onOpenSearchModal,
  onLogout,
  collectionsCount,
  isSyncing,
  totalGames,
  profileName,
  profile,
  discoverTab = 'discover',
  onDiscoverTabChange,
}: HeaderProps) {
  const isLibraryActive =
    viewMode === 'shelf' ||
    viewMode === 'grid' ||
    viewMode === 'list' ||
    viewMode === 'collections';

  const handleLogoClick = () => {
    onViewModeChange('discover');
    onDiscoverTabChange?.('discover');
  };

  const tabBaseClass =
    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap';
  const tabActiveClass = 'bg-zinc-800 text-white shadow-sm ring-1 ring-white/[0.08]';
  const tabInactiveClass = 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]';

  return (
    <>
      <header className="sticky top-0 z-30 h-16 bg-[#0d0e12]/90 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between lg:grid lg:grid-cols-[1fr_auto_1fr] gap-3">
          {/* 1. Left Zone: Clean Logo & Brand */}
          <button
            type="button"
            className="justify-self-start flex items-center gap-2.5 cursor-pointer select-none shrink-0 group"
            onClick={handleLogoClick}
          >
            <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center shadow-sm overflow-hidden shrink-0">
              <img
                src="/icon.png"
                alt="Gameshelf"
                className="w-full h-full object-contain p-0.5 select-none"
              />
            </div>
            <span className="text-[15px] font-bold tracking-tight text-white leading-none">
              Gameshelf
            </span>
            {isSyncing ? (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-zinc-400">
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>Synkar</span>
              </span>
            ) : !profileName && totalGames > 0 ? (
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                Gästläge · {totalGames}
              </span>
            ) : null}
          </button>

          {/* 2. Center Zone: Unified Navigation Capsule (Desktop) */}
          <nav className="justify-self-center hidden md:flex items-center gap-0.5 bg-zinc-900/90 border border-white/[0.07] rounded-full p-1">
            {profileName ? (
              // Inloggat läge: 3 huvudflikar (Samlingar & Önskelista bor i Bibliotek)
              <>
                <button
                  type="button"
                  onClick={() => onViewModeChange('discover')}
                  className={`${tabBaseClass} ${viewMode === 'discover' ? tabActiveClass : tabInactiveClass}`}
                >
                  <Sparkles className={`w-3.5 h-3.5 ${viewMode === 'discover' ? 'text-brand-red' : ''}`} />
                  <span>Utforska</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className={`${tabBaseClass} ${isLibraryActive ? tabActiveClass : tabInactiveClass}`}
                >
                  <Library className={`w-3.5 h-3.5 ${isLibraryActive ? 'text-brand-red' : ''}`} />
                  <span>Bibliotek</span>
                </button>

                <button
                  type="button"
                  onClick={() => onViewModeChange('stats')}
                  className={`${tabBaseClass} ${viewMode === 'stats' ? tabActiveClass : tabInactiveClass}`}
                >
                  <BarChart3 className={`w-3.5 h-3.5 ${viewMode === 'stats' ? 'text-brand-red' : ''}`} />
                  <span>Statistik</span>
                </button>
              </>
            ) : (
              // Utloggat läge: Upptäck, Nyheter, Topplistor, Kalender och Min hylla
              <>
                <button
                  type="button"
                  onClick={() => {
                    onViewModeChange('discover');
                    onDiscoverTabChange?.('discover');
                  }}
                  className={`${tabBaseClass} ${
                    viewMode === 'discover' && discoverTab === 'discover'
                      ? tabActiveClass
                      : tabInactiveClass
                  }`}
                >
                  <Sparkles
                    className={`w-3.5 h-3.5 ${
                      viewMode === 'discover' && discoverTab === 'discover' ? 'text-brand-red' : ''
                    }`}
                  />
                  <span>Utforska</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onViewModeChange('discover');
                    onDiscoverTabChange?.('news');
                  }}
                  className={`${tabBaseClass} ${
                    viewMode === 'discover' && discoverTab === 'news'
                      ? tabActiveClass
                      : tabInactiveClass
                  }`}
                >
                  <Newspaper
                    className={`w-3.5 h-3.5 ${
                      viewMode === 'discover' && discoverTab === 'news' ? 'text-brand-red' : ''
                    }`}
                  />
                  <span>Nyheter</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onViewModeChange('discover');
                    onDiscoverTabChange?.('toplist');
                  }}
                  className={`${tabBaseClass} ${
                    viewMode === 'discover' && discoverTab === 'toplist'
                      ? tabActiveClass
                      : tabInactiveClass
                  }`}
                >
                  <Trophy
                    className={`w-3.5 h-3.5 ${
                      viewMode === 'discover' && discoverTab === 'toplist' ? 'text-brand-red' : ''
                    }`}
                  />
                  <span>Topplistor</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onViewModeChange('discover');
                    onDiscoverTabChange?.('calendar');
                  }}
                  className={`${tabBaseClass} ${
                    viewMode === 'discover' && discoverTab === 'calendar'
                      ? tabActiveClass
                      : tabInactiveClass
                  }`}
                >
                  <Calendar
                    className={`w-3.5 h-3.5 ${
                      viewMode === 'discover' && discoverTab === 'calendar' ? 'text-brand-red' : ''
                    }`}
                  />
                  <span>Kalender</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className={`${tabBaseClass} ${isLibraryActive ? tabActiveClass : tabInactiveClass}`}
                >
                  <Library className={`w-3.5 h-3.5 ${isLibraryActive ? 'text-brand-red' : ''}`} />
                  <span>Min hylla</span>
                  {totalGames > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 tabular-nums leading-none">
                      {totalGames}
                    </span>
                  )}
                </button>
              </>
            )}
          </nav>

          {/* 3. Right Zone: Search Trigger & Profile */}
          <div className="justify-self-end flex items-center gap-2">
            {/* Dark Search & Add Trigger (⌘K) */}
            <button
              type="button"
              onClick={onOpenSearchModal}
              className="group flex items-center gap-2 h-9 px-2.5 sm:px-3 lg:w-56 rounded-xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-white/[0.08] hover:border-white/[0.16] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
              title="Sök eller lägg till spel (⌘K)"
            >
              <Search className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition shrink-0" />
              <span className="text-xs font-medium hidden sm:inline truncate">
                Sök spel…
              </span>
              <kbd className="hidden sm:inline-flex items-center ml-auto px-1.5 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-mono text-zinc-400 border border-white/[0.08]">
                ⌘K
              </kbd>
            </button>

            {/* Profile Dropdown / Login */}
            <ProfileMenu
              profileName={profileName}
              profile={profile}
              isSyncing={isSyncing}
              totalGames={totalGames}
              totalCollections={collectionsCount}
              onOpenPairingModal={onOpenPairingModal}
              onOpenProfileModal={onOpenProfileModal}
              onOpenGamingGoalModal={onOpenGamingGoalModal}
              onOpenWrappedModal={onOpenWrappedModal}
              onLogout={onLogout}
            />
          </div>
        </div>
      </header>

      {/* Sleek Native Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0d0e12]/95 backdrop-blur-xl border-t border-white/[0.06] px-2 py-1.5 flex items-center justify-around shadow-2xl safe-bottom">
        {profileName ? (
          // Inloggat läge på mobil: 5 balanserade platser
          <>
            <button
              type="button"
              onClick={() => onViewModeChange('discover')}
              className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition cursor-pointer ${
                viewMode === 'discover'
                  ? 'text-brand-red font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-[10px]">Utforska</span>
            </button>

            <button
              type="button"
              onClick={onOpenLibrary}
              className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition cursor-pointer ${
                isLibraryActive
                  ? 'text-brand-red font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Library className="w-5 h-5" />
              <span className="text-[10px]">Bibliotek</span>
            </button>

            <button
              type="button"
              onClick={onOpenSearchModal}
              className="flex flex-col items-center justify-center -mt-4 w-12 h-12 rounded-full bg-gradient-to-tr from-brand-red to-rose-500 text-white shadow-lg shadow-brand-red/30 transition transform active:scale-95 cursor-pointer"
              title="Sök eller lägg till spel"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => onViewModeChange('stats')}
              className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition cursor-pointer ${
                viewMode === 'stats'
                  ? 'text-brand-red font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="text-[10px]">Statistik</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenProfileModal?.()}
              className="flex flex-col items-center gap-1 py-1 px-2 rounded-xl text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
            >
              <User className="w-5 h-5" />
              <span className="text-[10px]">Profil</span>
            </button>
          </>
        ) : (
          // Utloggat läge på mobil: Utforska, Nyheter, Sök, Min hylla, Logga in
          <>
            <button
              type="button"
              onClick={() => {
                onViewModeChange('discover');
                onDiscoverTabChange?.('discover');
              }}
              className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition cursor-pointer ${
                viewMode === 'discover' && discoverTab === 'discover'
                  ? 'text-brand-red font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-[10px]">Utforska</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onViewModeChange('discover');
                onDiscoverTabChange?.('news');
              }}
              className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition cursor-pointer ${
                viewMode === 'discover' && discoverTab === 'news'
                  ? 'text-brand-red font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Newspaper className="w-5 h-5" />
              <span className="text-[10px]">Nyheter</span>
            </button>

            <button
              type="button"
              onClick={onOpenSearchModal}
              className="flex flex-col items-center justify-center -mt-4 w-12 h-12 rounded-full bg-gradient-to-tr from-brand-red to-rose-500 text-white shadow-lg shadow-brand-red/30 transition transform active:scale-95 cursor-pointer"
              title="Sök spel"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenLibrary}
              className={`relative flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition cursor-pointer ${
                isLibraryActive
                  ? 'text-brand-red font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Library className="w-5 h-5" />
              <span className="text-[10px]">Min hylla</span>
              {totalGames > 0 && (
                <span className="absolute top-0 right-1 w-3.5 h-3.5 rounded-full bg-amber-500 text-zinc-950 text-[8px] flex items-center justify-center font-bold">
                  {totalGames}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPairingModal}
              className="flex flex-col items-center gap-1 py-1 px-2 rounded-xl text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
              title="Logga in eller Skapa konto"
            >
              <LogIn className="w-5 h-5 text-zinc-300" />
              <span className="text-[10px]">Logga in</span>
            </button>
          </>
        )}
      </nav>
    </>
  );
}
