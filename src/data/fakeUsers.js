/**
 * Made-up users for local development. Used by the in-browser mock source
 * (mock.js) and by the emulator seed script (scripts/emulator-seed.mjs), so
 * both show the same people. Plain JS only: it also runs in Node.
 */

const FIRST = ['Aarav', 'Diya', 'Vihaan', 'Ananya', 'Arjun', 'Isha', 'Kabir', 'Meera', 'Rohan', 'Saanvi',
  'Aditya', 'Kavya', 'Reyansh', 'Myra', 'Krishna', 'Anika', 'Ishaan', 'Tara', 'Dev', 'Nisha'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Patel', 'Nair', 'Gupta', 'Rao', 'Mehta', 'Kapoor', 'Das'];
const CITIES = [
  { city: 'Hyderabad', lat: 17.4, lng: 78.5 },
  { city: 'Bengaluru', lat: 13.0, lng: 77.6 },
  { city: 'Mumbai', lat: 19.1, lng: 72.9 },
  { city: 'Delhi', lat: 28.6, lng: 77.2 },
  { city: 'Chennai', lat: 13.1, lng: 80.3 },
  { city: 'Pune', lat: 18.5, lng: 73.9 },
  { city: 'Goa', lat: 15.3, lng: 74.1 },
  { city: 'Dubai', lat: 25.2, lng: 55.3 },
];
// Real route names from the app's navigation.
const SCREENS = ['HomePage', 'PropertyListing', 'PropertyDetailsNew', 'RoomListing', 'SelectRoom',
  'BookNow', 'PaymentSummaryScreen', 'Wallet', 'BookingHistory', 'ConcertDetails', 'ConcertCheckout',
  'MembershipHome', 'KycPan', 'KycAadhaar', 'KycBank', 'MyProfile', 'NotificationsScreen', 'Blogs'];
const ACTIONS = [null, null, null, 'checkout_started', 'purchase', 'payment_failed', 'lead', 'kyc_started'];
const MODELS = { ios: ['iPhone 13', 'iPhone 15', 'iPhone 16 Pro'], android: ['Pixel 8', 'Galaxy S23', 'OnePlus 12', 'Redmi Note 13'] };

export const FAKE_USER_COUNT = 60;

const pick = a => a[Math.floor(Math.random() * a.length)];
// Rounded to 1 decimal place, like the app will send (about 11 km).
const round1 = v => Math.round(v * 10) / 10;
const jitter = () => (Math.random() - 0.5) * 0.3;

export const fakeId = i => `66a${String(i).padStart(3, '0')}f0c1d2e3f4a5b6c7d8`.slice(0, 24);

/** Profiles as the backend lookup API would return them. Same every time. */
export function fakeProfiles(now = Date.now()) {
  const out = {};
  for (let i = 0; i < FAKE_USER_COUNT; i++) {
    const uid = fakeId(i);
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7) % LAST.length];
    out[uid] = {
      _id: uid,
      name: `${first} ${last}`,
      email: `${first}.${last}${i}@example.com`.toLowerCase(),
      phoneNumber: `+91 9${String(100000000 + i * 7919).slice(0, 9)}`,
      verification: i % 4 === 0,
      kycStatus: i % 4 === 0 ? 'verified' : i % 5 === 0 ? 'pending' : 'not_started',
      createdAt: new Date(now - (i + 1) * 86400000 * 3).toISOString(),
    };
  }
  return out;
}

/** A starting status record for every fake user, in the /status format. */
export function fakeStatuses(now = Date.now()) {
  const out = {};
  for (let i = 0; i < FAKE_USER_COUNT; i++) {
    const platform = i % 3 === 0 ? 'ios' : 'android';
    const c = CITIES[i % CITIES.length];
    const online = Math.random() < 0.55;
    const action = pick(ACTIONS);
    out[fakeId(i)] = {
      online,
      state: online ? (Math.random() < 0.8 ? 'active' : 'away') : 'offline',
      currentScreen: pick(SCREENS),
      ...(action ? { currentAction: action } : {}),
      lastSeen: Math.round(now - (online ? Math.random() * 60000 : Math.random() * 86400000)),
      device: { platform, model: pick(MODELS[platform]), appVersion: pick(['2.2.1', '2.3.0', '2.3.0']) },
      // About a third of users did not allow location.
      ...(i % 3 === 2
        ? {}
        : { location: { lat: round1(c.lat + jitter()), lng: round1(c.lng + jitter()), city: c.city, updatedAt: now } }),
    };
  }
  return out;
}

/**
 * One simulation step: a few users change screen, act, go to the background,
 * come online or drop off. Returns { [uid]: newRecord } for the users that
 * changed; `status` is not modified.
 */
export function stepStatuses(status, now = Date.now()) {
  const ids = Object.keys(status);
  const changed = {};
  for (let n = 0; n < 4; n++) {
    const uid = pick(ids);
    const s = { ...(changed[uid] || status[uid]) };
    const r = Math.random();
    if (!s.online) {
      if (r < 0.3) Object.assign(s, { online: true, state: 'active', currentScreen: 'HomePage', currentAction: 'login', lastSeen: now });
      else continue;
    } else if (r < 0.08) {
      Object.assign(s, { online: false, state: 'offline', lastSeen: now });
    } else if (r < 0.18) {
      Object.assign(s, { state: s.state === 'away' ? 'active' : 'away', lastSeen: now });
    } else if (s.state === 'active') {
      s.currentScreen = pick(SCREENS);
      const action = pick(ACTIONS);
      if (action) s.currentAction = action; // an action stays until the next one
      s.lastSeen = now;
    } else {
      continue;
    }
    changed[uid] = s;
  }
  return changed;
}
