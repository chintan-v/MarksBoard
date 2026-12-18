import React, { useId } from 'react';

interface CloudSyncButtonProps {
  syncStatus: 'synced' | 'syncing' | 'offline' | 'guest';
  theme?: 'dark' | 'light';
  onManualSync?: () => void;
  onOpenAuth: () => void;
}

export const CloudSyncButton: React.FC<CloudSyncButtonProps> = ({
  syncStatus,
  theme = 'dark',
  onManualSync,
  onOpenAuth,
}) => {
  const rawMaskId = useId();
  const maskId = `cloud-knockout-${rawMaskId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isSynced = syncStatus === 'synced';
  const isSyncing = syncStatus === 'syncing';
  const isLight = theme === 'light';

  const handleClick = () => {
    if (syncStatus === 'guest') {
      onOpenAuth();
      return;
    }
    onManualSync?.();
  };

  const title = isSynced
    ? 'Cloud Synced to Supabase — click to re-sync'
    : isSyncing
    ? 'Syncing marks & changes to Supabase Cloud...'
    : syncStatus === 'offline'
    ? 'Cloud sync offline / unreachable — click to retry'
    : 'Not synced (Guest Mode) — click to sign in & sync to cloud';

  const cloudPath =
    'M 8.5 20.5 H 18.0 A 3.4 3.4 0 0 0 18.6 13.8 A 4.8 4.8 0 0 0 9.4 12.2 A 3.7 3.7 0 0 0 8.5 20.5 Z';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={title}
      title={title}
      className={`nav-glass-btn ${isLight ? 'is-light' : 'is-dark'} ${
        isSyncing ? 'animate-pulse' : ''
      }`}
    >
      <span className="theme-switch-rim" aria-hidden="true" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-[22px] h-[22px] overflow-visible relative z-10"
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="-4" y="-4" width="32" height="32" fill="white" />
            <path
              d={cloudPath}
              fill="black"
              stroke="black"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </mask>
        </defs>

        {/* Tick or Caution mark in top-left slightly behind the cloud (monochrome) */}
        <g mask={`url(#${maskId})`}>
          {isSynced ? (
            <path
              d="M 2.4 8.8 L 5.6 12.0 L 11.4 5.2"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <g>
              <path
                d="M 6.6 2.8 L 10.6 9.8 H 2.6 Z"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 6.6 5.4 V 7.1"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
              />
              <circle cx="6.6" cy="8.3" r="0.65" fill="currentColor" className="stroke-none" />
            </g>
          )}
        </g>

        {/* Foreground Cloud */}
        <path
          d={cloudPath}
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
};
