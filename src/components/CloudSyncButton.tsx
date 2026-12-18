import React from 'react';

interface CloudSyncButtonProps {
  syncStatus: 'synced' | 'syncing' | 'offline' | 'guest';
  theme: 'dark' | 'light';
  onManualSync?: () => void;
  onOpenAuth: () => void;
}

export const CloudSyncButton: React.FC<CloudSyncButtonProps> = ({
  syncStatus,
  theme,
  onManualSync,
  onOpenAuth,
}) => {
  const isLight = theme === 'light';
  const isSynced = syncStatus === 'synced';
  const isSyncing = syncStatus === 'syncing';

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

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={title}
      title={title}
      className={`tactile-square-track ${isLight ? 'is-light' : 'is-dark'} ${
        isSynced ? 'is-synced' : 'is-caution'
      } ${isSyncing ? 'animate-pulse' : ''}`}
    >
      <span className={`tactile-square-thumb ${isLight ? 'is-light' : 'is-dark'} ${isSynced ? 'is-synced' : 'is-caution'}`}>
        <span className="theme-switch-rim" aria-hidden="true" />
        <span className="theme-switch-corona" aria-hidden="true" />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="cloud-sync-svg"
          aria-hidden="true"
        >
          {/* Status Mark ABOVE the Cloud */}
          {isSynced ? (
            <path
              d="M 8.5 5.8 L 11.1 8.2 L 16.0 3.2"
              className="cloud-sync-status is-synced"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <g className="cloud-sync-status is-caution">
              <path
                d="M 12 2.2 L 15.8 8.3 H 8.2 Z"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M 12 4.6 V 6.0" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="12" cy="7.2" r="0.65" className="cloud-caution-dot" />
            </g>
          )}

          {/* Crisp Cloud Outline Below */}
          <path
            d="M 7.5 20.5 H 17.5 A 3.4 3.4 0 0 0 18.2 13.8 A 4.7 4.7 0 0 0 9.0 12.4 A 3.7 3.7 0 0 0 7.5 20.5 Z"
            className="cloud-sync-glyph"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </button>
  );
};
