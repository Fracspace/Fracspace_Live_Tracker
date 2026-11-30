import { useEffect, useState } from 'react';
import { loadSource } from './data/index.js';
import LoginPage from './components/LoginPage.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const [source, setSource] = useState(null);
  const [session, setSession] = useState(undefined); // undefined = still checking

  useEffect(() => {
    let unsub = () => {};
    let alive = true;
    loadSource().then(src => {
      if (!alive) return;
      setSource(src);
      unsub = src.onAuthChange(setSession);
    });
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  if (!source || session === undefined) return <div className="center muted">Loading…</div>;
  if (!session) return <LoginPage source={source} />;
  if (!session.isAdmin) {
    return (
      <div className="center">
        <div className="card narrow">
          <h1>Access denied</h1>
          <p className="muted">
            {session.email} is signed in but is not an admin. Ask the backend team to give this account the admin flag.
          </p>
          <button className="btn" onClick={() => source.signOut()}>Sign out</button>
        </div>
      </div>
    );
  }
  return <Dashboard source={source} session={session} />;
}
