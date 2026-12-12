import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { OsmBuilding } from '../utils/osmLoader';
import type { Interior } from './types';

export interface PickedBuilding {
  id: string;
  name: string;
}

interface Props {

  buildings: OsmBuilding[];
  byBuilding: Map<string, Interior[]>;
  value: PickedBuilding | null;
  onChange: (b: PickedBuilding) => void;
}

/** Search-as-you-type picker. Named buildings are listed first; unnamed ones are reachable by clicking them on the map. */
export function BuildingPicker({ buildings, byBuilding, value, onChange }: Props) {
  const [q, setQ] = useState('');
  const named = useMemo(() => buildings.filter((b) => b.isLandmark && !b.isSaifeeMasjid || b.isSaifeeMasjid), [buildings]);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? named.filter((b) => b.name.toLowerCase().includes(s)) : named;
    return list.slice(0, 40);
  }, [q, named]);

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search building name…"
          data-testid="building-search"
          className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-2.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
      </div>
      <ul className="max-h-36 overflow-y-auto rounded-lg border border-slate-800 divide-y divide-slate-800" data-testid="building-results">
        {results.length === 0 && <li className="px-2.5 py-2 text-xs text-slate-400">No named building matches. Close this dialog, click the building on the map, then choose “Add interior”.</li>}
        {results.map((b) => {
          const count = byBuilding.get(b.id)?.length ?? 0;
          return (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => onChange({ id: b.id, name: b.name })}
                data-testid="building-option"
                className={`w-full text-left px-2.5 py-1.5 text-xs flex items-center justify-between gap-2 ${value?.id === b.id ? 'bg-sky-900/60 text-white' : 'text-slate-200 hover:bg-slate-800'}`}
              >
                <span className="truncate">{b.name}</span>
                {count > 0 && <span className="text-[10px] text-emerald-300 shrink-0">{count} floor{count > 1 ? 's' : ''}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {value && <p className="text-[11px] text-sky-300" data-testid="picked-building">Selected: {value.name}</p>}
    </div>
  );
}
