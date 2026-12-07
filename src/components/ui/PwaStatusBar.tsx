import { Download, RefreshCw, WifiOff } from 'lucide-react';
import type { PwaState } from '../../pwa/usePwa';

export function PwaStatusBar({ pwa }: { pwa: PwaState }) {
  if (pwa.isOnline && !pwa.canInstall && !pwa.updateAvailable) return null;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 pointer-events-auto">
      {!pwa.isOnline && (
        <div
          className="px-3 py-1.5 rounded-full bg-amber-950/90 border border-amber-500/60 text-amber-200 text-[11px] font-semibold shadow-xl flex items-center gap-1.5"
          role="status"
          data-testid="offline-banner"
        >
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Offline — using cached map</span>
        </div>
      )}

      {pwa.canInstall && (
        <button
          type="button"
          onClick={() => void pwa.install()}
          className="px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold shadow-xl flex items-center gap-1.5 transition-colors"
          data-testid="pwa-install-btn"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>
      )}

      {pwa.updateAvailable && (
        <button
          type="button"
          onClick={pwa.applyUpdate}
          className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shadow-xl flex items-center gap-1.5 transition-colors"
          data-testid="pwa-update-btn"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Update Ready — Reload</span>
        </button>
      )}
    </div>
  );
}
