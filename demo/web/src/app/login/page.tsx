'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, School } from 'lucide-react';
import {
  apiFetch,
  DEMO_ACCOUNTS,
  DemoUser,
  setActiveRole,
  setToken,
} from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('head@demo.ggv');
  const [password, setPassword] = useState('demo1234');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function doLogin(targetEmail: string, targetPassword: string) {
    setError(null);
    setBusy(targetEmail);
    try {
      const data = await apiFetch<{ token: string; user: DemoUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      setToken(data.token);
      setActiveRole(data.user.roles[0] ?? 'parent');
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <School size={22} />
            <div>
              <strong>GGV Academy</strong>
              <small>Live Pitch Demo · Synthetic Data Only</small>
            </div>
          </div>
        </div>
      </header>

      <main className="container" style={{ maxWidth: 820 }}>
        <div className="notice notice-info">
          <span>
            <strong>Multi-session tip:</strong> Auth is stored per tab (<code>sessionStorage</code>), so you can open
            Headteacher, Deputy Head, Teacher &amp; Governor in separate tabs on one laptop.
          </span>
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        <section className="card">
          <div className="card-head">
            <div>
              <h2>One-click demo sign-in</h2>
              <p className="muted">All demo accounts use password <code>demo1234</code>.</p>
            </div>
          </div>
          <div className="login-grid">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="role-btn"
                style={{ borderTopColor: acc.accent }}
                disabled={busy !== null}
                onClick={() => doLogin(acc.email, 'demo1234')}
              >
                <strong>{acc.label}</strong>
                <span>{acc.note}</span>
                <span style={{ fontSize: 11, opacity: 0.8 }}>{acc.email}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Manual sign-in</h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(email, password);
            }}
            style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
          >
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              style={{ flex: '1 1 200px' }}
            />
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              style={{ flex: '1 1 160px' }}
            />
            <button type="submit" className="btn btn-primary" disabled={busy !== null}>
              <LogIn size={15} /> {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </section>
      </main>
    </>
  );
}
