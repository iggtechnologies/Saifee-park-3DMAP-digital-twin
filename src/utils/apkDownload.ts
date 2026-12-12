import QRCode from 'qrcode';

export const APP_NAME = 'Saifee Park 3D';
export const APK_FILENAME = 'saifee-park-3d.apk';
export const DEFAULT_APK_DOWNLOAD_URL =
  'https://github.com/iggtechnologies/Saifee-park-3DMAP-digital-twin/releases/latest/download/saifee-park-3d.apk';

export interface DeviceSignals {
  userAgent?: string;
  innerWidth?: number;
  maxTouchPoints?: number;
}

export interface QrSvgData {
  viewBoxSize: number;
  moduleCount: number;
  path: string;
}

/**
 * Resolves the APK download URL from an explicit override, Vite env var, or default GitHub Release asset.
 */
export function getApkDownloadUrl(overrideUrl?: string): string {
  const trimmedOverride = overrideUrl?.trim();
  if (trimmedOverride) return trimmedOverride;

  const envUrl = (import.meta.env?.VITE_APK_DOWNLOAD_URL as string | undefined)?.trim();
  if (envUrl) return envUrl;

  return DEFAULT_APK_DOWNLOAD_URL;
}

/**
 * Detects phones/tablets and narrow mobile viewports while keeping touchscreen laptops on desktop view.
 */
export function isMobileDevice(signals?: DeviceSignals): boolean {
  const userAgent =
    signals?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const maxTouchPoints =
    signals?.maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);
  const innerWidth =
    signals?.innerWidth ?? (typeof window !== 'undefined' ? window.innerWidth : undefined);

  if (/android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(userAgent)) {
    return true;
  }

  // iPadOS reports a Macintosh user agent with touch points enabled.
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) {
    return true;
  }

  if (typeof innerWidth === 'number' && innerWidth > 0 && innerWidth < 768) {
    return true;
  }

  return false;
}

/**
 * Builds a run-length-merged SVG path for a QR code symbol so it renders crisply at any size.
 */
export function buildQrSvgData(text: string, margin = 4): QrSvgData {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const segments: string[] = [];

  for (let row = 0; row < size; row++) {
    let col = 0;
    while (col < size) {
      if (!qr.modules.get(row, col)) {
        col++;
        continue;
      }
      const startCol = col;
      while (col < size && qr.modules.get(row, col)) {
        col++;
      }
      const runLength = col - startCol;
      segments.push(`M${startCol + margin} ${row + margin}h${runLength}v1h-${runLength}z`);
    }
  }

  return {
    viewBoxSize: size + margin * 2,
    moduleCount: size,
    path: segments.join(''),
  };
}
