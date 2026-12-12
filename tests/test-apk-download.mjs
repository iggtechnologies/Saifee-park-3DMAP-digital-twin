// Unit and SSR render tests for APK download helpers, QR SVG generation, and ApkDownloadModal.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { record } from './lib.mjs';

const S = 'apk-download';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  record(S, name, ok, detail);
};

try {
  const {
    DEFAULT_APK_DOWNLOAD_URL,
    getApkDownloadUrl,
    isMobileDevice,
    buildQrSvgData,
  } = await server.ssrLoadModule('/src/utils/apkDownload.ts');
  const { ApkDownloadModal } = await server.ssrLoadModule('/src/components/ui/ApkDownloadModal.tsx');

  // 1. Download URL resolution
  check(
    'getApkDownloadUrl falls back to GitHub Releases APK URL',
    getApkDownloadUrl() === DEFAULT_APK_DOWNLOAD_URL && DEFAULT_APK_DOWNLOAD_URL.endsWith('.apk'),
    getApkDownloadUrl(),
  );
  check(
    'getApkDownloadUrl honors trimmed override URL',
    getApkDownloadUrl('  https://example.com/app.apk  ') === 'https://example.com/app.apk',
  );
  check(
    'getApkDownloadUrl ignores whitespace-only override',
    getApkDownloadUrl('   ') === DEFAULT_APK_DOWNLOAD_URL,
  );

  // 2. Device detection (mobile vs desktop/laptop)
  check(
    'Android phone is detected as mobile',
    isMobileDevice({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
      innerWidth: 390,
      maxTouchPoints: 5,
    }) === true,
  );
  check(
    'iPhone is detected as mobile',
    isMobileDevice({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      innerWidth: 390,
      maxTouchPoints: 5,
    }) === true,
  );
  check(
    'iPadOS Macintosh UA with touch points is detected as mobile',
    isMobileDevice({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      innerWidth: 820,
      maxTouchPoints: 5,
    }) === true,
  );
  check(
    'narrow viewport (<768px) is detected as mobile',
    isMobileDevice({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      innerWidth: 500,
      maxTouchPoints: 0,
    }) === true,
  );
  check(
    'desktop Chrome (1440px) is detected as desktop',
    isMobileDevice({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      innerWidth: 1440,
      maxTouchPoints: 0,
    }) === false,
  );
  check(
    'touchscreen Windows laptop (1440px) is detected as desktop',
    isMobileDevice({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      innerWidth: 1440,
      maxTouchPoints: 10,
    }) === false,
  );

  // 3. QR SVG generation
  const qrDefault = buildQrSvgData(DEFAULT_APK_DOWNLOAD_URL);
  const qrRepeat = buildQrSvgData(DEFAULT_APK_DOWNLOAD_URL);
  const qrOther = buildQrSvgData('https://example.com/other.apk');
  check(
    'buildQrSvgData produces valid QR dimensions and SVG path',
    qrDefault.moduleCount >= 21 &&
      qrDefault.viewBoxSize === qrDefault.moduleCount + 8 &&
      qrDefault.path.startsWith('M') &&
      qrDefault.path.length > 50,
    `modules=${qrDefault.moduleCount}, viewBox=${qrDefault.viewBoxSize}`,
  );
  check('buildQrSvgData is deterministic', qrDefault.path === qrRepeat.path);
  check('buildQrSvgData changes output for different URLs', qrDefault.path !== qrOther.path);

  // 4. ApkDownloadModal rendering
  const closedHtml = renderToStaticMarkup(
    createElement(ApkDownloadModal, { open: false, onClose: () => {} }),
  );
  check('closed ApkDownloadModal renders empty HTML', closedHtml === '');

  const desktopHtml = renderToStaticMarkup(
    createElement(ApkDownloadModal, {
      open: true,
      forceMobile: false,
      onClose: () => {},
    }),
  );
  check(
    'desktop ApkDownloadModal renders QR SVG and APK download link',
    desktopHtml.includes('data-testid="apk-qr-code"') &&
      desktopHtml.includes('<path') &&
      desktopHtml.includes('data-testid="apk-download-link"') &&
      desktopHtml.includes(`href="${DEFAULT_APK_DOWNLOAD_URL}"`),
  );

  const mobileHtml = renderToStaticMarkup(
    createElement(ApkDownloadModal, {
      open: true,
      forceMobile: true,
      onClose: () => {},
    }),
  );
  check(
    'mobile ApkDownloadModal omits QR code and renders APK download link',
    !mobileHtml.includes('data-testid="apk-qr-code"') &&
      mobileHtml.includes('data-testid="apk-download-link"') &&
      mobileHtml.includes(`href="${DEFAULT_APK_DOWNLOAD_URL}"`),
  );
} finally {
  await server.close();
}

process.exit(failed ? 1 : 0);
