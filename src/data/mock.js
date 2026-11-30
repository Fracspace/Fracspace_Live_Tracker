/**
 * Fake data source that runs entirely in the browser: the users from
 * fakeUsers.js, whose live status changes every 1.5 s. Same interface as
 * firebase.js (see index.js). For a closer-to-real setup, use the Firebase
 * emulators instead (README, "Run against the emulators").
 *
 * Login: any email with password "admin" is an admin; any other password
 * signs in as a non-admin, to show the "access denied" screen.
 */
import { fakeProfiles, fakeStatuses, stepStatuses } from './fakeUsers.js';

const profiles = fakeProfiles();
let status = null;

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
  if (!status) status = fakeStatuses();
  // Like Firebase onValue: first snapshot quickly, then on every change.
  const first = setTimeout(() => onData({ ...status }), 300);
  const timer = setInterval(() => {
    status = { ...status, ...stepStatuses(status) };
    onData(status);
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
