/**
 * Real data source: Firebase Auth (staff login + admin claim), Realtime
 * Database /status, and the backend lookup API for names/emails/phones.
 * Same interface as mock.js (see index.js). Not usable until:
 *   - the Realtime Database exists and its rules are deployed,
 *   - staff accounts have the admin claim (backend Requirement 2),
 *   - POST /api/admin/users/lookup exists (backend Requirement 3).
 */
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import { getDatabase, ref, onValue } from 'firebase/database';

const env = import.meta.env;

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  appId: env.VITE_FIREBASE_APP_ID,
});
const auth = getAuth(app);
const db = getDatabase(app);

export const name = 'firebase';

export function onAuthChange(cb) {
  return onAuthStateChanged(auth, async user => {
    if (!user) return cb(null);
    // Force a refresh so a newly granted (or removed) admin claim is seen.
    const token = await user.getIdTokenResult(true).catch(() => null);
    cb({ email: user.email, isAdmin: token?.claims?.admin === true });
  });
}

export async function signIn(email, password) {
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e) {
    const bad = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'];
    throw new Error(bad.includes(e?.code) ? 'Wrong email or password.' : 'Could not sign in. Try again.');
  }
}

export const signOut = () => fbSignOut(auth);

export function subscribeStatus(onData, onError) {
  return onValue(
    ref(db, 'status'),
    snap => onData(snap.val() || {}),
    err => onError?.(err),
  );
}

export async function lookupUsers(ids) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Not signed in');
  const res = await fetch(`${env.VITE_API_BASE}/api/admin/users/lookup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error(`User lookup failed (${res.status})`);
  const body = await res.json();
  return Array.isArray(body?.users) ? body.users : [];
}
