import { useState } from 'react';
import {
  BookOpen,
  Box,
  Camera,
  Compass,
  Expand,
  Footprints,
  Globe,
  HelpCircle,
  Layers,
  Minus,
  Phone,
  Plus,
  QrCode,
  RotateCcw,
  X,
} from 'lucide-react';
import type { CameraMode, LayerVisibility } from '../../types/map';
import type { HardwareSpecs, QualityPreference, QualityTier } from '../../utils/deviceProfile';

interface MapControlsProps {
  cameraMode: CameraMode;
  headingDeg: number;
  layers: LayerVisibility;
  onSetCameraMode: (mode: CameraMode) => void;
  onStartArNavigation: () => void;
  onOpenContacts: () => void;
  contactsOpen?: boolean;
  onOpenApkDownload: () => void;
  apkDownloadOpen?: boolean;
  onOpenVajebaatProcess?: () => void;
  vajebaatProcessOpen?: boolean;
  onResetAerial: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onToggleFullscreen: () => void;
  onToggleInteriors?: () => void;
  interiorsOpen?: boolean;
  qualityPref: QualityPreference;
  activeQualityTier: QualityTier;
  hardwareSpecs: HardwareSpecs;
  onChangeQualityPref: (pref: QualityPreference) => void;
}

const LAYER_LABELS: { key: keyof LayerVisibility; label: string }[] = [
  { key: 'ground', label: 'Ground, Kerbs & Compounds' },
  { key: 'satellite', label: 'Satellite Surround (Zoom Out)' },
  { key: 'buildings', label: 'Buildings' },
  { key: 'roads', label: 'Roads & Sidewalks' },
  { key: 'landmarks', label: 'Landmarks & Labels' },
  { key: 'trees', label: 'Trees & Vegetation' },
  { key: 'streetFurniture', label: 'Street Furniture & Cars' },
  { key: 'routes', label: 'Navigation Routes' },
  { key: 'areaLabels', label: 'Mohalla & Road Signs' },
];

