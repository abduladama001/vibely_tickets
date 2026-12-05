import React from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useVibely } from '../lib/store';

export const OfflineIndicator: React.FC = () => {
  const { isOnline, pendingGateSyncCount, syncOfflineCheckIns } = useVibely();

  if (isOnline && pendingGateSyncCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[74px] left-4 lg:bottom-4 z-[60] flex items-center gap-2.5 rounded-xl bg-[#0D1614] border border-[#FBBF24]/50 px-3.5 py-2 text-xs font-semibold text-[#F7F5F0] shadow-lg no-print"
    >
      {!isOnline ? (
        <>
          <CloudOff className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
          <span>
            Offline mode — cached passes ready
            {pendingGateSyncCount > 0 ? ` (${pendingGateSyncCount} queued)` : ''}
          </span>
        </>
      ) : (
        <>
          <RefreshCw className="w-3.5 h-3.5 text-[#34D399] animate-spin shrink-0" aria-hidden="true" />
          <span>Syncing {pendingGateSyncCount} queued gate check-in(s)…</span>
          <button
            type="button"
            onClick={() => void syncOfflineCheckIns()}
            className="underline text-[#34D399] cursor-pointer"
          >
            Sync now
          </button>
        </>
      )}
    </div>
  );
};
