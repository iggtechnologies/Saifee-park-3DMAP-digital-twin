import { Footprints, Navigation, X, Info, DoorOpen } from 'lucide-react';
import type { AccuracyLevel } from '../../types/map';

export interface SelectedPlaceInfo {
  id: string;
  name: string;
  category: string;
  zone: string;
  description: string;
  accuracy: AccuracyLevel;
  sourceNote?: string;
}

export type MasjidViewPreset = 'front' | 'elevated' | 'rooftop' | 'surroundings';

interface LandmarkInfoCardProps {
  place: SelectedPlaceInfo | null;
  onClose: () => void;
  onWalkHere: (id: string) => void;
  onNavigateHere: (id: string) => void;
  onMasjidPreset?: (preset: MasjidViewPreset) => void;
  /** Number of uploaded interior floors for this place (0 = none yet); undefined = interior feature unavailable. */
  interiorFloors?: number;
  onOpenInterior?: (id: string) => void;
}

const ACCURACY_BADGE: Record<AccuracyLevel, { label: string; cls: string }> = {
  'pdf-derived': {
    label: 'PDF-Derived Layout',
    cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  'streetview-informed': {
    label: 'Street View-Informed',
    cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  'osm-derived': {
    label: 'OpenStreetMap Data',
    cls: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  },
  approximate: {
    label: 'Approximate 3D Model',
    cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  placeholder: {
    label: 'Placeholder Model',
    cls: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  },
};

export function LandmarkInfoCard({
  place,
  onClose,
  onWalkHere,
  onNavigateHere,
  onMasjidPreset,
  interiorFloors,
  onOpenInterior,
}: LandmarkInfoCardProps) {
  if (!place) return null;

  const badge = ACCURACY_BADGE[place.accuracy];

  return (
    <div className="fixed bottom-0 inset-x-0 sm:bottom-4 sm:right-20 sm:left-auto z-30 sm:w-80 max-h-[58vh] sm:max-h-[80vh] overflow-y-auto bg-slate-900/95 backdrop-blur-md border-t sm:border border-slate-700/70 rounded-t-2xl sm:rounded-2xl p-4 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
            {place.zone} · {place.category}
          </span>
          <h2 className="text-base font-bold text-white leading-snug">{place.name}</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close info panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2">
        <span
          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.cls}`}
        >
          {badge.label}
        </span>
      </div>

      <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{place.description}</p>

      {place.sourceNote && (
        <p className="mt-2 text-[11px] text-slate-400 flex items-start gap-1.5">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500" />
          <span>{place.sourceNote}</span>
        </p>
      )}

      {place.name.toLowerCase().includes('saifee masjid') && onMasjidPreset && (
        <div className="mt-3 pt-2.5 border-t border-slate-800">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Inspection Perspectives
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['front', '1. Front View'],
                ['elevated', '2. Elevated Aerial'],
                ['rooftop', '3. Rooftop Solar'],
                ['surroundings', '4. Surroundings'],
              ] as [MasjidViewPreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => onMasjidPreset(key)}
                className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium transition-colors text-left"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {interiorFloors !== undefined && onOpenInterior && (
        <div className="mt-3" data-testid="interior-section">
          {interiorFloors > 0 ? (
            <button
              onClick={() => onOpenInterior(place.id)}
              data-testid="open-interior"
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Interior View ({interiorFloors} floor{interiorFloors > 1 ? 's' : ''})
            </button>
          ) : (
            <p className="text-[11px] text-slate-500" data-testid="no-interior">No interior has been uploaded for this building yet.</p>
          )}
        </div>
      )}

      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <button
          onClick={() => onWalkHere(place.id)}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
        >
          <Footprints className="w-3.5 h-3.5" />
          Walk Here
        </button>
        <button
          onClick={() => onNavigateHere(place.id)}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
        >
          <Navigation className="w-3.5 h-3.5" />
          Directions
        </button>
      </div>
    </div>
  );
}
