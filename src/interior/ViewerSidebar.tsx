import { forwardRef } from 'react';
import { ArrowLeft, Layers, MapPin, Tag } from 'lucide-react';
import type { Interior, InteriorRoom } from './types';
import { VideoPanel, type VideoPanelHandle } from './VideoPanel';
import { formatBytes, formatTime } from './format';

interface Props {
  buildingName: string;
  floors: Interior[];
  active: Interior;
  labels: boolean;
  roomName: string | null;
  onFloor: (id: string) => void;
  onLabels: (v: boolean) => void;
  onRoom: (r: InteriorRoom) => void;
  onClose: () => void;
}

export const ViewerSidebar = forwardRef<VideoPanelHandle, Props>(function ViewerSidebar(
  { buildingName, floors, active, labels, roomName, onFloor, onLabels, onRoom, onClose },
  videoRef,
) {
  return (
    <aside className="w-full md:w-80 shrink-0 bg-slate-900 border-t md:border-t-0 md:border-l border-slate-800 p-4 space-y-4 overflow-y-auto max-h-[55vh] md:max-h-none">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">Interior View</p>
          <h2 className="text-base font-bold text-white leading-snug" data-testid="interior-title">{buildingName}</h2>
        </div>
        <button onClick={onClose} className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1" data-testid="exit-interior">
          <ArrowLeft className="w-3.5 h-3.5" /> Exterior
        </button>
      </div>

      <section>
        <h3 className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1"><Layers className="w-3 h-3" /> Floor</h3>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {floors.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={f.id === active.id}
              onClick={() => onFloor(f.id)}
              data-testid={`floor-${f.floor}`}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${f.id === active.id ? 'bg-sky-600 border-sky-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
            >
              {f.floorLabel}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><MapPin className="w-3 h-3" /> Rooms</h3>
          <label className="text-[11px] text-slate-400 flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={labels} onChange={(e) => onLabels(e.target.checked)} data-testid="toggle-labels" />
            <Tag className="w-3 h-3" /> Labels
          </label>
        </div>
        {active.rooms.length === 0 ? (
          <p className="text-xs text-slate-400">No rooms were named for this floor.</p>
        ) : (
          <ul className="space-y-1">
            {active.rooms.map((r) => (
              <li key={r.id}>
                <button onClick={() => onRoom(r)} data-testid="room-button" className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-100 flex items-center justify-between gap-2">
                  <span className="truncate">{r.name}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">{r.videoStartSec !== null ? `▶ ${formatTime(r.videoStartSec)}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {roomName && <p className="text-[11px] text-sky-300 mt-1.5" data-testid="current-room">Viewing: {roomName}</p>}
      </section>

      <section>
        <h3 className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Walkthrough video</h3>
        <VideoPanel ref={videoRef} interior={active} />
      </section>

      <section className="text-[11px] text-slate-400 space-y-0.5">
        {active.model && (
          <p>
            Model: {active.model.source}, {formatBytes(active.model.bytes)}
            {active.model.stats.triangles ? `, ${active.model.stats.triangles.toLocaleString()} triangles` : ''}
          </p>
        )}
        {active.model?.warnings.map((w) => <p key={w} className="text-amber-300/90">{w}</p>)}
        <p>Imported {new Date(active.createdAt).toLocaleString()}</p>
      </section>
    </aside>
  );
});
