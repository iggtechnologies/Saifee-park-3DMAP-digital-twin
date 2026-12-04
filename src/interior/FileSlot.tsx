import { useRef } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Upload, XCircle } from 'lucide-react';
import type { UploadResult } from './types';
import { formatBytes } from './format';

export type SlotState =
  | { phase: 'empty' }
  | { phase: 'uploading'; name: string; progress: number }
  | { phase: 'done'; result: UploadResult }
  | { phase: 'error'; name: string; message: string };

interface Props {
  kind: 'model' | 'video';
  state: SlotState;
  accept: string;
  title: string;
  hint: string;
  onFile: (file: File) => void;
  onClear: () => void;
}

export function FileSlot({ kind, state, accept, title, hint, onFile, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const v = state.phase === 'done' ? state.result.validation : null;
  const stats = v?.stats as Record<string, unknown> | undefined;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-2.5 space-y-1.5" data-testid={`slot-${kind}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-100">{title}</p>
          <p className="text-[10px] text-slate-400">{hint}</p>
        </div>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] text-white flex items-center gap-1 shrink-0"
        >
          <Upload className="w-3 h-3" /> {state.phase === 'empty' ? 'Choose file' : 'Replace'}
        </button>
        <input
          ref={input}
          type="file"
          accept={accept}
          className="hidden"
          data-testid={`file-${kind}`}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onFile(f);
          }}
        />
      </div>

      {state.phase === 'uploading' && (
        <div className="space-y-1" data-testid={`uploading-${kind}`}>
          <p className="text-[11px] text-slate-300 flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Uploading {state.name}… {Math.round(state.progress * 100)}%</p>
          <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden"><div className="h-full bg-sky-500" style={{ width: `${state.progress * 100}%` }} /></div>
        </div>
      )}

      {state.phase === 'error' && (
        <p className="text-[11px] text-rose-300 flex gap-1.5" role="alert" data-testid={`error-${kind}`}><XCircle className="w-3.5 h-3.5 shrink-0" /> {state.name}: {state.message}</p>
      )}

      {state.phase === 'done' && v && (
        <div className="space-y-1" data-testid={`result-${kind}`}>
          <p className={`text-[11px] flex gap-1.5 ${v.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
            {v.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
            <span>{state.result.name} · {formatBytes(state.result.bytes)} · {v.ok ? 'passed validation' : 'rejected'}</span>
          </p>
          {v.ok && stats && (
            <p className="text-[10px] text-slate-400" data-testid={`stats-${kind}`}>
              {kind === 'model'
                ? [stats.triangles ? `${Number(stats.triangles).toLocaleString()} triangles` : null, stats.source ? `source: ${stats.source}` : null, stats.rooms ? `${stats.rooms} room(s) detected` : null].filter(Boolean).join(' · ')
                : [stats.codec ? `codec ${stats.codec}` : null, typeof stats.durationSec === 'number' ? `${stats.durationSec.toFixed(1)} s` : null, stats.width ? `${stats.width}×${stats.height}` : null].filter(Boolean).join(' · ')}
            </p>
          )}
          {v.errors.map((e) => <p key={e} className="text-[11px] text-rose-300">{e}</p>)}
          {v.warnings.map((w) => <p key={w} className="text-[11px] text-amber-300 flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {w}</p>)}
          {state.result.duplicates.length > 0 && (
            <p className="text-[11px] text-amber-300">This exact file was already imported for {state.result.duplicates.map((d) => `${d.buildingName} (${d.floorLabel})`).join(', ')}.</p>
          )}
          <button type="button" onClick={onClear} className="text-[10px] text-slate-400 hover:text-slate-200 underline">Remove</button>
        </div>
      )}
    </div>
  );
}
