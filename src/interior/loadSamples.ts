import { interiorApi } from './api';
import type { Interior } from './types';

interface SampleFloor {
  floor: number;
  floorLabel: string;
  model: string;
  video: string | null;
  rooms: { name: string; position: [number, number, number]; videoStartSec: number | null }[];
}

async function fetchFile(name: string): Promise<File> {
  const r = await fetch(`/samples/${name}`);
  if (!r.ok) throw new Error(`Sample file ${name} is missing from this build.`);
  return new File([await r.blob()], name);
}

/**
 * Imports the bundled SAMPLE rooms for one building through the normal upload + import path
 * (so it exercises exactly what a real upload does). Always flagged `sample`.
 */
export async function importSamples(buildingId: string, buildingName: string): Promise<Interior[]> {
  const manifest = (await (await fetch('/samples/manifest.json')).json()) as { floors: SampleFloor[] };
  const out: Interior[] = [];
  for (const fl of manifest.floors) {
    const model = await interiorApi.upload('model', await fetchFile(fl.model));
    const video = fl.video ? await interiorApi.upload('video', await fetchFile(fl.video)) : null;
    out.push(
      await interiorApi.importInterior({
        buildingId,
        buildingName,
        floor: fl.floor,
        floorLabel: fl.floorLabel,
        modelUploadId: model.uploadId,
        videoUploadId: video?.uploadId,
        rooms: fl.rooms,
        notes: 'SAMPLE CONTENT for testing the interior workflow. Not a real capture.',
        sample: true,
      }),
    );
  }
  return out;
}
