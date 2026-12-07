import { useRef, useState } from 'react';
import { interiorApi } from './api';
import type { Interior } from './types';
import type { PickedBuilding } from './BuildingPicker';
import type { SlotState } from './FileSlot';
import { parseStart } from './format';
import type { RoomDraft } from './RoomEditor';

/** All state and actions of the "Add interior" dialog, kept out of the JSX. */
export function useUploadForm(initialBuilding: PickedBuilding | null, onImported: (i: Interior) => void) {
  const [building, setBuilding] = useState<PickedBuilding | null>(initialBuilding);
  const [floor, setFloor] = useState('0');
  const [floorLabel, setFloorLabel] = useState('');
  const [model, setModel] = useState<SlotState>({ phase: 'empty' });
  const [video, setVideo] = useState<SlotState>({ phase: 'empty' });
  const [rooms, setRooms] = useState<RoomDraft[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<Record<string, AbortController>>({});

  const send = async (kind: 'model' | 'video', file: File) => {
    const set = kind === 'model' ? setModel : setVideo;
    abort.current[kind]?.abort();
    const ac = new AbortController();
    abort.current[kind] = ac;
    set({ phase: 'uploading', name: file.name, progress: 0 });
    try {
      const result = await interiorApi.upload(kind, file, (p) => set({ phase: 'uploading', name: file.name, progress: p }), ac.signal);
      set({ phase: 'done', result });
    } catch (e) {
      set({ phase: 'error', name: file.name, message: e instanceof Error ? e.message : 'Upload failed.' });
    }
  };

  const modelOk = model.phase === 'done' && model.result.validation.ok;
  const videoOk = video.phase === 'done' && video.result.validation.ok;
  const blocking = (model.phase === 'done' && !model.result.validation.ok) || (video.phase === 'done' && !video.result.validation.ok);
  const floorNum = Number(floor);
  const floorValid = floor.trim() !== '' && Number.isInteger(floorNum) && floorNum >= -5 && floorNum <= 80;
  const uploading = model.phase === 'uploading' || video.phase === 'uploading';
  const canImport = Boolean(building) && floorValid && (modelOk || videoOk) && !blocking && !uploading && !busy;

  const submit = async () => {
    if (!building || !canImport) return;
    setBusy(true);
    setError(null);
    try {
      const rec = await interiorApi.importInterior({
        buildingId: building.id,
        buildingName: building.name,
        floor: floorNum,
        floorLabel: floorLabel.trim() || undefined,
        modelUploadId: modelOk && model.phase === 'done' ? model.result.uploadId : undefined,
        videoUploadId: videoOk && video.phase === 'done' ? video.result.uploadId : undefined,
        rooms: rooms.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), videoStartSec: parseStart(r.start) })),
        notes: notes.trim() || undefined,
      });
      onImported(rec);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return {
    building, setBuilding, floor, setFloor, floorLabel, setFloorLabel, floorValid,
    model, setModel, video, setVideo, rooms, setRooms, notes, setNotes,
    busy, error, canImport, modelOk, videoOk, send, submit,
  };
}
