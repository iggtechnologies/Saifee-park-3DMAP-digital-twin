import { Component, Suspense, lazy, useRef, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sky, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import type {
  CameraMode,
  Landmark,
  LayerVisibility,
  RouteResult,
} from '../../types/map';
import type { OsmWorldData } from '../../utils/osmLoader';
import type { QualityMode, QualityProfile, QualitySettings } from '../../utils/qualityManager';
import { QUALITY_PRESETS } from '../../utils/qualityManager';
import { AerialCamera, type AerialCameraCommand } from '../cameras/AerialCamera';
import { FirstPersonController } from '../cameras/FirstPersonController';
import { OsmNeighborhood3D } from './OsmNeighborhood3D';
import { HeroLandmarks } from './HeroLandmarks';
import { EnvironmentProps } from './EnvironmentProps';

// Lazy-load legacy GLB fallback so it is only fetched if OSM GeoJSON fails.
const SaifeeParkGLB = lazy(() =>
  import('./SaifeeParkGLB').then((m) => ({ default: m.SaifeeParkGLB })),
);

interface SceneErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, SceneErrorBoundaryState> {
  state: SceneErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-200 p-6">
          <div className="max-w-md bg-slate-900 border border-rose-500/40 rounded-2xl p-5 text-center space-y-2">
            <h2 className="text-sm font-bold text-rose-400">3D Scene Error</h2>
            <p className="text-xs text-slate-300">{this.state.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function LoaderOverlay() {
  const { progress, active } = useProgress();
  if (!active) return null;
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
      <div className="px-5 py-3 rounded-2xl bg-slate-900/95 border border-slate-700 text-white shadow-2xl text-center min-w-[220px]">
        <div className="text-xs font-bold tracking-wider text-sky-400">LOADING SAIFEE PARK 3D</div>
        <div className="mt-2 w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-500 transition-all duration-200"
            style={{ width: `${Math.round(progress)}%` }}
          />
        </div>
        <div className="mt-1.5 text-[11px] text-slate-400">
          Loading 3D assets ({Math.round(progress)}%)
        </div>
      </div>
    </div>
  );
}

function FpsQualityMonitor({
  mode,
  activeProfile,
  onProfileChange,
}: {
  mode: QualityMode;
  activeProfile: QualityProfile;
  onProfileChange: (next: QualityProfile) => void;
}) {
  const stateRef = useRef({
    frames: 0,
    elapsed: 0,
    lowStreak: 0,
    highStreak: 0,
    cooldownUntil: 0,
    ceiling: 'high' as QualityProfile,
  });

  useFrame((state, delta) => {
    const s = stateRef.current;
    s.frames += 1;
    s.elapsed += delta;
    if (s.elapsed < 1.0) return;

    const fps = s.frames / s.elapsed;
    const avgFrameMs = (s.elapsed / s.frames) * 1000;
    s.frames = 0;
    s.elapsed = 0;

    const w = window as unknown as { __SAIFEE_PERF__?: Record<string, unknown> };
    if (!w.__SAIFEE_PERF__) w.__SAIFEE_PERF__ = {};
    w.__SAIFEE_PERF__.fps = Math.round(fps);
    w.__SAIFEE_PERF__.frameMs = Number(avgFrameMs.toFixed(1));
    w.__SAIFEE_PERF__.qualityProfile = activeProfile;

    if (mode !== 'auto') {
      s.lowStreak = 0;
      s.highStreak = 0;
      return;
    }

    const now = state.clock.elapsedTime;
    if (now < s.cooldownUntil) return;

    if (fps < 26) {
      s.lowStreak += 1;
      s.highStreak = 0;
      if (s.lowStreak >= 4) {
        s.lowStreak = 0;
        if (activeProfile === 'high') {
          s.ceiling = 'balanced';
          s.cooldownUntil = now + 12;
          onProfileChange('balanced');
        } else if (activeProfile === 'balanced') {
          s.ceiling = 'low';
          s.cooldownUntil = now + 12;
          onProfileChange('low');
        }
      }
    } else if (fps >= 52) {
      s.highStreak += 1;
      s.lowStreak = 0;
      if (s.highStreak >= 8) {
        s.highStreak = 0;
        if (activeProfile === 'low' && s.ceiling !== 'low') {
          s.cooldownUntil = now + 15;
          onProfileChange('balanced');
        } else if (activeProfile === 'balanced' && s.ceiling === 'high') {
          s.cooldownUntil = now + 15;
          onProfileChange('high');
        }
      }
    } else {
      s.lowStreak = Math.max(0, s.lowStreak - 1);
      s.highStreak = 0;
    }
  });

  return null;
}

interface SaifeeParkSceneProps {
  osmWorld: OsmWorldData | null;
  /** True only when the OSM GeoJSON failed to load; then the legacy GLB scene is the fallback. */
  osmFailed: boolean;
  saifeeMasjidId: string;
  cameraMode: CameraMode;
  layers: LayerVisibility;
  selectedId: string | null;
  activeRoute: RouteResult | null;
  aerialCommand: AerialCameraCommand | null;
  zoomDeltaSignal: { id: number; factor: number } | null;
  spawnPosition: [number, number, number];
  spawnHeadingDeg: number;
  spawnSignal: number;
  isPointerLocked: boolean;
  qualityMode?: QualityMode;
  qualitySettings?: QualitySettings;
  paused?: boolean;
  onQualityProfileChange?: (profile: QualityProfile) => void;
  onZoomOutToGeo?: (state: { targetX: number; targetZ: number; bearingDeg: number; pitchDeg: number }) => void;
  onPointerLockChange: (locked: boolean) => void;
  onHeadingChange: (headingDeg: number) => void;
  onPlayerMove: (x: number, z: number, headingDeg: number) => void;
  onSelectPlace: (id: string) => void;
  onFocusPlace: (id: string) => void;
  onNearbyLandmarkChange: (landmark: Landmark | null) => void;
  onInteractLandmark: (landmark: Landmark) => void;
  onClearSelection: () => void;
}

export function SaifeeParkScene({
  osmWorld,
  osmFailed,
  saifeeMasjidId,
  cameraMode,
  layers,
  selectedId,
  activeRoute,
  aerialCommand,
  zoomDeltaSignal,
  spawnPosition,
  spawnHeadingDeg,
  spawnSignal,
  isPointerLocked,
  qualityMode = 'auto',
  qualitySettings = QUALITY_PRESETS.balanced,
  paused = false,
  onQualityProfileChange,
  onZoomOutToGeo,
  onPointerLockChange,
  onHeadingChange,
  onPlayerMove,
  onSelectPlace,
  onFocusPlace,
  onNearbyLandmarkChange,
  onInteractLandmark,
  onClearSelection,
}: SaifeeParkSceneProps) {
  return (
    <SceneErrorBoundary>
      <LoaderOverlay />
      <Canvas
        dpr={qualitySettings.dpr}
        shadows={qualitySettings.shadows}
        frameloop={paused ? 'demand' : 'always'}
        gl={{
          antialias: qualitySettings.profile !== 'low',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        camera={{ position: [0, 145, 165], fov: 46, near: 0.25, far: 1200 }}
        onPointerMissed={() => {
          if (cameraMode === 'aerial') onClearSelection();
        }}
        className="w-full h-full block"
      >
        <color attach="background" args={['#d8e8f8']} />
        <fog attach="fog" args={['#e2ecf5', 320, 860]} />

        <Sky sunPosition={[180, 95, 130]} turbidity={4.5} rayleigh={0.9} mieCoefficient={0.005} />

        {/* Bright sunlit Mumbai architectural daylight with warm side key + sky bounce */}
        <ambientLight intensity={0.48} />
        <hemisphereLight args={['#ffffff', '#a3acb5', 0.85]} />
        <directionalLight
          position={[180, 115, 130]}
          intensity={2.35}
          color="#fff6e8"
        />
        <directionalLight position={[-150, 85, -110]} intensity={0.65} color="#dbeafe" />

        <Suspense fallback={null}>
          {!osmWorld && !osmFailed ? null : osmWorld ? (
            <OsmNeighborhood3D
              world={osmWorld}
              layers={layers}
              selectedId={selectedId}
              cameraMode={cameraMode}
              activeRoute={activeRoute}
              lodRadii={qualitySettings.lodRadii}
              treeDensity={qualitySettings.treeDensity}
              furnitureDensity={qualitySettings.furnitureDensity}
              onSelectPlace={onSelectPlace}
              onFocusPlace={onFocusPlace}
            />
          ) : (
            <SaifeeParkGLB
              layers={layers}
              selectedId={selectedId}
              cameraMode={cameraMode}
              activeRoute={activeRoute}
              onSelectPlace={onSelectPlace}
              onFocusPlace={onFocusPlace}
            />
          )}

          {(osmWorld || osmFailed) && (
          <HeroLandmarks
            visible={layers.landmarks}
            showLabels={layers.landmarks}
            selectedId={selectedId}
            cameraMode={cameraMode}
            saifeeMasjidId={saifeeMasjidId}
            osmMode={Boolean(osmWorld)}
            gatePosition={
              osmWorld?.landmarks.find((landmark) => landmark.category === 'gate')?.position
            }
            onSelectLandmark={onFocusPlace}
          />
          )}

          {osmFailed && (
          <EnvironmentProps
            showTrees={layers.trees && !osmWorld}
            showStreetFurniture={layers.streetFurniture}
          />
          )}
        </Suspense>

        <AerialCamera
          enabled={cameraMode === 'aerial' && !paused}
          command={aerialCommand}
          zoomDeltaSignal={zoomDeltaSignal}
          onHeadingChange={onHeadingChange}
          onZoomOutToGeo={onZoomOutToGeo}
        />

        <FirstPersonController
          enabled={cameraMode === 'first-person'}
          landmarks={osmWorld?.landmarks}
          spawnPosition={spawnPosition}
          spawnHeadingDeg={spawnHeadingDeg}
          spawnSignal={spawnSignal}
          isPointerLocked={isPointerLocked}
          onPointerLockChange={onPointerLockChange}
          onPlayerMove={onPlayerMove}
          onNearbyLandmarkChange={onNearbyLandmarkChange}
          onInteractLandmark={onInteractLandmark}
        />
        {onQualityProfileChange && (
          <FpsQualityMonitor
            mode={qualityMode}
            activeProfile={qualitySettings.profile}
            onProfileChange={onQualityProfileChange}
          />
        )}
      </Canvas>
    </SceneErrorBoundary>
  );
}
