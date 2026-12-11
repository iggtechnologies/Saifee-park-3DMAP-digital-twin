import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Footprints, Globe, MousePointerClick, Sparkles } from 'lucide-react';
import { CameraNavigation } from './components/ui/CameraNavigation';
import {
  CameraNavigationSetup,
  type PhoneStartPosition,
} from './components/ui/CameraNavigationSetup';
import { MobileStreetWalkControls } from './components/ui/MobileStreetWalkControls';
import { BUILDINGS } from './data/buildings';
import { LANDMARKS } from './data/landmarks';
import type {
  CameraMode,
  Landmark,
  LayerVisibility,
  RouteResult,
} from './types/map';
import { loadOsmWorld, type OsmWorldData } from './utils/osmLoader';
import { setOsmColliders } from './utils/collision';
import { classifyWorldBuildings } from './utils/buildingPlan';
import {
  classifyHardware,
  detectBrowserSpecs,
  fetchHostSpecs,
  QUALITY_PRESETS,
  type HardwareSpecs,
  type QualityPreference,
} from './utils/deviceProfile';
import { describeApproximation } from './utils/buildingArchetype';
import {
  findNearestNodeId,
  findShortestRoute,
  getNodeById,
  setActiveRoadGraph,
} from './utils/routing';
import type { AerialCameraCommand } from './components/cameras/AerialCamera';
import { SaifeeParkScene } from './components/world/SaifeeParkScene';
import { SearchAndDirections } from './components/ui/SearchAndDirections';
import {
  LandmarkInfoCard,
  type MasjidViewPreset,
  type SelectedPlaceInfo,
} from './components/ui/LandmarkInfoCard';
import { MapControls } from './components/ui/MapControls';
import { ContactsModal } from './components/ui/ContactsModal';
import { Minimap } from './components/ui/Minimap';
import { MasjidInteriorExperience } from './interior/MasjidInteriorExperience';
import { VisitorJourneyStory } from './components/journey/VisitorJourneyStory';
import { crossedIntoSaifeeMasjid, findSaifeeMasjidBuilding } from './utils/masjidEntry';
import {
  evaluateMasjidProximity,
  INITIAL_PROXIMITY_STATE,
  type ProximityTrackerState,
} from './utils/masjidProximity';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Optional deep-link / test hook: `?cam=px,py,pz,tx,ty,tz` sets the initial aerial camera,
 * `?ground=0` hides the procedural ground layer. Defaults are unchanged when absent.
 */
function readCamParam(): AerialCameraCommand | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('cam');
  if (!raw) return null;
  const v = raw.split(',').map(Number);
  if (v.length !== 6 || v.some((n) => !Number.isFinite(n))) return null;
  return { id: 1, position: [v[0], v[1], v[2]], target: [v[3], v[4], v[5]] };
}

const INITIAL_AERIAL_COMMAND: AerialCameraCommand = readCamParam() ?? {
  id: 1,
  position: [35, 115, 135],
  target: [0, 0, 0],
};

const INITIAL_GROUND_VISIBLE =
  typeof window === 'undefined' || new URLSearchParams(window.location.search).get('ground') !== '0';

