/**
 * The shape of one live-status record at /status/{userId} in Realtime Database.
 * The mobile app will write exactly this; the dashboard only reads it.
 * Keep this file and the app's presence code in step.
 *
 * {
 *   online:        boolean   true while the app has a connection (onDisconnect sets false)
 *   state:         'active' | 'away' | 'offline'
 *                            active = app in foreground, away = app in background
 *   currentScreen: string    React Navigation route name, e.g. 'PropertyDetailsNew'
 *   currentAction: string | null
 *                            last key action, e.g. 'checkout_started', 'purchase', 'lead'
 *   lastSeen:      number    ms since epoch (serverTimestamp)
 *   device: {
 *     platform:    'ios' | 'android'
 *     model:       string    e.g. 'iPhone 15'
 *     appVersion:  string    e.g. '2.3.0'
 *   }
 *   location?: {             only when the user allowed it
 *     lat: number, lng: number,
 *     city?: string,
 *     updatedAt: number      ms since epoch
 *   }
 * }
 *
 * No name, email or phone here: those come from the backend lookup API by id.
 */

export const STATES = ['active', 'away', 'offline'];

const str = (v, max = 80) => (typeof v === 'string' ? v.slice(0, max) : null);
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Turns whatever is stored for one user into a safe, complete record. */
export function normalizeStatus(uid, raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const online = r.online === true;
  let state = STATES.includes(r.state) ? r.state : online ? 'active' : 'offline';
  if (!online) state = 'offline';

  const loc = r.location && typeof r.location === 'object' ? r.location : null;
  const lat = num(loc?.lat);
  const lng = num(loc?.lng);

  return {
    uid,
    online,
    state,
    currentScreen: str(r.currentScreen) || '—',
    currentAction: str(r.currentAction),
    lastSeen: num(r.lastSeen) || 0,
    device: {
      platform: str(r.device?.platform, 10),
      model: str(r.device?.model, 40),
      appVersion: str(r.device?.appVersion, 20),
    },
    location:
      lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
        ? { lat, lng, city: str(loc.city, 40), updatedAt: num(loc.updatedAt) }
        : null,
  };
}

/** Readable names for the actions the app reports. */
export const ACTION_LABELS = {
  login: 'Logged in',
  checkout_started: 'Started checkout',
  purchase: 'Completed payment',
  payment_failed: 'Payment failed',
  lead: 'Sent an enquiry',
  kyc_started: 'Started KYC',
  kyc_completed: 'Completed KYC',
};

export const actionLabel = a => (a ? ACTION_LABELS[a] || a : '—');
