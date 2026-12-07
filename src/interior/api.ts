import type { Health, Interior, UploadResult } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const apiUrl = (path: string) => `${API_BASE}${path}`;

/** Thrown for any non-2xx response; `message` is already user-readable (it comes from the server). */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parse<T>(res: Response): Promise<T> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON body */
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error ?? `Request failed (${res.status}).`;
    throw new ApiError(msg, res.status);
  }
  return body as T;
}

const NETWORK_HELP =
  'Cannot reach the interior server. Start the app with "npm start" (or "npm run dev:full" while developing) so uploads can be saved.';

async function call(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(NETWORK_HELP, 0);
  }
}

export const interiorApi = {
  async health(): Promise<Health | null> {
    try {
      const r = await fetch(apiUrl('/api/health'));
      if (!r.ok) return null;
      const j = (await r.json()) as Health;
      return j && j.ok ? j : null;
    } catch {
      return null;
    }
  },

  async list(): Promise<Interior[]> {
    const res = await call(apiUrl('/api/interiors'));
    return (await parse<{ interiors: Interior[] }>(res)).interiors;
  },

  /** Streams a file with progress (XHR is used because fetch cannot report upload progress). */
  upload(kind: 'model' | 'video', file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<UploadResult> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', apiUrl(`/api/uploads?kind=${kind}&name=${encodeURIComponent(file.name)}`));
      xhr.setRequestHeader('content-type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress?.(e.loaded / e.total);
      };
      xhr.onload = () => {
        let body: { error?: string } | UploadResult | null = null;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          /* ignore */
        }
        if (xhr.status >= 200 && xhr.status < 300 && body) resolve(body as UploadResult);
        else reject(new ApiError((body as { error?: string } | null)?.error ?? `Upload failed (${xhr.status}).`, xhr.status));
      };
      xhr.onerror = () => reject(new ApiError(NETWORK_HELP, 0));
      xhr.onabort = () => reject(new ApiError('Upload cancelled.', 0));
      signal?.addEventListener('abort', () => xhr.abort());
      xhr.send(file);
    });
  },

  async importInterior(payload: {
    buildingId: string;
    buildingName: string;
    floor: number;
    floorLabel?: string;
    modelUploadId?: string;
    videoUploadId?: string;
    rooms: { name: string; position?: [number, number, number] | null; videoStartSec?: number | null }[];
    notes?: string;
    sample?: boolean;
  }): Promise<Interior> {
    const res = await call(apiUrl('/api/interiors'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    return parse<Interior>(res);
  },

  async updateRooms(id: string, rooms: Interior['rooms']): Promise<Interior> {
    const res = await call(apiUrl(`/api/interiors/${id}`), { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rooms }) });
    return parse<Interior>(res);
  },

  async remove(id: string): Promise<void> {
    const res = await call(apiUrl(`/api/interiors/${id}`), { method: 'DELETE' });
    await parse<{ ok: boolean }>(res);
  },

  fileUrl(id: string, name: string): string {
    return apiUrl(`/api/interiors/${id}/files/${name}`);
  },
};
