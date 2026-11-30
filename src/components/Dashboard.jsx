import { useMemo, useState } from 'react';
import { useLiveStatus, useUserDetails, useNow } from '../hooks/live.js';
import StatCards from './StatCards.jsx';
import UserTable from './UserTable.jsx';
import UserMap from './UserMap.jsx';
import ProfilePanel from './ProfilePanel.jsx';

export default function Dashboard({ source, session }) {
  const { users, loading, error } = useLiveStatus(source);
  const now = useNow(5000);
  const [show, setShow] = useState('online'); // 'online' | 'all'
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  // Details are fetched for every user in /status (batched, cached), so search
  // by name/email works across the whole list.
  const ids = useMemo(() => users.map(u => u.uid).sort(), [users]);
  const details = useUserDetails(source, ids);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter(u => show === 'all' || u.online)
      .filter(u => {
        if (!q) return true;
        const p = details.get(u.uid);
        return [p?.name, p?.email, p?.phoneNumber, u.currentScreen, u.uid, u.location?.city]
          .some(v => v && String(v).toLowerCase().includes(q));
      })
      .sort((a, b) => (b.online - a.online) || (b.lastSeen - a.lastSeen));
    // details.get reads a ref; re-run when the list or filters change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, show, query, details]);

  const selectedUser = selected ? users.find(u => u.uid === selected) : null;

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="live-dot" aria-hidden="true" />
          Fracspace Live Users
          {source.name === 'mock' && <span className="badge warn">Fake data</span>}
          {source.name === 'emulator' && <span className="badge warn">Emulator</span>}
        </div>
        <div className="who">
          <span className="muted">{session.email}</span>
          <button className="btn" onClick={() => source.signOut()}>Sign out</button>
        </div>
      </header>

      {error && <div className="banner error">{error}</div>}
      {details.error && <div className="banner warn">User details: {details.error}</div>}

      <StatCards users={users} loading={loading} />

      <section className="grid">
        <div className="card table-card">
          <div className="toolbar">
            <input
              className="search"
              type="search"
              placeholder="Search name, email, phone, screen, city"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            <div className="seg" role="group" aria-label="Show">
              <button className={show === 'online' ? 'on' : ''} onClick={() => setShow('online')}>Online</button>
              <button className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>All</button>
            </div>
          </div>
          <UserTable rows={rows} details={details} now={now} loading={loading} selected={selected} onSelect={setSelected} />
        </div>
        <div className="card map-card">
          <h2>Where users are</h2>
          <UserMap users={users} details={details} selected={selected} onSelect={setSelected} />
          <p className="hint">Only users who allowed location. Shows the last known position.</p>
        </div>
      </section>

      {selectedUser && (
        <ProfilePanel user={selectedUser} profile={details.get(selectedUser.uid)} now={now} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
