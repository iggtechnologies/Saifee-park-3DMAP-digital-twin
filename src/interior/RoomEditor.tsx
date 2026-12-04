import { Plus, Trash2 } from 'lucide-react';

export interface RoomDraft {
  key: number;
  name: string;
  /** "m:ss" or seconds as typed by the user; empty = none. */
  start: string;
}

export function parseStart(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const m = /^(\d+):([0-5]?\d)$/.exec(t);
  if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function RoomEditor({ rooms, onChange, hasVideo }: { rooms: RoomDraft[]; onChange: (r: RoomDraft[]) => void; hasVideo: boolean }) {
  const update = (key: number, patch: Partial<RoomDraft>) => onChange(rooms.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-1.5" data-testid="room-editor">
      {rooms.length === 0 && <p className="text-[11px] text-slate-400">Optional. Name each room so visitors can jump to it. You can also edit names later.</p>}
      {rooms.map((r) => (
        <div key={r.key} className="flex gap-1.5 items-center">
          <input
            value={r.name}
            onChange={(e) => update(r.key, { name: e.target.value })}
            placeholder="Room name, e.g. Living room"
            maxLength={60}
            data-testid="room-name-input"
            className="flex-1 min-w-0 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
          />
          {hasVideo && (
            <input
              value={r.start}
              onChange={(e) => update(r.key, { start: e.target.value })}
              placeholder="0:30"
              title="Where this room starts in the video (m:ss)"
              data-testid="room-start-input"
              className="w-16 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          )}
          <button type="button" onClick={() => onChange(rooms.filter((x) => x.key !== r.key))} aria-label="Remove room" className="p-1.5 text-slate-400 hover:text-rose-300">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...rooms, { key: Date.now() + rooms.length, name: '', start: '' }])}
        data-testid="add-room"
        className="text-[11px] text-sky-300 hover:text-sky-200 flex items-center gap-1"
      >
        <Plus className="w-3 h-3" /> Add room
      </button>
    </div>
  );
}
