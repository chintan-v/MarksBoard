import React, { useState, useEffect, useRef } from 'react';
import {
  Award,
  ArrowLeftRight,
  UserCog,
} from 'lucide-react';
import type { StudentProfile } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { CloudSyncButton } from './CloudSyncButton';

interface Props {
  profile: StudentProfile;
  onSelectOverview: () => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
  onOpenGradingScale: () => void;
  syncStatus?: 'synced' | 'syncing' | 'offline' | 'guest';
  onManualSync?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

export const Navbar: React.FC<Props> = ({
  profile,
  onSelectOverview,
  onOpenProfile,
  onOpenAuth,
  onOpenGradingScale,
  syncStatus = 'synced',
  onManualSync,
  theme = 'dark',
  onToggleTheme,
}) => {
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAccountMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-[#F4EDE0]/15 bg-[#14213D]/80 backdrop-blur-2xl">
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-14 h-20 flex items-center justify-between gap-4">
        {/* Left: Brand & Institution */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onSelectOverview}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#14213D] via-[#243864] to-[#F4EDE0]/40 p-0.5 shadow-lg shadow-black/40 group-hover:scale-105 transition-transform shrink-0 border border-[#F4EDE0]/20">
              <div className="w-full h-full bg-[#14213D] rounded-[14px] flex items-center justify-center font-bold text-lg text-[#F4EDE0] font-heading shadow-inner">
                ⚡
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight font-heading text-[#F4EDE0] group-hover:text-white transition-colors">
                  MarksBoard
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#F4EDE0]/15 text-[#F4EDE0] border border-[#F4EDE0]/30 shadow-xs">
                  ENGG
                </span>
              </div>
              <div className="font-rouge text-[15px] leading-tight text-[#F4EDE0]/75 truncate max-w-[200px] sm:max-w-none">
                {profile.college}
              </div>
            </div>
          </button>
        </div>

        {/* Right: Grading Scale Icon, Cloud Sync, Theme Toggle & Avatar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Grading Scale (Glassmorphism Curved-Square Icon Button) */}
          <button
            type="button"
            onClick={onOpenGradingScale}
            className={`nav-glass-btn ${theme === 'light' ? 'is-light' : 'is-dark'}`}
            title="View DSU 10-Point CBCS Grading Scale"
            aria-label="View DSU 10-Point CBCS Grading Scale"
          >
            <span className="theme-switch-rim" aria-hidden="true" />
            <Award className="w-[18px] h-[18px] relative z-10" />
          </button>

          {/* Cloud Database Sync Status (Matching Glassmorphism Curved Square) */}
          <CloudSyncButton
            syncStatus={syncStatus}
            theme={theme}
            onManualSync={onManualSync}
            onOpenAuth={onOpenAuth}
          />

          {/* Theme Switcher: Tactile Animated Dark <-> Light Toggle */}
          <ThemeToggle theme={theme} onToggle={() => onToggleTheme?.()} />

          {/* Unified Engineering Profile & Switch Account Emoji Avatar (No Box/Placeholder) */}
          <div className="relative shrink-0" ref={accountMenuRef}>
            <button
              type="button"
              onClick={() => setIsAccountMenuOpen((prev) => !prev)}
              aria-expanded={isAccountMenuOpen}
              aria-haspopup="menu"
              title="Engineer Profile & Switch Account"
              className="p-1 rounded-xl hover:scale-110 active:scale-95 transition-transform cursor-pointer flex items-center justify-center"
            >
              {profile.avatar.startsWith('http') ? (
                <img
                  src={profile.avatar}
                  alt="Profile"
                  className="w-7 h-7 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="text-2xl leading-none select-none">
                  {profile.avatar || '👨‍💻'}
                </span>
              )}
            </button>

            {isAccountMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl glass-panel-deep border border-[#F4EDE0]/20 bg-[#14213D]/95 p-1.5 shadow-2xl shadow-black/60 z-50 animate-fadeIn space-y-1"
              >
                <div className="px-3 py-2 border-b border-[#F4EDE0]/10">
                  <div className="text-xs font-bold text-[#F4EDE0] truncate">
                    {profile.name}
                  </div>
                  <div className="text-[10px] font-mono text-[#F4EDE0]/60 truncate">
                    {profile.isGuest ? 'Guest Preview Account' : profile.usn}
                  </div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#F4EDE0] hover:bg-[#F4EDE0]/15 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <UserCog className="w-3.5 h-3.5 text-[#F4EDE0]/80 shrink-0" />
                  <span>Engineer Profile & Settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#F4EDE0] hover:bg-[#F4EDE0]/15 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#F4EDE0]/80 shrink-0" />
                  <span>Switch Account</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
