#!/usr/bin/env node
/**
 * Fills the local Firebase emulators with test data, then keeps changing it
 * like real users would, until Ctrl+C. Run through `npm run emulator`, which
 * starts the Auth + Database emulators first. Never touches the real project.
 *
 *  - Two staff accounts in the Auth emulator:
 *      admin@fracspace.test  with the admin claim  -> sees the dashboard
 *      staff@fracspace.test  without it            -> sees "Access denied"
 *    Both use the test password below (emulator only).
 *  - 60 fake users in /status, then a few changes every 1.5 s.
 *
 * Status writes are made AS EACH USER (the same way the app will write), so
 * they go through database.rules.json. A write the rules reject is printed.
 */
import { FAKE_USER_COUNT, fakeId, fakeStatuses, stepStatuses } from '../src/data/fakeUsers.js';

const PROJECT = 'demo-fracspace';
const NS = `${PROJECT}-default-rtdb`;
const HOST = process.env.EMULATOR_HOST || '127.0.0.1';
const DB = `http://${HOST}:9000`;
const AUTH = `http://${HOST}:9099`;

// Emulator-only test accounts. Not used anywhere else.
const TEST_PASSWORD = 'fracspace-emulator-1';
const STAFF = [
  { email: 'admin@fracspace.test', admin: true },
  { email: 'staff@fracspace.test', admin: false },
];

const live = process.argv.includes('--live');
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');

/** An unsigned ID token for `uid`. The emulators accept these; production never would. */
function tokenFor(uid) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: uid,
    user_id: uid,
    iat: now,
    exp: now + 3600,
    auth_time: now,
    firebase: { sign_in_provider: 'custom', identities: {} },
  })}.`;
}

async function call(method, url, body, headers = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url.split('?')[0]} -> ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const OWNER = { Authorization: 'Bearer owner' };

async function seedStaff() {
  await call('DELETE', `${AUTH}/emulator/v1/projects/${PROJECT}/accounts`);
  for (const s of STAFF) {
    const { localId } = await call(
      'POST',
      `${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`,
      { email: s.email, password: TEST_PASSWORD, returnSecureToken: true },
    );
    if (s.admin) {
      await call(
        'POST',
        `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`,
        { localId, customAttributes: JSON.stringify({ admin: true }) },
        OWNER,
      );
    }
  }
}

/** Writes one user's record as that user, with a server timestamp like the app. */
async function writeStatus(uid, record) {
  const body = { ...record, lastSeen: { '.sv': 'timestamp' } };
  if (body.location) body.location = { ...body.location, updatedAt: { '.sv': 'timestamp' } };
  await call('PUT', `${DB}/status/${uid}.json?ns=${NS}&auth=${tokenFor(uid)}`, body);
}

async function main() {
  await seedStaff();
  await call('PUT', `${DB}/.json?ns=${NS}`, null, OWNER); // start empty

  let status = fakeStatuses();
  // Keep the varied lastSeen of offline users for the first load: written as owner.
  await call('PUT', `${DB}/status.json?ns=${NS}`, status, OWNER);
  // Then one write per user through the rules, to prove the app's path works.
  let rejected = 0;
  for (let i = 0; i < FAKE_USER_COUNT; i++) {
    const uid = fakeId(i);
    if (!status[uid].online) continue;
    await writeStatus(uid, status[uid]).catch(e => {
      rejected++;
      console.error('Rejected by rules:', e.message);
    });
  }
  console.log(`Seeded ${STAFF.length} staff accounts and ${FAKE_USER_COUNT} users (${rejected} writes rejected).`);
  if (!live) return;

  console.log('Simulating live activity every 1.5 s. Ctrl+C to stop.');
  for (;;) {
    await new Promise(r => setTimeout(r, 1500));
    const changed = stepStatuses(status);
    status = { ...status, ...changed };
    await Promise.all(
      Object.entries(changed).map(([uid, rec]) =>
        writeStatus(uid, rec).catch(e => console.error('Rejected by rules:', e.message)),
      ),
    );
  }
}

main().catch(e => {
  console.error(e.message);
  process.exit(1);
});
