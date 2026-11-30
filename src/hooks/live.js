import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeStatus } from '../data/schema.js';

/** Live /status as a list of normalized records. */
export function useLiveStatus(source) {
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!source) return undefined;
    setError(null);
    return source.subscribeStatus(
      data => {
        setRaw(data);
        setError(null);
      },
      err => setError(err?.code === 'PERMISSION_DENIED' ? 'This account cannot read live data.' : 'Lost the live connection.'),
    );
  }, [source]);

  const users = useMemo(
    () => (raw ? Object.entries(raw).map(([uid, s]) => normalizeStatus(uid, s)) : []),
    [raw],
  );
  return { users, loading: raw === null && !error, error };
}

const BATCH = 200;

/**
 * Profile details for the given ids, fetched in batches from the backend and
 * cached for the session. Each id is asked for once; ids the backend does not
 * know stay unknown (shown as "Unknown user").
 */
export function useUserDetails(source, ids) {
  const cache = useRef(new Map()); // id -> profile | null (null = asked, not found)
  const [, setVersion] = useState(0);
  const [error, setError] = useState(null);

  const key = ids.join(',');
  useEffect(() => {
    if (!source) return;
    const missing = ids.filter(id => !cache.current.has(id));
    if (!missing.length) return;
    missing.forEach(id => cache.current.set(id, undefined)); // in flight
    for (let i = 0; i < missing.length; i += BATCH) {
      const chunk = missing.slice(i, i + BATCH);
      source
        .lookupUsers(chunk)
        .then(list => {
          const byId = new Map(list.map(p => [String(p._id), p]));
          chunk.forEach(id => cache.current.set(id, byId.get(id) || null));
          setError(null);
        })
        .catch(e => {
          chunk.forEach(id => cache.current.delete(id)); // retry on next change
          setError(e?.message || 'Could not load user details.');
        })
        .finally(() => setVersion(v => v + 1));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, key]);

  return { get: id => cache.current.get(id), error };
}

/** Re-renders every `ms` so "2 min ago" labels stay current. */
export function useNow(ms = 5000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function timeAgo(ts, now) {
  if (!ts) return '—';
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
