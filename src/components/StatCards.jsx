const PAYMENT_SCREENS = /pay|checkout|booknow|summary/i;

export default function StatCards({ users, loading }) {
  const online = users.filter(u => u.online);
  const stats = [
    { label: 'Online now', value: online.length, tone: 'good' },
    { label: 'Using the app', value: online.filter(u => u.state === 'active').length },
    { label: 'App in background', value: online.filter(u => u.state === 'away').length },
    { label: 'In booking or payment', value: online.filter(u => PAYMENT_SCREENS.test(u.currentScreen)).length },
    { label: 'Users tracked', value: users.length, quiet: true },
  ];
  return (
    <section className="stats" aria-live="polite">
      {stats.map(s => (
        <div key={s.label} className={`card stat ${s.tone || ''} ${s.quiet ? 'quiet' : ''}`}>
          <div className="stat-value">{loading ? '–' : s.value}</div>
          <div className="stat-label">{s.label}</div>
        </div>
      ))}
    </section>
  );
}
