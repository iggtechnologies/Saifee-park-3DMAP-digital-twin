import { Loader2, X } from 'lucide-react';
import type { OsmBuilding } from '../utils/osmLoader';
import type { Interior } from './types';
import { BuildingPicker, type PickedBuilding } from './BuildingPicker';
import { FileSlot } from './FileSlot';
import { RoomEditor } from './RoomEditor';
import { useUploadForm } from './useUploadForm';

interface Props {
  buildings: OsmBuilding[];
  byBuilding: Map<string, Interior[]>;
  initialBuilding: PickedBuilding | null;
  usdzAvailable: boolean;
  onClose: () => void;
  onImported: (i: Interior) => void;
}

const MODEL_ACCEPT = '.glb,.usdz,.json,model/gltf-binary';
const VIDEO_ACCEPT = '.mp4,.mov,.m4v,video/mp4,video/quicktime';
const INPUT = 'mt-0.5 w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500';

export function UploadDialog({ buildings, byBuilding, initialBuilding, usdzAvailable, onClose, onImported }: Props) {
  const f = useUploadForm(initialBuilding, onImported);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3" role="dialog" aria-label="Add interior" data-testid="upload-dialog">
      <div className="w-full max-w-xl max-h-[94vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Add interior scan &amp; walkthrough</h2>
            <p className="text-[11px] text-slate-400">Pick the building and floor, then upload what you captured. Nothing is shown to visitors until you press Import.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-200">1 · Building</h3>
          <BuildingPicker buildings={buildings} byBuilding={byBuilding} value={f.building} onChange={f.setBuilding} />
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-200">2 · Floor</h3>
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="text-[11px] text-slate-400 w-full sm:w-28">Floor number
              <input value={f.floor} onChange={(e) => f.setFloor(e.target.value)} inputMode="numeric" data-testid="floor-input" className={INPUT} />
            </label>
            <label className="text-[11px] text-slate-400 flex-1">Label (optional)
              <input value={f.floorLabel} onChange={(e) => f.setFloorLabel(e.target.value)} maxLength={40} placeholder="e.g. Ground floor, Mezzanine" data-testid="floor-label-input" className={INPUT} />
            </label>
          </div>
          {!f.floorValid && <p className="text-[11px] text-rose-300">Use a whole number: 0 = ground, 1 = first floor, -1 = basement.</p>}
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-200">3 · Files</h3>
          <FileSlot kind="model" state={f.model} accept={MODEL_ACCEPT} title="3D scan / model" onFile={(file) => f.send('model', file)} onClear={() => f.setModel({ phase: 'empty' })}
            hint={`GLB, USDZ${usdzAvailable ? '' : ' (needs Blender on this computer)'} or RoomPlan JSON`} />
          <FileSlot kind="video" state={f.video} accept={VIDEO_ACCEPT} title="Walkthrough video" onFile={(file) => f.send('video', file)} onClear={() => f.setVideo({ phase: 'empty' })}
            hint="MP4 (H.264 plays everywhere) or MOV" />
          <p className="text-[10px] text-slate-500">A video alone is only played back; it is not turned into a 3D model. Upload a scan for the 3D view.</p>
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-200">4 · Rooms <span className="font-normal text-slate-400">(optional)</span></h3>
          <RoomEditor rooms={f.rooms} onChange={f.setRooms} hasVideo={f.videoOk} />
        </section>

        <label className="block text-[11px] text-slate-400">Notes (optional)
          <textarea value={f.notes} onChange={(e) => f.setNotes(e.target.value)} maxLength={400} rows={2} className={INPUT} />
        </label>

        {f.error && <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-800/50 rounded-lg p-2" role="alert" data-testid="import-error">{f.error}</p>}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs">Cancel</button>
          <button onClick={f.submit} disabled={!f.canImport} data-testid="import-button" className="px-4 py-2 rounded-lg bg-emerald-600 enabled:hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5">
            {f.busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Import
          </button>
        </div>
      </div>
    </div>
  );
}
