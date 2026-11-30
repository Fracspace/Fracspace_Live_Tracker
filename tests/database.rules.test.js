// Tests for database.rules.json against the local Realtime Database emulator.
// Run with: npm run test:rules   (starts the emulator, runs this, stops it)
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { ref, set, update, get, remove, onDisconnect, serverTimestamp } from 'firebase/database';

const ALICE = '66a000f0c1d2e3f4a5b6c7d8';
const BOB = '66a001f0c1d2e3f4a5b6c7d8';

let env;

const validStatus = (over = {}) => ({
  online: true,
  state: 'active',
  currentScreen: 'PropertyDetailsNew',
  currentAction: 'checkout_started',
  lastSeen: Date.now(),
  device: { platform: 'android', model: 'Pixel 8', appVersion: '2.3.0' },
  location: { lat: 17.385, lng: 78.4867, city: 'Hyderabad', updatedAt: Date.now() },
  ...over,
});

// Ways to connect: as a signed-in app user, as staff, or with no login.
const asUser = uid => env.authenticatedContext(uid).database();
const asAdmin = () => env.authenticatedContext('staff-1', { admin: true }).database();
const asStaffWithoutClaim = () => env.authenticatedContext('staff-2').database();
const asStranger = () => env.unauthenticatedContext().database();

/** Puts data in place without going through the rules. */
const seed = (path, value) =>
  env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), path), value));

before(async () => {
  const [host, port] = (process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-fracspace',
    database: { host, port: Number(port), rules: readFileSync('database.rules.json', 'utf8') },
  });
});
after(() => env?.cleanup());
beforeEach(() => env.clearDatabase());

describe('a user writing their own status', () => {
  test('can write a complete status', async () => {
    await assertSucceeds(set(ref(asUser(ALICE), `status/${ALICE}`), validStatus()));
  });

  test('can write with a server timestamp, as the app will', async () => {
    await assertSucceeds(set(ref(asUser(ALICE), `status/${ALICE}`), validStatus({ lastSeen: serverTimestamp() })));
  });

  test('can update just the screen and action on a screen change', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertSucceeds(
      update(ref(asUser(ALICE), `status/${ALICE}`), { currentScreen: 'Wallet', currentAction: null, lastSeen: Date.now() }),
    );
  });

  test('can go to the background (away)', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertSucceeds(update(ref(asUser(ALICE), `status/${ALICE}`), { state: 'away' }));
  });

  test('can register an onDisconnect that marks them offline', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertSucceeds(
      onDisconnect(ref(asUser(ALICE), `status/${ALICE}`)).update({ online: false, state: 'offline', lastSeen: serverTimestamp() }),
    );
  });

  test('can write without location (location not allowed)', async () => {
    await assertSucceeds(set(ref(asUser(ALICE), `status/${ALICE}`), validStatus({ location: null })));
  });

  test('can delete their own status (logout)', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertSucceeds(remove(ref(asUser(ALICE), `status/${ALICE}`)));
  });

  test('cannot read their own status (only admins read)', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertFails(get(ref(asUser(ALICE), `status/${ALICE}`)));
  });
});

describe('writing someone else\'s status', () => {
  test('another user cannot write it', async () => {
    await assertFails(set(ref(asUser(BOB), `status/${ALICE}`), validStatus()));
  });

  test('another user cannot mark them offline', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertFails(update(ref(asUser(BOB), `status/${ALICE}`), { online: false, state: 'offline' }));
  });

  test('another user cannot delete it', async () => {
    await seed(`status/${ALICE}`, validStatus());
    await assertFails(remove(ref(asUser(BOB), `status/${ALICE}`)));
  });

  test('someone not logged in cannot write anything', async () => {
    await assertFails(set(ref(asStranger(), `status/${ALICE}`), validStatus()));
  });

  test('an admin cannot write user status from the dashboard', async () => {
    await assertFails(set(ref(asAdmin(), `status/${ALICE}`), validStatus()));
  });

  test('a user cannot write the whole status list at once', async () => {
    await assertFails(set(ref(asUser(ALICE), 'status'), { [ALICE]: validStatus() }));
  });
});

describe('reading the status list', () => {
  beforeEach(async () => {
    await seed('status', { [ALICE]: validStatus(), [BOB]: validStatus({ state: 'away' }) });
  });

  test('an admin can read it', async () => {
    await assertSucceeds(get(ref(asAdmin(), 'status')));
  });

  test('an admin can read one user', async () => {
    await assertSucceeds(get(ref(asAdmin(), `status/${ALICE}`)));
  });

  test('a normal user cannot read it', async () => {
    await assertFails(get(ref(asUser(ALICE), 'status')));
  });

  test('a user cannot read another user', async () => {
    await assertFails(get(ref(asUser(ALICE), `status/${BOB}`)));
  });

  test('staff without the admin flag cannot read it', async () => {
    await assertFails(get(ref(asStaffWithoutClaim(), 'status')));
  });

  test('someone not logged in cannot read it', async () => {
    await assertFails(get(ref(asStranger(), 'status')));
  });
});

describe('the rest of the database stays closed', () => {
  test('nobody can write outside /status', async () => {
    await assertFails(set(ref(asUser(ALICE), `users/${ALICE}`), { name: 'x' }));
    await assertFails(set(ref(asAdmin(), 'anything'), 1));
  });

  test('admins cannot read outside /status', async () => {
    await assertFails(get(ref(asAdmin(), '/')));
  });
});

describe('bad data is rejected', () => {
  const write = data => set(ref(asUser(ALICE), `status/${ALICE}`), data);
  const without = key => {
    const s = validStatus();
    delete s[key];
    return s;
  };

  test('missing online', () => assertFails(write(without('online'))));
  test('missing state', () => assertFails(write(without('state'))));
  test('missing lastSeen', () => assertFails(write(without('lastSeen'))));
  test('online is not a boolean', () => assertFails(write(validStatus({ online: 'yes' }))));
  test('unknown state', () => assertFails(write(validStatus({ state: 'busy' }))));
  test('active while offline', () => assertFails(write(validStatus({ online: false, state: 'active' }))));
  test('screen name too long', () => assertFails(write(validStatus({ currentScreen: 'x'.repeat(81) }))));
  test('action too long', () => assertFails(write(validStatus({ currentAction: 'x'.repeat(41) }))));
  test('lastSeen far in the future', () => assertFails(write(validStatus({ lastSeen: Date.now() + 3600000 }))));

  test('personal details are not allowed in status', async () => {
    await assertFails(write(validStatus({ email: 'alice@example.com' })));
    await assertFails(write(validStatus({ name: 'Alice' })));
    await assertFails(write(validStatus({ phoneNumber: '+91 9000000000' })));
  });

  test('unknown device field', () =>
    assertFails(write(validStatus({ device: { platform: 'ios', model: 'iPhone 15', appVersion: '2.3.0', imei: '123' } }))));
  test('unknown platform', () =>
    assertFails(write(validStatus({ device: { platform: 'windows', model: 'x', appVersion: '1' } }))));

  test('latitude out of range', () =>
    assertFails(write(validStatus({ location: { lat: 91, lng: 78, updatedAt: Date.now() } }))));
  test('longitude out of range', () =>
    assertFails(write(validStatus({ location: { lat: 17, lng: 181, updatedAt: Date.now() } }))));
  test('location without updatedAt', () =>
    assertFails(write(validStatus({ location: { lat: 17, lng: 78 } }))));
  test('extra location field', () =>
    assertFails(write(validStatus({ location: { lat: 17, lng: 78, updatedAt: Date.now(), address: '1 Main St' } }))));
});
