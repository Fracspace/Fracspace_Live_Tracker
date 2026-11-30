import { timeAgo } from '../hooks/live.js';
import { actionLabel } from '../data/schema.js';

export const STATE_LABEL = { active: 'Active', away: 'Background', offline: 'Offline' };

export function StateDot({ state }) {
  return <span className={`dot ${state}`} title={STATE_LABEL[state]} aria-label={STATE_LABEL[state]} />;
}

export default function UserTable({ rows, details, now, loading, selected, onSelect }) {
  if (loading) return <p className="empty muted">Connecting to live data…</p>;
  if (!rows.length) return <p className="empty muted">No users match.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>User</th>
            <th>Phone</th>
            <th>Current screen</th>
            <th>Last action</th>
            <th>Last active</th>
            <th>Device</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(u => {
            const p = details.get(u.uid);
            return (
              <tr
                key={u.uid}
                className={selected === u.uid ? 'sel' : ''}
                onClick={() => onSelect(u.uid)}
                onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onSelect(u.uid)}
                tabIndex={0}
              >
                <td>
                  <div className="user-cell">
                    <StateDot state={u.state} />
                    <div>
                      <div className="name">{p === undefined ? 'Loading…' : p?.name || 'Unknown user'}</div>
                      <div className="sub">{p?.email || u.uid}</div>
                    </div>
                  </div>
                </td>
                <td className="nowrap">{p?.phoneNumber || '—'}</td>
                <td><code>{u.currentScreen}</code></td>
                <td>{actionLabel(u.currentAction)}</td>
                <td className="nowrap">{u.online && u.state === 'active' ? 'Now' : timeAgo(u.lastSeen, now)}</td>
                <td className="nowrap sub">
                  {u.device.platform ? `${u.device.platform === 'ios' ? 'iOS' : 'Android'} · ${u.device.model || ''}` : '—'}
                  {u.device.appVersion && <div>v{u.device.appVersion}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
