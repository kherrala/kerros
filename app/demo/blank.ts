// A brand-new site, kept apart from the demo generators. The picker offers "New blank site" before
// it offers anything else, and pulling a thousand-object campus into the eager bundle to get an
// empty one would be the wrong way round.
import { emptyProject, geoOrigin } from '@kerros/schema';
import type { Point, ProjectDocument } from '../../src/model/types';

export const FALLBACK_ORIGIN: Point = [24.946, 60.185];
const GPS_CACHE_KEY = 'kerros.lastGpsOrigin';

export function cachedBrowserOrigin(): Point | null {
  try {
    const raw = window.localStorage.getItem(GPS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      typeof parsed[0] === 'number' &&
      typeof parsed[1] === 'number' &&
      Number.isFinite(parsed[0]) &&
      Number.isFinite(parsed[1])
    ) {
      return [parsed[0], parsed[1]];
    }
  } catch {
    // storage unavailable
  }
  return null;
}

/** Resolve the user's current WGS84 [lng, lat] via browser Geolocation, caching the result for instant reuse. */
export function detectBrowserOrigin(timeoutMs = 2500): Promise<Point | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(cachedBrowserOrigin());
  }
  return new Promise(resolve => {
    let settled = false;
    const finish = (pt: Point | null) => {
      if (settled) return;
      settled = true;
      resolve(pt);
    };
    const timer = window.setTimeout(() => finish(cachedBrowserOrigin()), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      pos => {
        window.clearTimeout(timer);
        const pt: Point = [Number(pos.coords.longitude.toFixed(6)), Number(pos.coords.latitude.toFixed(6))];
        try {
          window.localStorage.setItem(GPS_CACHE_KEY, JSON.stringify(pt));
        } catch {
          // ignore quota/private-mode errors
        }
        finish(pt);
      },
      () => {
        window.clearTimeout(timer);
        finish(cachedBrowserOrigin());
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 5 * 60_000 },
    );
  });
}

export function newProject(name = 'Untitled site', origin?: Point | null): ProjectDocument {
  const anchor = origin ?? FALLBACK_ORIGIN;
  const p = emptyProject(geoOrigin(anchor), name);
  if (origin) {
    const latLabel = `${Math.abs(anchor[1]).toFixed(4)}°${anchor[1] >= 0 ? 'N' : 'S'}`;
    const lngLabel = `${Math.abs(anchor[0]).toFixed(4)}°${anchor[0] >= 0 ? 'E' : 'W'}`;
    p.description = `New site · ${latLabel}, ${lngLabel}`;
  } else {
    p.description = 'New site · Helsinki, Finland';
  }
  return p;
}
