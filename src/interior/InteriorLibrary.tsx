import { useState } from 'react';
import { Box, FlaskConical, Plus, Trash2, X } from 'lucide-react';
import type { InteriorLibrary as Lib } from './useInteriors';
import type { Interior } from './types';
import { interiorApi } from './api';
import { importSamples } from './loadSamples';

interface Props {
  lib: Lib;
  /** Building currently selected on the map, used as the target for "Load sample". */
  selected: { id: string; name: string } | null;
  onClose: () => void;
  onAdd: () => void;
  onOpen: (i: Interior) => void;
}

export function InteriorLibrary({ lib, selected, onClose, onAdd, onOpen }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      await lib.refresh();
      setMsg(ok);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const real = lib.interiors.filter((i) => !i.sample);
  const samples = lib.interiors.filter((i) => i.sample);

  const row = (i: Interior) => (
    <li key={i.id} className="flex items-center gap-1.5 bg-slate-800/70 rounded-lg px-2.5 py-1.5" data-testid="library-row">
      <button onClick={() => onOpen(i)} className="flex-1 min-w-0 text-left">
        <p className="text-xs font-medium text-slate-100 truncate">{i.buildingName}</p>
        <p className="text-[10px] text-slate-400 truncate">
          {i.floorLabel} · {i.model ? '3D' : ''}{i.model && i.video ? ' + ' : ''}{i.video ? 'video' : ''}
          {i.sample && <span className="ml-1 px-1 rounded bg-amber-500/90 text-slate-950 font-bold">SAMPLE</span>}
        </p>
      </button>
      <button
        onClick={() => { if (window.confirm(`Delete ${i.buildingName} – ${i.floorLabel}? This removes its uploaded files.`)) void run(() => interiorApi.remove(i.id), 'Deleted.'); }}
        aria-label={`Delete ${i.buildingName} ${i.floorLabel}`}
        className="p-1 text-slate-500 hover:text-rose-300"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </li>
  );

  return (
    <div className="fixed bottom-0 inset-x-0 md:bottom-auto md:top-16 md:right-4 md:left-auto z-30 md:w-80 max-h-[75vh] md:max-h-[80vh] overflow-y-auto bg-slate-900/95 backdrop-blur-md border-t md:border border-slate-700/70 rounded-t-2xl md:rounded-2xl p-3.5 shadow-2xl space-y-3" data-testid="interior-library">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold tracking-wide text-white flex items-center gap-1.5"><Box className="w-3.5 h-3.5 text-sky-400" /> Interiors</h2>
        <button onClick={onClose} aria-label="Close interiors" className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
      </div>

      {lib.serverOnline === false && (
        <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/50 rounded-lg p-2" data-testid="server-offline">
          The interior server is not running, so uploads cannot be saved. Start the app with <code>npm start</code>.
        </p>
      )}

      <button onClick={onAdd} disabled={lib.serverOnline !== true} data-testid="add-interior" className="w-full px-3 py-2 rounded-lg bg-emerald-600 enabled:hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5">
        <Plus className="w-3.5 h-3.5" /> Add interior scan / video
      </button>

      {real.length === 0 && samples.length === 0 && !lib.loading && lib.serverOnline && (
        <p className="text-[11px] text-slate-400" data-testid="library-empty">No interiors have been uploaded yet. Buildings show “Interior View” once one is added.</p>
      )}
      {real.length > 0 && <ul className="space-y-1 max-h-40 overflow-y-auto">{real.map(row)}</ul>}
      {samples.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">Sample content (testing)</p>
          <ul className="space-y-1 max-h-32 overflow-y-auto">{samples.map(row)}</ul>
        </div>
      )}

      <div className="border-t border-slate-800 pt-2 space-y-1">
        <button
          onClick={() => selected && run(() => importSamples(selected.id, selected.name), 'Sample interior added. It is labelled SAMPLE.')}
          disabled={!selected || busy || lib.serverOnline !== true}
          data-testid="load-sample"
          className="w-full px-3 py-1.5 rounded-lg bg-slate-800 enabled:hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] flex items-center justify-center gap-1.5"
        >
          <FlaskConical className="w-3.5 h-3.5" /> {selected ? `Try a sample interior in “${selected.name}”` : 'Select a building to try a sample interior'}
        </button>
        <p className="text-[10px] text-slate-500">Sample rooms are synthetic test content for trying the feature. They are not real interiors.</p>
      </div>
      {msg && <p className="text-[11px] text-sky-300" role="status" data-testid="library-msg">{msg}</p>}
    </div>
  );
}
