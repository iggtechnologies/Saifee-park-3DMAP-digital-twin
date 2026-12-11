// Shared types for the interior (indoor) system. Mirrors the JSON returned by server/api.mjs.

export interface InteriorRoom {
  id: string;
  name: string;
  /** Marker position in model space (metres, glTF Y-up) or null when not placed yet. */
  position: [number, number, number] | null;
  /** Seconds into the walkthrough video where this room starts, or null. */
  videoStartSec: number | null;
}

export interface InteriorModel {
  file: string;
  /** Static URL of a model that ships with the website (not served by the interior API). */
  url?: string;
  /** True when the model is already in final form (no API conversion step). */
  native?: boolean;
  bytes: number;
  source: string;
  originalName: string;
  warnings: string[];
  stats: {
    triangles?: number;
    meshes?: number;
    textures?: number;
    bounds?: { min: number[]; max: number[]; size: number[] } | null;
  };
}

export interface InteriorVideo {
  file: string;
  bytes: number;
  mime: string;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  codec: string | null;
  playableEverywhere: boolean;
  note: string;
  originalName: string;
}

export interface Interior {
  id: string;
  buildingId: string;
  buildingName: string;
  floor: number;
  floorLabel: string;
  createdAt: string;
  rooms: InteriorRoom[];
  model: InteriorModel | null;
  video: InteriorVideo | null;
  notes: string;
  status: string;
  /** True for synthetic test content; always shown with a SAMPLE badge. */
  sample?: boolean;
  /** True for interiors that ship with the website (src/interior/builtinInteriors.ts). Cannot be deleted in the UI. */
  builtin?: boolean;
}

export interface Validation {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: Record<string, unknown>;
}

export interface UploadResult {
  uploadId: string;
  kind: 'model' | 'video';
  name: string;
  bytes: number;
  sha256: string;
  sniff: string | null;
  validation: Validation;
  duplicates: { id: string; buildingName: string; floorLabel: string }[];
}

export interface Health {
  ok: boolean;
  version: number;
  interiors: number;
  usdz: { available: boolean; path: string | null };
}
