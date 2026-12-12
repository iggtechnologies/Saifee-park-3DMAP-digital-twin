import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, QrCode, Smartphone, X } from 'lucide-react';
import {
  APK_FILENAME,
  APP_NAME,
  buildQrSvgData,
  getApkDownloadUrl,
  isMobileDevice,
} from '../../utils/apkDownload';

interface ApkDownloadModalProps {
  open: boolean;
  onClose: () => void;
  forceMobile?: boolean;
  downloadUrl?: string;
}

export function ApkDownloadModal({
  open,
  onClose,
  forceMobile,
  downloadUrl,
}: ApkDownloadModalProps) {
  const [detectedMobile, setDetectedMobile] = useState<boolean>(() => isMobileDevice());
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const isMobile = forceMobile ?? detectedMobile;
  const resolvedUrl = getApkDownloadUrl(downloadUrl);
  const qr = useMemo(() => (isMobile ? null : buildQrSvgData(resolvedUrl)), [isMobile, resolvedUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (forceMobile !== undefined || typeof window === 'undefined') return;
    const onResize = () => {
      setDetectedMobile(isMobileDevice());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [forceMobile]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(resolvedUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      /* clipboard permission denied or unavailable */
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2000] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Download ${APP_NAME} App`}
      data-testid="apk-download-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
              {isMobile ? <Smartphone className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Download {APP_NAME}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isMobile
                  ? 'Download the Android app (.apk) directly to your device.'
                  : 'Scan the QR code or use the link below to download the Android app.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app download dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex flex-col items-center text-center gap-4">
          {!isMobile && qr ? (
            <>
              <div className="bg-white p-3.5 rounded-2xl shadow-lg inline-flex items-center justify-center">
                <svg
                  viewBox={`0 0 ${qr.viewBoxSize} ${qr.viewBoxSize}`}
                  className="w-52 h-52"
                  role="img"
                  aria-label={`QR code to download ${APP_NAME} APK`}
                  data-testid="apk-qr-code"
                  shapeRendering="crispEdges"
                >
                  <rect width={qr.viewBoxSize} height={qr.viewBoxSize} fill="#ffffff" />
                  <path d={qr.path} fill="#0f172a" />
                </svg>
              </div>

              <a
                href={resolvedUrl}
                download={APK_FILENAME}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="apk-download-link"
                className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Download Android App (.apk)</span>
              </a>

              <div className="w-full flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-left">
                <a
                  href={resolvedUrl}
                  download={APK_FILENAME}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-0 text-[11px] text-slate-400 hover:text-slate-200 break-all font-mono transition-colors"
                >
                  {resolvedUrl}
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  aria-label={copied ? 'Link copied' : 'Copy download link'}
                  title={copied ? 'Copied!' : 'Copy download link'}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <Smartphone className="w-7 h-7" />
              </div>

              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                Install the {APP_NAME} Android app (.apk) directly on your mobile device for quick
                access.
              </p>

              <a
                href={resolvedUrl}
                download={APK_FILENAME}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="apk-download-link"
                className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Download {APP_NAME} (.apk)</span>
              </a>

              <a
                href={resolvedUrl}
                download={APK_FILENAME}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-slate-400 hover:text-slate-200 break-all font-mono transition-colors"
              >
                {resolvedUrl}
              </a>
            </>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-slate-800 flex justify-end shrink-0 bg-slate-900/95">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Map</span>
          </button>
        </div>
      </div>
    </div>
  );
}