export function MapControls({
  cameraMode,
  headingDeg,
  layers,
  onSetCameraMode,
  onStartArNavigation,
  onOpenContacts,
  contactsOpen,
  onOpenApkDownload,
  apkDownloadOpen,
  onOpenVajebaatProcess,
  vajebaatProcessOpen,
  onResetAerial,
  onZoomIn,
  onZoomOut,
  onToggleLayer,
  onToggleFullscreen,
  onToggleInteriors,
  interiorsOpen,
  qualityPref,
  activeQualityTier,
  hardwareSpecs,
  onChangeQualityPref,
}: MapControlsProps) {
  const [showLayers, setShowLayers] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  return (
    <>
      {/* Top-Right Mode Switcher + Layers + Help */}
      <div className="fixed top-[106px] right-2.5 md:top-4 md:right-4 z-30 flex flex-wrap justify-end items-center gap-1.5 md:gap-2 max-w-[calc(100vw-1.25rem)]">
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/70 rounded-xl p-1 shadow-xl flex flex-wrap items-center gap-1">
          <button
            onClick={() => onSetCameraMode('aerial')}
            className={`px-2.5 md:px-3 py-1.5 rounded-lg text-[11px] md:text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              cameraMode === 'aerial'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Aerial 3D</span>
          </button>
          <button
            onClick={() => onSetCameraMode('first-person')}
            className={`px-2.5 md:px-3 py-1.5 rounded-lg text-[11px] md:text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              cameraMode === 'first-person'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>Street Walk</span>
          </button>
          <button
            onClick={onStartArNavigation}
            title="AR Navigation using live camera and GPS"
            aria-label="AR Navigation"
            className="px-2.5 md:px-3 py-1.5 rounded-lg text-[11px] md:text-xs font-semibold flex items-center gap-1.5 text-slate-200 hover:text-white hover:bg-indigo-600 transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>AR Nav</span>
          </button>
          <button
            onClick={onOpenContacts}
            title="Contacts directory"
            aria-label="Contacts"
            data-testid="contacts-tab"
            className={`px-2.5 md:px-3 py-1.5 rounded-lg text-[11px] md:text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              contactsOpen
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-200 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Contacts</span>
          </button>
          {onOpenVajebaatProcess && (
            <button
              onClick={onOpenVajebaatProcess}
              title="Vajebaat 1448 Process guide"
              aria-label="Vajebaat 1448 Process"
              data-testid="vajebaat-process-tab"
              className={`px-2.5 md:px-3 py-1.5 rounded-lg text-[11px] md:text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                vajebaatProcessOpen
                  ? 'bg-[#163329] text-[#FAF6EE] border border-[#C5A467]/60 shadow'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#C5A467]" />
              <span>Vajebaat 1448 Process</span>
            </button>
          )}
        </div>

        {onToggleInteriors && (
          <button
            onClick={onToggleInteriors}
            title="Interiors (upload and view)"
            aria-label="Interiors"
            data-testid="interiors-button"
            className={`p-2 md:p-2.5 rounded-xl border backdrop-blur-md shadow-xl transition-colors ${
              interiorsOpen
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-slate-900/90 border-slate-700/70 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Box className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={() => setShowLayers((v) => !v)}
          title="Map Layers"
          aria-label="Map Layers"
          className={`p-2 md:p-2.5 rounded-xl border backdrop-blur-md shadow-xl transition-colors ${
            showLayers
              ? 'bg-sky-600 border-sky-400 text-white'
              : 'bg-slate-900/90 border-slate-700/70 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowLayers(false);
            onOpenApkDownload();
          }}
          title="Download Android App (APK)"
          aria-label="Download Android App"
          data-testid="apk-download-button"
          className={`p-2 md:p-2.5 rounded-xl border backdrop-blur-md shadow-xl transition-colors ${
            apkDownloadOpen
              ? 'bg-sky-600 border-sky-400 text-white'
              : 'bg-slate-900/90 border-slate-700/70 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <QrCode className="w-4 h-4" />
        </button>

        <button
          onClick={() => setShowHelp((v) => !v)}
          title="Controls & Help"
          aria-label="Controls & Help"
          className={`p-2 md:p-2.5 rounded-xl border backdrop-blur-md shadow-xl transition-colors ${
            showHelp
              ? 'bg-sky-600 border-sky-400 text-white'
              : 'bg-slate-900/90 border-slate-700/70 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Layers Popover */}
      {showLayers && (
        <div className="fixed top-[154px] right-2.5 left-2.5 sm:left-auto sm:top-16 sm:right-4 z-30 sm:w-60 max-h-[55vh] overflow-y-auto bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Map Layers
            </span>
            <button
              onClick={() => setShowLayers(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5">
            {LAYER_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer text-xs text-slate-200"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={layers[item.key]}
                  onChange={() => onToggleLayer(item.key)}
                  className="accent-sky-500 w-3.5 h-3.5 rounded"
                />
              </label>
            ))}
          </div>
          {layers.satellite && (
            <p className="mt-1.5 px-2 text-[9px] text-slate-500">
              Satellite imagery © Esri, Maxar, Earthstar Geographics
            </p>
          )}

          <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-bold">
              <span>Performance</span>
              <span className="text-sky-400">{activeQualityTier}</span>
            </div>
            <p className="text-[10px] text-slate-400">
              {hardwareSpecs.cpuCores} cores
              {hardwareSpecs.ramGb ? ` · ${hardwareSpecs.ramGb} GB RAM` : ''}
              {hardwareSpecs.source === 'node-os+browser' ? ' (Node os)' : ''}
            </p>
            <div className="grid grid-cols-4 gap-1">
              {(['auto', 'low', 'medium', 'high'] as QualityPreference[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeQualityPref(opt)}
                  className={`py-1 rounded-md text-[10px] font-semibold capitalize transition-colors ${
                    qualityPref === opt
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt === 'medium' ? 'Med' : opt}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Right Google Maps-style Zoom, Compass, Reset, Fullscreen */}
      <div className="fixed bottom-2.5 right-2.5 md:bottom-4 md:right-4 z-30 flex flex-col items-center gap-2">
        {/* Live Compass */}
        <button
          onClick={onResetAerial}
          title="Compass (Click to Reset North & Overview)"
          className="w-10 h-10 rounded-full bg-slate-900/90 backdrop-blur-md border border-slate-700/70 shadow-xl flex items-center justify-center hover:bg-slate-800 transition-colors"
        >
          <Compass
            className="w-5 h-5 text-rose-400 transition-transform duration-150"
            style={{ transform: `rotate(${-headingDeg}deg)` }}
          />
        </button>

        {/* Zoom + / - */}
        {cameraMode === 'aerial' && (
          <div className="flex flex-col bg-slate-900/90 backdrop-blur-md border border-slate-700/70 rounded-xl shadow-xl overflow-hidden">
            <button
              onClick={onZoomIn}
              title="Zoom In"
              className="p-2.5 text-slate-200 hover:bg-slate-800 border-b border-slate-800"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={onZoomOut}
              title="Zoom Out"
              className="p-2.5 text-slate-200 hover:bg-slate-800"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Reset & Fullscreen */}
        <button
          onClick={onResetAerial}
          title="Reset Map Orientation"
          className="p-2.5 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-700/70 text-slate-200 hover:bg-slate-800 shadow-xl"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={onToggleFullscreen}
          title="Toggle Fullscreen"
          className="p-2.5 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-700/70 text-slate-200 hover:bg-slate-800 shadow-xl"
        >
          <Expand className="w-4 h-4" />
        </button>
      </div>

      {/* Help & Controls Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-bold text-white">Navigation & Controls</h2>
              <button
                onClick={() => setShowHelp(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3 text-xs text-slate-300">
              <div>
                <h3 className="font-semibold text-sky-400 mb-1">Aerial 3D Mode</h3>
                <ul className="space-y-1 text-slate-300">
                  <li>â€¢ Left-click + drag: Orbit & tilt around buildings</li>
                  <li>â€¢ Right-click + drag: Pan across the colony</li>
                  <li>â€¢ Scroll wheel: Smooth zoom in / out</li>
                  <li>â€¢ Click any building/landmark: Inspect & focus</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-emerald-400 mb-1">Street Walk Mode (First-Person)</h3>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">W A S D</kbd> â€” Walk
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">Mouse</kbd> â€” Look around
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">Shift</kbd> â€” Sprint
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">Space</kbd> â€” Jump
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">E</kbd> â€” Inspect nearby
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">M</kbd> â€” Toggle minimap
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">V</kbd> â€” Switch camera
                  </div>
                  <div className="bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                    <kbd className="font-bold text-white">ESC</kbd> â€” Release mouse
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
