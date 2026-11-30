/**
 * Fake data source: ~60 made-up users whose live status changes every second
 * or two, so the dashboard can be built before the app and backend are ready.
 * Same interface as firebase.js (see index.js).
 *
 * Login: any email with password "admin" is an admin; any other password
 * signs in as a non-admin, to show the "access denied" screen.
 */

const FIRST = ['Aarav', 'Diya', 'Vihaan', 'Ananya', 'Arjun', 'Isha', 'Kabir', 'Meera', 'Rohan', 'Saanvi',
  'Aditya', 'Kavya', 'Reyansh', 'Myra', 'Krishna', 'Anika', 'Ishaan', 'Tara', 'Dev', 'Nisha'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Patel', 'Nair', 'Gupta', 'Rao', 'Mehta', 'Kapoor', 'Das'];
const CITIES = [
  { city: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { city: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { city: 'Delhi', lat: 28.6139, lng: 77.209 },
  { city: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { city: 'Pune', lat: 18.5204, lng: 73.8567 },
  { city: 'Goa', lat: 15.2993, lng: 74.124 },
  { city: 'Dubai', lat: 25.2048, lng: 55.2708 },
];
// Real route names from the app's navigation.
const SCREENS = ['HomePage', 'PropertyListing', 'PropertyDetailsNew', 'RoomListing', 'SelectRoom',
  'BookNow', 'PaymentSummaryScreen', 'Wallet', 'BookingHistory', 'ConcertDetails', 'ConcertCheckout',
  'MembershipHome', 'KycPan', 'KycAadhaar', 'KycBank', 'MyProfile', 'NotificationsScreen', 'Blogs'];
const ACTIONS = [null, null, null, 'checkout_started', 'purchase', 'payment_failed', 'lead', 'kyc_started'];
const MODELS = { ios: ['iPhone 13', 'iPhone 15', 'iPhone 16 Pro'], android: ['Pixel 8', 'Galaxy S23', 'OnePlus 12', 'Redmi Note 13'] };

const pick = a => a[Math.floor(Math.random() * a.length)];
const jitter = () => (Math.random() - 0.5) * 0.15;
const fakeId = i => `66a${String(i).padStart(3, '0')}f0c1d2e3f4a5b6c7d8`.slice(0, 24);

const profiles = {};
const status = {};

function seed() {
  const now = Date.now();
  for (let i = 0; i < 60; i++) {
    const uid = fakeId(i);
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7) % LAST.length];
    const platform = i % 3 === 0 ? 'ios' : 'android';
    const c = CITIES[i % CITIES.length];
    const online = Math.random() < 0.55;
    profiles[uid] = {
      _id: uid,
      name: `${first} ${last}`,
      email: `${first}.${last}${i}@example.com`.toLowerCase(),
      phoneNumber: `+91 9${String(100000000 + i * 7919).slice(0, 9)}`,
      verification: i % 4 === 0,
      kycStatus: i % 4 === 0 ? 'verified' : i % 5 === 0 ? 'pending' : 'not_started',
      createdAt: new Date(now - (i + 1) * 86400000 * 3).toISOString(),
    };
    status[uid] = {
      online,
      state: online ? (Math.random() < 0.8 ? 'active' : 'away') : 'offline',
      currentScreen: pick(SCREENS),
      currentAction: pick(ACTIONS),
      lastSeen: now - (online ? Math.random() * 60000 : Math.random() * 86400000),
      device: { platform, model: pick(MODELS[platform]), appVersion: pick(['2.2.1', '2.3.0', '2.3.0']) },
      // About a third of users did not allow location.
      location: i % 3 === 2 ? null : { lat: c.lat + jitter(), lng: c.lng + jitter(), city: c.city, updatedAt: now },
    };
  }
}

/** One simulation step: a few users move, some come and go. */
function tick() {
  const ids = Object.keys(status);
  const now = Date.now();
  for (let n = 0; n < 4; n++) {
    const uid = pick(ids);
    const s = { ...status[uid] };
    const r = Math.random();
    if (!s.online) {
      if (r < 0.3) Object.assign(s, { online: true, state: 'active', currentScreen: 'HomePage', currentAction: 'login', lastSeen: now });
    } else if (r < 0.08) {
      Object.assign(s, { online: false, state: 'offline', lastSeen: now });
    } else if (r < 0.18) {
      s.state = s.state === 'away' ? 'active' : 'away';
      s.lastSeen = now;
    } else if (s.state === 'active') {
      s.currentScreen = pick(SCREENS);
      s.currentAction = pick(ACTIONS);
      s.lastSeen = now;
    }
    status[uid] = s;
  }
}

const delay = ms => new Promise(r => setTimeout(r, ms));

// --- auth -------------------------------------------------------------------
const AUTH_KEY = 'mock-admin-session';
const authListeners = new Set();
let session = null;
try {
  session = JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null');
} catch {
  session = null;
}
const emitAuth = () => authListeners.forEach(cb => cb(session));

export const name = 'mock';

export function onAuthChange(cb) {
  authListeners.add(cb);
  cb(session);
  return () => authListeners.delete(cb);
}

export async function signIn(email, password) {
  await delay(400);
  if (!email || !password) throw new Error('Enter your email and password.');
  session = { email, isAdmin: password === 'admin' };
  try {
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(session));
  } catch {
    // private window: stays signed in until reload
  }
  emitAuth();
}

export async function signOut() {
  session = null;
  try {
    sessionStorage.removeItem(AUTH_KEY);
  } catch {
    // ignore
  }
  emitAuth();
}

// --- live status ------------------------------------------------------------
export function subscribeStatus(onData) {
  if (!Object.keys(status).length) seed();
  // Like Firebase onValue: first snapshot quickly, then on every change.
  const first = setTimeout(() => onData({ ...status }), 300);
  const timer = setInterval(() => {
    tick();
    onData({ ...status });
  }, 1500);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}

// --- user details (backend Requirement 3) -----------------------------------
export async function lookupUsers(ids) {
  await delay(350);
  return ids.map(id => profiles[id]).filter(Boolean);
}
