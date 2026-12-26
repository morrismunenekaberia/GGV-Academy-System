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
    <main className="login-wrap">
      <div className="login-hero">
        <div
          aria-hidden="true"
          style={{
            width: 54,
            height: 54,
            borderRadius: 12,
            background: '#ffffff',
            color: '#0f2557',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <School size={28} />
        </div>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>GGV Academy</h1>
          <p style={{ color: '#c8d6ee', fontSize: 13.5, marginTop: 2 }}>
            Live Pitch Demo · Synthetic Data Only · Multi-Device Ready
          </p>
        </div>
      </div>

      <div className="notice notice-info">
        <span>
          <strong>Multi-session on 1 laptop:</strong> Auth is stored per browser tab (<code>sessionStorage</code>), so
          open Headteacher, Deputy Head, Teacher &amp; Parent in separate tabs simultaneously.
        </span>
      </div>

      {error && <div className="notice notice-error">{error}</div>}

      <section className="card">
        <div className="card-head">
          <div>
            <h2>One-click demo sign-in</h2>
            <p className="muted">Password for all accounts: <code>demo1234</code></p>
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
              <span style={{ fontSize: 11, opacity: 0.75 }}>{acc.email}</span>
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
  );
}
