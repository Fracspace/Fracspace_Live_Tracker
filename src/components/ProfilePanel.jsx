import { useEffect } from 'react';
import { timeAgo } from '../hooks/live.js';
import { actionLabel } from '../data/schema.js';
import { STATE_LABEL, StateDot } from './UserTable.jsx';

const KYC = { verified: 'Verified', pending: 'Pending', not_started: 'Not started' };

export default function ProfilePanel({ user, profile, now, onClose }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const p = profile || {};
  const rows = [
    ['Email', p.email],
    ['Phone', p.phoneNumber],
    ['KYC', KYC[p.kycStatus] || p.kycStatus],
    ['Owner', p.verification === undefined ? null : p.verification ? 'Yes' : 'No'],
    ['Joined', p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : null],
    ['User id', user.uid],
  ];
  const live = [
    ['Status', <span key="s"><StateDot state={user.state} /> {STATE_LABEL[user.state]}</span>],
    ['Screen', <code key="c">{user.currentScreen}</code>],
    ['Last action', actionLabel(user.currentAction)],
    ['Last active', user.online && user.state === 'active' ? 'Now' : timeAgo(user.lastSeen, now)],
    ['Device', [user.device.platform === 'ios' ? 'iOS' : user.device.platform === 'android' ? 'Android' : null, user.device.model].filter(Boolean).join(' · ') || null],
    ['App version', user.device.appVersion],
    ['Location', user.location ? `${user.location.city || ''} (${user.location.lat.toFixed(3)}, ${user.location.lng.toFixed(3)})`.trim() : 'Not shared'],
  ];

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="panel" role="dialog" aria-label="User profile">
        <div className="panel-head">
          <div>
            <h2>{profile === undefined ? 'Loading…' : p.name || 'Unknown user'}</h2>
            <div className="sub">{STATE_LABEL[user.state]}</div>
          </div>
          <button className="btn" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <h3>Live</h3>
        <dl>{live.map(([k, v]) => <Row key={k} k={k} v={v} />)}</dl>

        <h3>Profile</h3>
        <dl>{rows.map(([k, v]) => <Row key={k} k={k} v={v} />)}</dl>

        <p className="hint">
          Bookings, properties and wallet will show here once the full-profile API (backend Requirement 4) exists.
        </p>
      </aside>
    </>
  );
}

function Row({ k, v }) {
  return (
    <div className="dl-row">
      <dt>{k}</dt>
      <dd>{v ?? '—'}</dd>
    </div>
  );
}
