# Fracspace Live Users (admin dashboard)

Internal dashboard that shows which app users are online right now, the screen they're on, their last action, where they are (if they allowed location) and their profile.

It runs on **fake data** until the app and backend pieces are ready. Switching to real data is a config change.

## Run it

```bash
npm install
npm run dev        # http://localhost:5174
```

In fake-data mode, any email works. Password `admin` signs in as an admin. Any other password shows the access-denied screen.

## Switch to real data

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_DATA_SOURCE=firebase` and fill in the Firebase web-app config and `VITE_API_BASE`.
3. This needs:
   - the Realtime Database to exist, with its rules deployed
   - staff accounts with `admin: true` (backend Requirement 2)
   - `POST /api/admin/users/lookup` (backend Requirement 3)
   - the app writing `/status/{userId}`

## Security rules

`database.rules.json` protects the Realtime Database:

- A signed-in user can write **only** `/status/{their own id}`. That includes deleting it on logout and setting an `onDisconnect`.
- Only accounts with the custom claim `admin: true` can read `/status`. Users can't read anything, including their own entry.
- Everything outside `/status` is closed to everyone.
- Each status entry must match `src/data/schema.js`: required fields, allowed values, length limits and valid coordinates. Any other field is rejected, so names, emails or phones can never be stored there.

Test them against the local emulator (needs Java 11+; nothing touches the real project):

```bash
npm run test:rules
```

Deploy them once the Realtime Database has been created in the console. This needs `npx firebase login` with an account that can edit `fracspace-a1097`:

```bash
npm run deploy:rules
```

## How it's put together

| File | What |
| --- | --- |
| `src/data/schema.js` | The `/status/{userId}` record format. The app must write exactly this. |
| `src/data/mock.js` | 60 fake users whose status changes every 1.5 s |
| `src/data/firebase.js` | Real source: Firebase Auth, Realtime Database and the backend lookup API |
| `src/data/index.js` | Chooses the source from `VITE_DATA_SOURCE` |
| `src/hooks/live.js` | Live status subscription; batched, cached user-details lookup |
| `src/components/*` | Login, stat cards, table, map (Leaflet + OpenStreetMap), profile panel |
| `database.rules.json` | Realtime Database security rules |
| `tests/database.rules.test.js` | 38 rule tests run against the emulator |

Names, emails and phone numbers are never stored in Firebase. They come from the backend by user id.
