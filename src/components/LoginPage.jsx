import { useState } from 'react';

export default function LoginPage({ source }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await source.signIn(email.trim(), password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="center">
      <form className="card narrow" onSubmit={submit}>
        <h1>Fracspace Live Users</h1>
        <p className="muted">Staff sign-in</p>
        <label>
          Email
          <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {source.name === 'mock' && (
          <p className="hint">
            Fake-data mode: any email works. Password <code>admin</code> signs in as an admin; anything else shows the
            access-denied screen.
          </p>
        )}
        {source.name === 'emulator' && (
          <p className="hint">
            Emulator mode: sign in with <code>admin@fracspace.test</code> (admin) or <code>staff@fracspace.test</code> (no
            admin flag). The test password is in <code>scripts/emulator-seed.mjs</code>.
          </p>
        )}
      </form>
    </div>
  );
}
