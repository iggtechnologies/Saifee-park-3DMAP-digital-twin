import { useCallback, useEffect, useMemo, useState } from 'react';
import { interiorApi } from './api';
import type { Health, Interior } from './types';
import { BUILTIN_INTERIORS } from './builtinInteriors';

export interface InteriorLibrary {
  /** null until the first response; false when the server is unreachable (e.g. plain `vite` dev without the API). */
  serverOnline: boolean | null;
  health: Health | null;
  interiors: Interior[];
  loading: boolean;
  error: string | null;
  byBuilding: Map<string, Interior[]>;
  refresh: () => Promise<void>;
}

export function useInteriors(): InteriorLibrary {
  const [health, setHealth] = useState<Health | null>(null);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [interiors, setInteriors] = useState<Interior[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const h = await interiorApi.health();
    setHealth(h);
    setServerOnline(Boolean(h));
    if (!h) {
      setInteriors([]);
      setLoading(false);
      return;
    }
    try {
      setInteriors(await interiorApi.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load interiors.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const h = await interiorApi.health();
      if (!active) return;
      setHealth(h);
      setServerOnline(Boolean(h));
      if (h) {
        try {
          const list = await interiorApi.list();
          if (active) setInteriors(list);
        } catch (e) {
          if (active) setError(e instanceof Error ? e.message : 'Could not load interiors.');
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const byBuilding = useMemo(() => {
    const m = new Map<string, Interior[]>();
    // Built-in interiors ship as static files, so they are available even when the interior API is offline.
    for (const i of [...BUILTIN_INTERIORS, ...interiors]) {
      const arr = m.get(i.buildingId);
      if (arr) arr.push(i);
      else m.set(i.buildingId, [i]);
    }
    for (const arr of m.values()) arr.sort((a, b) => a.floor - b.floor);
    return m;
  }, [interiors]);

  return { serverOnline, health, interiors, loading, error, byBuilding, refresh };
}
