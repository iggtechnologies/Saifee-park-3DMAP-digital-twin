import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { Interior, InteriorRoom } from './types';
import { interiorApi } from './api';
import { type VideoPanelHandle } from './VideoPanel';
import { ViewerSidebar } from './ViewerSidebar';
import { formatBytes } from './format';
import type { FocusRequest } from './InteriorScene';

// The 3D scene and model loader are only downloaded when someone opens an interior.
const InteriorScene = lazy(() => import('./InteriorScene'));

interface Props {
  buildingName: string;
  interiors: Interior[];
  initialId?: string;
  onClose: () => void;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="w-full h-full flex items-center justify-center text-sm text-slate-300 gap-2 p-6 text-center">{children}</div>;
}

export function InteriorViewer({ buildingName, interiors, initialId, onClose }: Props) {
  const floors = useMemo(() => [...interiors].sort((a, b) => a.floor - b.floor), [interiors]);
  const [activeId, setActiveId] = useState(initialId && floors.some((f) => f.id === initialId) ? initialId : floors[0]?.id);
  const active = floors.find((f) => f.id === activeId) ?? floors[0];
  const [labels, setLabels] = useState(true);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  const video = useRef<VideoPanelHandle>(null);

  const handleSelectFloor = useCallback((id: string) => {
    setActiveId(id);
    setLoaded(false);
    setError(null);
    setRoomName(null);
    setFocus(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const goRoom = useCallback((r: InteriorRoom) => {
    setRoomName(r.name);
    if (r.position) setFocus({ id: Date.now(), position: r.position });
    if (r.videoStartSec !== null) video.current?.seek(r.videoStartSec);
  }, []);

  const onLoaded = useCallback(() => setLoaded(true), []);
  const onError = useCallback((m: string) => setError(m), []);

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950 flex flex-col md:flex-row" role="dialog" aria-label={`Interior of ${buildingName}`} data-testid="interior-viewer">
      <div className="relative flex-1 min-h-[45vh] md:min-h-0">
        {active.model ? (
          <Suspense fallback={<Centered><Loader2 className="w-5 h-5 animate-spin" /> Loading viewer…</Centered>}>
            <InteriorScene
              key={active.id}
              modelUrl={active.model.url ?? interiorApi.fileUrl(active.id, active.model.file)}
              rooms={active.rooms}
              showLabels={labels}
              focus={focus}
              onSelectRoom={goRoom}
              onLoaded={onLoaded}
              onError={onError}
            />
          </Suspense>
        ) : (
          <Centered>This floor has a walkthrough video but no 3D model.</Centered>
        )}
        {active.model && !loaded && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-slate-200 text-sm gap-2 pointer-events-none" data-testid="interior-loading">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading 3D model ({formatBytes(active.model.bytes)})…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-slate-950/90" data-testid="interior-error">
            <p className="max-w-sm text-center text-sm text-rose-300">{error}</p>
          </div>
        )}
        {active.sample && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-[11px] font-bold shadow" data-testid="sample-badge">
            SAMPLE CONTENT — not a real Saifee Park interior
          </div>
        )}
        <div className="hidden sm:block absolute bottom-3 left-3 text-[11px] text-slate-400 bg-slate-900/70 rounded-md px-2 py-1 pointer-events-none">
          Drag to orbit · right-drag to pan · scroll to zoom · Esc to exit
        </div>
        <div className="sm:hidden absolute bottom-2 left-2 text-[10px] text-slate-400 bg-slate-900/70 rounded-md px-2 py-0.5 pointer-events-none">
          Drag to orbit · pinch to zoom
        </div>
      </div>
      <ViewerSidebar
        ref={video}
        buildingName={buildingName}
        floors={floors}
        active={active}
        labels={labels}
        roomName={roomName}
        onFloor={handleSelectFloor}
        onLabels={setLabels}
        onRoom={goRoom}
        onClose={onClose}
      />
    </div>
  );
}