const DEFAULT_STREET_SPAWN: [number, number, number] = [5, 0, 53];

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [osmWorld, setOsmWorld] = useState<OsmWorldData | null>(null);
  const [osmFailed, setOsmFailed] = useState(false);

  const [cameraMode, setCameraMode] = useState<CameraMode>('aerial');
  const [layers, setLayers] = useState<LayerVisibility>({
    ground: INITIAL_GROUND_VISIBLE,
    satellite: true,
    buildings: true,
    roads: true,
    landmarks: true,
    trees: true,
    streetFurniture: true,
    routes: true,
    areaLabels: true,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routeOriginId, setRouteOriginId] = useState<string>('current-position');
  const [routeDestId, setRouteDestId] = useState<string>('');
  const [showDirections, setShowDirections] = useState(false);
  const [cameraNavigationDestination, setCameraNavigationDestination] = useState<Landmark | null>(null);
  const [cameraNavigationStart, setCameraNavigationStart] = useState<PhoneStartPosition | null>(null);
  const [cameraNavigationStream, setCameraNavigationStream] = useState<MediaStream | null>(null);
  const [cameraNavigationRoute, setCameraNavigationRoute] = useState<RouteResult | null>(null);
  const [dynamicLandmarks, setDynamicLandmarks] = useState<Landmark[]>([]);
  const [cameraSetupOpen, setCameraSetupOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const [aerialCommand, setAerialCommand] = useState<AerialCameraCommand | null>(
    INITIAL_AERIAL_COMMAND,
  );
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState<{
    id: number;
    factor: number;
  } | null>(null);

  const [spawnPosition, setSpawnPosition] = useState<[number, number, number]>(
    DEFAULT_STREET_SPAWN,
  );
  const [spawnSignal, setSpawnSignal] = useState<number>(1);
  const [spawnHeadingDeg, setSpawnHeadingDeg] = useState(0);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [touchWalkMove, setTouchWalkMove] = useState({ x: 0, y: 0 });
  const touchWalkLookRef = useRef({ x: 0, y: 0 });

  const [playerPos, setPlayerPos] = useState<[number, number]>([
    DEFAULT_STREET_SPAWN[0],
    DEFAULT_STREET_SPAWN[2],
  ]);
  const playerPosRef = useRef<[number, number]>([
    DEFAULT_STREET_SPAWN[0],
    DEFAULT_STREET_SPAWN[2],
  ]);
  const [headingDeg, setHeadingDeg] = useState<number>(0);
  const [nearbyLandmark, setNearbyLandmark] = useState<Landmark | null>(null);

  const [contactsOpen, setContactsOpen] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [journeyNearby, setJourneyNearby] = useState(false);
  const [journeyStageIndex, setJourneyStageIndex] = useState(0);
  const proximityStateRef = useRef<ProximityTrackerState>(INITIAL_PROXIMITY_STATE);
  const [insideMasjid, setInsideMasjid] = useState(false);
  const insideMasjidRef = useRef(false);
  const outsideMasjidPositionRef = useRef<[number, number, number]>(DEFAULT_STREET_SPAWN);
  const outsideMasjidHeadingRef = useRef<number>(0);

  const [minimapVisible, setMinimapVisible] = useState(true);
  const [minimapExpanded, setMinimapExpanded] = useState(false);

  const [hardwareSpecs, setHardwareSpecs] = useState<HardwareSpecs>(() => detectBrowserSpecs());
  const [qualityPref, setQualityPref] = useState<QualityPreference>('auto');
  const activeQualityTier =
    qualityPref === 'auto' ? classifyHardware(hardwareSpecs) : qualityPref;
  const quality = QUALITY_PRESETS[activeQualityTier];
  const isTouchDevice = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;

  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    setTouchWalkMove({ x: 0, y: 0 });
    touchWalkLookRef.current = { x: 0, y: 0 };
  }, [cameraMode]);

  useEffect(() => {
    let active = true;
    fetchHostSpecs(detectBrowserSpecs()).then((merged) => {
      if (active && merged) setHardwareSpecs(merged);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('testMasjidEntry')) return;
    const enter = () => {
      insideMasjidRef.current = true;
      setInsideMasjid(true);
    };
    window.addEventListener('saifee:test-enter-masjid', enter);
    return () => window.removeEventListener('saifee:test-enter-masjid', enter);
  }, []);

  // Load real-world OpenStreetMap GeoJSON on startup
  useEffect(() => {
    let active = true;
    loadOsmWorld()
      .then((data) => {
        if (!active) return;
        setActiveRoadGraph(data.roadNodes, data.roadEdges);
        setOsmColliders(data.buildings, data.bounds);
        setOsmWorld(data);
        const masjid = data.landmarks.find((l) => /saifee masjid/i.test(l.name));
        if (masjid) {
          setRouteOriginId(masjid.id);
        }
        const gate = data.landmarks.find((landmark) => landmark.category === 'gate');
        if (gate?.walkPosition) {
          setSpawnPosition(gate.walkPosition);
          setSpawnHeadingDeg(gate.walkHeadingDeg ?? 0);
          setPlayerPos([gate.walkPosition[0], gate.walkPosition[2]]);
          setSpawnSignal((signal) => signal + 1);
        }
      })
      .catch((err) => {
        console.error('OSM GeoJSON load error:', err);
        if (active) setOsmFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeLandmarks = useMemo(
    () => (dynamicLandmarks.length > 0 ? [...(osmWorld?.landmarks ?? LANDMARKS), ...dynamicLandmarks] : osmWorld?.landmarks ?? LANDMARKS),
    [osmWorld, dynamicLandmarks],
  );
  const currentRoadNodeId = useMemo(
    () => findNearestNodeId(playerPos[0], playerPos[1]),
    [playerPos],
  );
  const saifeeMasjidId = useMemo(() => {
    const found = activeLandmarks.find((l) => /saifee masjid/i.test(l.name));
    return found?.id ?? 'LANDMARK_Saifee_Masjid_PROXY';
  }, [activeLandmarks]);
  const saifeeMasjidBuilding = useMemo(
    () => findSaifeeMasjidBuilding(osmWorld?.buildings ?? []),
    [osmWorld],
  );

  // Resolve selected place info from OSM landmarks/buildings or fallback
  const selectedPlace = useMemo<SelectedPlaceInfo | null>(() => {
    if (!selectedId) return null;
    const lm = activeLandmarks.find((l) => l.id === selectedId);
    if (lm) {
      // Named OSM buildings: show the drawn storeys / archetype instead of the loader's generic text
      const bld = osmWorld?.buildings.find((b) => b.id === lm.id && !b.isSaifeeMasjid);
      if (bld && osmWorld) {
        const arch = classifyWorldBuildings(osmWorld).info.get(bld.id)?.arch ?? 'apartmentA';
        return {
          id: lm.id,
          name: lm.name,
          category: lm.category,
          zone: lm.zone,
          description: describeApproximation(arch, bld.levels, bld.osmLevels),
          accuracy: 'approximate',
          sourceNote: 'Name and footprint position: OpenStreetMap. Everything else is an approximation.',
        };
      }
      return {
        id: lm.id,
        name: lm.name,
        category: lm.category,
        zone: lm.zone,
        description: lm.description,
        accuracy: lm.accuracy,
        sourceNote: lm.sourceNote,
      };
    }
    const ob = osmWorld?.buildings.find((b) => b.id === selectedId);
    if (ob) {
      return {
        id: ob.id,
        name: ob.name,
        category: 'building',
        zone: 'marol',
        description: describeApproximation(
          (osmWorld && classifyWorldBuildings(osmWorld).info.get(ob.id)?.arch) || 'apartmentA',
          ob.levels,
          ob.osmLevels,
        ),
        accuracy: 'approximate',
        sourceNote: 'Footprint position: OpenStreetMap (references/export.geojson). Everything else is an approximation.',
      };
    }
    const b = BUILDINGS.find((bld) => bld.id === selectedId);
    if (b) {
      return {
        id: b.id,
        name: b.name,
        category: b.category,
        zone: b.zone,
        description: b.description,
        accuracy: b.accuracy,
        sourceNote: 'Approximate 3D footprint derived from ColonyMAP.pdf.',
      };
    }
    return null;
  }, [selectedId, activeLandmarks, osmWorld]);

  const effectiveOriginNodeId = useMemo(() => {
    if (routeOriginId === 'current-position') return currentRoadNodeId;
    const startLm = activeLandmarks.find((l) => l.id === routeOriginId);
    return startLm?.nearestNodeId || currentRoadNodeId;
  }, [routeOriginId, currentRoadNodeId, activeLandmarks]);

  // Compute active route using A* over the real OSM road graph
  const activeRoute = useMemo(() => {
    if (!routeDestId) return null;
    const endLm = activeLandmarks.find((l) => l.id === routeDestId);
    if (!endLm || endLm.routing === 'area-label' || endLm.routing === 'no-road-link') return null;
    return findShortestRoute(effectiveOriginNodeId, endLm.nearestNodeId);
  }, [routeDestId, effectiveOriginNodeId, activeLandmarks]);

  useEffect(() => {
    if (cameraMode !== 'first-person' || !activeRoute) return;
    setShowDirections(false);
    setLayers((current) => current.routes ? current : { ...current, routes: true });
  }, [cameraMode, activeRoute]);

  const focusPlace = useCallback(
    (id: string) => {
      setSelectedId(id);
      const lm = activeLandmarks.find((l) => l.id === id);
      if (lm) {
        setAerialCommand({
          id: Date.now(),
          position: [
            lm.focusTarget[0] + lm.cameraOffset[0],
            lm.focusTarget[1] + lm.cameraOffset[1],
            lm.focusTarget[2] + lm.cameraOffset[2],
          ],
          target: lm.focusTarget,
        });
        return;
      }
      const ob = osmWorld?.buildings.find((b) => b.id === id);
      if (ob) {
        setAerialCommand({
          id: Date.now(),
          position: [ob.center[0] + 28, ob.height + 24, ob.center[1] + 32],
          target: [ob.center[0], ob.height * 0.4, ob.center[1]],
        });
        return;
      }
      const b = BUILDINGS.find((bld) => bld.id === id);
      if (b) {
        setAerialCommand({
          id: Date.now(),
          position: [b.position[0] + 28, b.size[1] + 22, b.position[2] + 32],
          target: [b.position[0], b.size[1] * 0.4, b.position[2]],
        });
      }
    },
    [activeLandmarks, osmWorld],
  );

  const handleSelectPlace = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const handleWalkHere = useCallback(
    (id: string) => {
      const lm = activeLandmarks.find((l) => l.id === id);
      if (lm?.walkPosition) {
        setSpawnPosition(lm.walkPosition);
        setSpawnHeadingDeg(lm.walkHeadingDeg ?? 0);
        setSpawnSignal((s) => s + 1);
        setCameraMode('first-person');
        if (isTouchDevice) setMinimapVisible(false);
        return;
      }
      if (lm && lm.nearestNodeId) {
        const node = getNodeById(lm.nearestNodeId);
        if (node) {
          setSpawnPosition([node.position[0], 0, node.position[1]]);
          setSpawnHeadingDeg(0);
          setSpawnSignal((s) => s + 1);
          setCameraMode('first-person');
          if (isTouchDevice) setMinimapVisible(false);
          return;
        }
      }
      const ob = osmWorld?.buildings.find((b) => b.id === id);
      if (ob) {
        const nearId = findNearestNodeId(ob.center[0], ob.center[1]);
        const node = getNodeById(nearId);
        if (node) {
          setSpawnPosition([node.position[0], 0, node.position[1]]);
          setSpawnHeadingDeg(0);
          setSpawnSignal((s) => s + 1);
          setCameraMode('first-person');
          if (isTouchDevice) setMinimapVisible(false);
        }
      }
    },
    [activeLandmarks, osmWorld, isTouchDevice],
  );

  const handleNavigateHere = useCallback(
    (id: string) => {
      const lm = activeLandmarks.find((l) => l.id === id);
      if (lm) {
        setRouteDestId(lm.id);
        setShowDirections(true);
        return;
      }
      const ob = osmWorld?.buildings.find((b) => b.id === id);
      const routablePool = activeLandmarks.filter((cand) => !cand.routing || cand.routing === 'routable');
      const candidates = routablePool.length > 0 ? routablePool : activeLandmarks;
      if (ob && candidates.length > 0) {
        let bestLm = candidates[0];
        let bestDist = Infinity;
        for (const cand of candidates) {
          const d = Math.hypot(cand.position[0] - ob.center[0], cand.position[2] - ob.center[1]);
          if (d < bestDist) {
            bestDist = d;
            bestLm = cand;
          }
        }
        setRouteDestId(bestLm.id);
        setShowDirections(true);
      }
    },
    [activeLandmarks, osmWorld],
  );

  const handleSetCameraMode = useCallback((mode: CameraMode) => {
    if (mode === 'aerial' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (isTouchDevice) setMinimapVisible(mode !== 'first-person');
    setCameraMode(mode);
  }, [isTouchDevice]);

  const handleResetAerial = useCallback(() => {
    setCameraMode('aerial');
    setAerialCommand({
      id: Date.now(),
      position: [35, 115, 135],
      target: [0, 0, 0],
    });
  }, []);

  const handleMasjidPreset = useCallback((preset: MasjidViewPreset) => {
    setCameraMode('aerial');
    const presets: Record<
      MasjidViewPreset,
      { position: [number, number, number]; target: [number, number, number] }
    > = {
      front: { position: [18, 9, 36], target: [0, 6, 2] },
      elevated: { position: [26, 29, 30], target: [0, 10, 0] },
      rooftop: { position: [-24, 28, 16], target: [2, 13, -6] },
      surroundings: { position: [45, 55, 65], target: [0, 6, 0] },
    };
    const p = presets[preset];
    setAerialCommand({ id: Date.now(), position: p.position, target: p.target });
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => { });
    } else {
      document.exitFullscreen().catch(() => { });
    }
  }, []);

  const evaluateProximity = useCallback(
    (x: number, z: number) => {
      if (insideMasjidRef.current) return;
      const result = evaluateMasjidProximity(proximityStateRef.current, x, z, saifeeMasjidBuilding);
      const prevNearby = proximityStateRef.current.isNearby;
      proximityStateRef.current = result.state;
      if (result.state.isNearby !== prevNearby) {
        setJourneyNearby(result.state.isNearby);
      }
      if (result.shouldAutoOpen) {
        if (document.pointerLockElement) document.exitPointerLock();
        setJourneyOpen(true);
      }
    },
    [saifeeMasjidBuilding],
  );

  const handleDismissJourney = useCallback(() => {
    proximityStateRef.current = {
      ...proximityStateRef.current,
      dismissedForVisit: true,
    };
    setJourneyOpen(false);
  }, []);

  const handlePlayerMove = useCallback((x: number, z: number, heading: number) => {
    const previousPosition = playerPosRef.current;
    playerPosRef.current = [x, z];
    setPlayerPos([x, z]);
    setHeadingDeg(heading);
    if (insideMasjidRef.current) return;
    if (crossedIntoSaifeeMasjid(previousPosition, [x, z], saifeeMasjidBuilding)) {
      outsideMasjidPositionRef.current = [previousPosition[0], 0, previousPosition[1]];
      outsideMasjidHeadingRef.current = heading;
      insideMasjidRef.current = true;
      setInsideMasjid(true);
      setJourneyOpen(false);
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      outsideMasjidPositionRef.current = [x, 0, z];
      outsideMasjidHeadingRef.current = heading;
      evaluateProximity(x, z);
    }
  }, [saifeeMasjidBuilding, evaluateProximity]);

  const handleExitMasjid = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    const [x, y, z] = outsideMasjidPositionRef.current;
    setSpawnPosition([x, y, z]);
    setSpawnHeadingDeg(outsideMasjidHeadingRef.current);
    setSpawnSignal((signal) => signal + 1);
    insideMasjidRef.current = false;
    setInsideMasjid(false);
    setCameraMode('first-person');
  }, []);

  const handleInteractLandmark = useCallback((lm: Landmark) => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    setSelectedId(lm.id);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'KeyM') {
        setMinimapVisible((v) => !v);
      } else if (e.code === 'KeyV') {
        setCameraMode((prev) => {
          const next = prev === 'aerial' ? 'first-person' : 'aerial';
          if (next === 'aerial' && document.pointerLockElement) {
            document.exitPointerLock();
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const requestCanvasPointerLock = () => {
    const canvas = containerRef.current?.querySelector('canvas');
    if (canvas) {
      // Chrome rejects the request without a fresh user gesture (e.g. right after Esc). That is harmless: the
      // on-screen 'click to look around' prompt stays up and the user can simply click again.
      try {
        (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined);
      } catch {
        /* ignored, see above */
      }
    }
  };

  const overlayOpen =
    contactsOpen ||
    cameraSetupOpen ||
    Boolean(cameraNavigationDestination) ||
    journeyOpen;

  return (
    <div ref={containerRef} className="relative w-screen h-dvh overflow-hidden bg-slate-950">
      {!insideMasjid && (
        <SaifeeParkScene
          osmWorld={osmWorld}
          osmFailed={osmFailed}
          saifeeMasjidId={saifeeMasjidId}
          cameraMode={cameraMode}
          layers={layers}
          hideLabels={overlayOpen}
          pauseStreetWalk={journeyOpen}
          selectedId={selectedId}
          activeRoute={activeRoute}
          quality={quality}
          aerialCommand={aerialCommand}
          zoomDeltaSignal={zoomDeltaSignal}
          spawnPosition={spawnPosition}
          spawnHeadingDeg={spawnHeadingDeg}
          spawnSignal={spawnSignal}
          isPointerLocked={isPointerLocked}
          touchMove={touchWalkMove}
          touchLookRef={touchWalkLookRef}
          onPointerLockChange={setIsPointerLocked}
          onHeadingChange={setHeadingDeg}
          onPlayerMove={handlePlayerMove}
          onSelectPlace={handleSelectPlace}
          onFocusPlace={focusPlace}
          onNearbyLandmarkChange={setNearbyLandmark}
          onInteractLandmark={handleInteractLandmark}
          onClearSelection={() => setSelectedId(null)}
        />
      )}

      {!insideMasjid && (
        <SearchAndDirections
          landmarks={activeLandmarks}
          osmBuildings={osmWorld?.buildings}
          selectedId={selectedId}
          routeOriginId={routeOriginId}
          routeDestId={routeDestId}
          activeRoute={activeRoute}
          showDirections={showDirections}
          onToggleDirections={() => setShowDirections((v) => !v)}
          onSelectPlace={focusPlace}
          onSetRouteOrigin={setRouteOriginId}
          onSetRouteDest={setRouteDestId}
          onResetRoute={() => setRouteDestId('')}
        />
      )}

      {!insideMasjid && installPrompt && (
        <button type="button" onClick={async () => {
          await installPrompt.prompt();
          await installPrompt.userChoice;
          setInstallPrompt(null);
        }} className="fixed z-40 bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-sky-300/40 bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-xl safe-area-install">
          Install Saifee Park 3D
        </button>
      )}
      {cameraNavigationDestination && (
        cameraNavigationStart && cameraNavigationStream && (
          <CameraNavigation
            destination={cameraNavigationDestination}
            startPosition={cameraNavigationStart}
            initialStream={cameraNavigationStream}
            initialRoute={cameraNavigationRoute}
            onPositionChange={evaluateProximity}
            onClose={() => {
              setCameraNavigationDestination(null);
              setCameraNavigationStart(null);
              setCameraNavigationStream(null);
              setCameraNavigationRoute(null);
            }}
          />
        )
      )}
      {cameraSetupOpen && (
        <CameraNavigationSetup
          landmarks={activeLandmarks}
          initialDestinationId={routeDestId || selectedId || ''}
          onClose={() => setCameraSetupOpen(false)}
          onStart={(destination, start, stream, precomputedRoute) => {
            if (destination.id.startsWith('osm-')) {
              setDynamicLandmarks((prev) =>
                prev.some((l) => l.id === destination.id) ? prev : [...prev, destination],
              );
            }
            if (destination.routing !== 'no-road-link') {
              setRouteDestId(destination.id);
            }
            setCameraNavigationDestination(destination);
            setCameraNavigationStart(start);
            setCameraNavigationStream(stream);
            setCameraNavigationRoute(precomputedRoute ?? null);
            setCameraSetupOpen(false);
          }}
        />
      )}

      {!insideMasjid && (
        <>
          <MapControls
            cameraMode={cameraMode}
            headingDeg={headingDeg}
            layers={layers}
            onSetCameraMode={handleSetCameraMode}
            onStartArNavigation={() => setCameraSetupOpen(true)}
            onOpenContacts={() => setContactsOpen(true)}
            contactsOpen={contactsOpen}
            onResetAerial={handleResetAerial}
            onZoomIn={() => setZoomDeltaSignal({ id: Date.now(), factor: 0.72 })}
            onZoomOut={() => setZoomDeltaSignal({ id: Date.now(), factor: 1.35 })}
            onToggleLayer={handleToggleLayer}
            onToggleFullscreen={handleToggleFullscreen}
            qualityPref={qualityPref}
            activeQualityTier={activeQualityTier}
            hardwareSpecs={hardwareSpecs}
            onChangeQualityPref={setQualityPref}
          />

          <ContactsModal
            open={contactsOpen}
            onClose={() => setContactsOpen(false)}
          />

          <LandmarkInfoCard
            place={selectedPlace}
            onClose={() => setSelectedId(null)}
            onWalkHere={handleWalkHere}
            onNavigateHere={handleNavigateHere}
            onMasjidPreset={handleMasjidPreset}
          />

          <Minimap
            osmWorld={osmWorld}
            visible={minimapVisible}
            expanded={minimapExpanded}
            playerPos={playerPos}
            headingDeg={headingDeg}
            activeRoute={activeRoute}
            selectedId={selectedId}
            onToggleVisible={() => setMinimapVisible((v) => !v)}
            onToggleExpanded={() => setMinimapExpanded((v) => !v)}
            onSelectLandmark={focusPlace}
          />
        </>
      )}

      {isTouchDevice && cameraMode === 'first-person' && !insideMasjid && !journeyOpen && (
        <MobileStreetWalkControls
          onMoveChange={setTouchWalkMove}
          onLookDelta={(dx, dy) => {
            touchWalkLookRef.current.x += dx;
            touchWalkLookRef.current.y += dy;
          }}
        />
      )}

      {cameraMode === 'first-person' && isPointerLocked && !insideMasjid && (
        <>
          <div className="fixed inset-0 pointer-events-none flex items-center justify-center z-20">
            <div className="w-2 h-2 rounded-full bg-white/80 ring-2 ring-slate-900/60" />
          </div>
          {nearbyLandmark && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-full bg-slate-900/90 border border-emerald-500/50 text-white text-xs font-semibold shadow-xl flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                Near <strong>{nearbyLandmark.name}</strong> â€” Press{' '}
                <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-600">E</kbd>{' '}
                to inspect
              </span>
            </div>
          )}
        </>
      )}

      {cameraMode === 'first-person' && !isPointerLocked && !isTouchDevice && !insideMasjid && !journeyOpen && (
        <div className="fixed inset-0 z-20 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-slate-900/95 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-2xl text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Footprints className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Street Walk Exploration</h2>
              <p className="text-xs text-slate-300 mt-1">
                Walk freely through Marol &amp; Saifee Park streets at human eye height with full 3D collision.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-left text-[11px] text-slate-300 bg-slate-800/70 p-3 rounded-xl">
              <div>
                <kbd className="font-bold text-white">W A S D</kbd> â€” Walk
              </div>
              <div>
                <kbd className="font-bold text-white">Mouse</kbd> â€” Look around
              </div>
              <div>
                <kbd className="font-bold text-white">Shift</kbd> â€” Sprint
              </div>
              <div>
                <kbd className="font-bold text-white">Space</kbd> â€” Jump
              </div>
              <div>
                <kbd className="font-bold text-white">E</kbd> â€” Inspect landmark
              </div>
              <div>
                <kbd className="font-bold text-white">ESC</kbd> â€” Release mouse
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={requestCanvasPointerLock}
                className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg"
              >
                <MousePointerClick className="w-4 h-4" />
                Click to Start Walking
              </button>
              <button
                onClick={() => handleSetCameraMode('aerial')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <Globe className="w-4 h-4" />
                Exit to Aerial
              </button>
            </div>
          </div>
        </div>
      )}
      {journeyNearby && !journeyOpen && !insideMasjid && (cameraMode === 'first-person' || Boolean(cameraNavigationDestination)) && (
        <button
          type="button"
          onClick={() => setJourneyOpen(true)}
          data-testid="reopen-journey"
          className="fixed bottom-20 right-3 sm:bottom-6 sm:right-20 z-[55] inline-flex items-center gap-2 rounded-full border border-[#C5A467]/70 bg-[#FAF6EE]/95 px-4 py-2 text-xs font-semibold text-[#163329] shadow-[0_8px_24px_rgba(22,51,41,0.22)] backdrop-blur-md hover:border-[#9A7B3E] hover:bg-[#F4EDE0] transition-colors"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#9A7B3E]" />
          <span>Your Journey</span>
        </button>
      )}
      <VisitorJourneyStory
        open={journeyOpen && !insideMasjid}
        onDismiss={handleDismissJourney}
        activeStageIndex={journeyStageIndex}
        onChangeStageIndex={setJourneyStageIndex}
      />
      {insideMasjid && <MasjidInteriorExperience onExit={handleExitMasjid} />}
    </div>
  );
}

export default App;
