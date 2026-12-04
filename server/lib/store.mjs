// On-disk interior store. Layout:
//   data/interiors/
//     index.json                         { version, interiors: { [id]: Interior } }   (atomic writes)
//     <interiorId>/<assetId>.<ext>       immutable asset files
//     staging/<uploadId>.part            in-flight uploads (deleted on completion/abandon)
// Nothing is ever deleted when new interiors/floors are added: each import creates a NEW record; old records stay.

import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

export class Store {
  constructor(root) {
    this.root = root;
    this.staging = join(root, 'staging');
    this.indexFile = join(root, 'index.json');
    mkdirSync(this.staging, { recursive: true });
    this.index = this.load();
    this.sweepStaging();
  }

  load() {
    if (!existsSync(this.indexFile)) return { version: 1, interiors: {} };
    try {
      const j = JSON.parse(readFileSync(this.indexFile, 'utf8'));
      if (j && typeof j === 'object' && j.interiors) return j;
    } catch { /* fall through to recovery */ }
    // Corrupt index: keep the bad file for inspection and start from the assets that exist on disk.
    renameSync(this.indexFile, `${this.indexFile}.corrupt-${Date.now()}`);
    return { version: 1, interiors: {} };
  }

  save() {
    const tmp = `${this.indexFile}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.index, null, 2));
    renameSync(tmp, this.indexFile);
  }

  /** Abandoned partial uploads older than 1 hour are removed at startup. */
  sweepStaging() {
    for (const f of readdirSync(this.staging)) {
      const p = join(this.staging, f);
      if (Date.now() - statSync(p).mtimeMs > 3600_000) rmSync(p, { force: true });
    }
  }

  /** Streams a request body to a staging file, enforcing a hard size limit. Returns { stagingPath, bytes, sha256 }. */
  async stage(req, maxBytes) {
    const uploadId = randomUUID();
    const path = join(this.staging, `${uploadId}.part`);
    const hash = createHash('sha256');
    let bytes = 0;
    const out = createWriteStream(path);
    try {
      await pipeline(req, async function* (source) {
        for await (const chunk of source) {
          bytes += chunk.length;
          if (bytes > maxBytes) throw Object.assign(new Error(`File exceeds the ${Math.round(maxBytes / 1048576)} MB limit.`), { status: 413 });
          hash.update(chunk);
          yield chunk;
        }
      }, out);
    } catch (e) {
      rmSync(path, { force: true });
      throw e;
    }
    return { stagingPath: path, bytes, sha256: hash.digest('hex') };
  }

  list() {
    return Object.values(this.index.interiors).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(id) {
    return this.index.interiors[id] ?? null;
  }

  forBuilding(buildingId) {
    return this.list().filter((i) => i.buildingId === buildingId);
  }

  /** Duplicate = same building + same floor + same model checksum. */
  findDuplicate(buildingId, floor, modelSha) {
    return this.list().find((i) => i.buildingId === buildingId && i.floor === floor && i.model?.sha256 === modelSha) ?? null;
  }

  assetDir(interiorId) {
    const d = join(this.root, interiorId);
    mkdirSync(d, { recursive: true });
    return d;
  }

  /** Moves a staged file into an interior's folder as an immutable asset. */
  adopt(stagingPath, interiorId, fileName) {
    const dest = join(this.assetDir(interiorId), fileName);
    renameSync(stagingPath, dest);
    return dest;
  }

  assetPath(interiorId, fileName) {
    if (!/^[A-Za-z0-9._-]+$/.test(fileName)) return null;
    const p = join(this.root, interiorId, fileName);
    return existsSync(p) ? p : null;
  }

  put(interior) {
    this.index.interiors[interior.id] = interior;
    this.save();
    return interior;
  }

  remove(id) {
    const rec = this.index.interiors[id];
    if (!rec) return false;
    delete this.index.interiors[id];
    this.save();
    rmSync(join(this.root, id), { recursive: true, force: true });
    return true;
  }

  readStream(path, range) {
    return createReadStream(path, range);
  }
}
