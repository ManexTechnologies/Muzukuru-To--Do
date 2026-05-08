import React, { useEffect, useMemo, useState } from 'react';
import './styles.css';

type AuthState = {
  token: string | null;
  username: string | null;
};

type ApiProtectedResponse = {
  message: string;
  username: string;
};

function getStoredToken(): string | null {
  const t = window.localStorage.getItem('token');
  return t && t.trim().length > 0 ? t : null;
}

async function fetchProtected(token: string): Promise<ApiProtectedResponse> {
  const res = await fetch('http://127.0.0.1:8000/protected', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('unauthorized');
    }
    throw new Error(`request_failed_${res.status}`);
  }

  return (await res.json()) as ApiProtectedResponse;
}

export default function App() {
  const [auth, setAuth] = useState<AuthState>({
    token: null,
    username: null,
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const apiBase = useMemo(() => 'http://127.0.0.1:8000', []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    setAuth((prev) => ({ ...prev, token }));
  }, []);

  useEffect(() => {
    const run = async () => {
      if (!auth.token) return;

      setLoading(true);
      setError(null);
      try {
        const data = await fetchProtected(auth.token);
        setAuth({ token: auth.token, username: data.username });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'unknown';
        if (msg === 'unauthorized') {
          window.localStorage.removeItem('token');
          setAuth({ token: null, username: null });
          setError('Please log in again.');
        } else {
          setError('Failed to load protected page.');
        }
      } finally {
        setLoading(false);
      }
    };

    void run();
  }, [auth.token]);

  const onLogout = () => {
    window.localStorage.removeItem('token');
    setAuth({ token: null, username: null });
    setError(null);
  };

  if (!auth.token) {
    return (
      <div className="page">
        <div className="card">
          <h1>Muzukuru To-Do</h1>
          <p className="muted">Register or log in to access the protected route.</p>
          {error ? <div className="error">{error}</div> : null}
          <AuthForms apiBase={apiBase} onAuth={(token, username) => setAuth({ token, username })} onError={(m) => setError(m)} />
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card">
        <div className="rowBetween">
          <h1>Protected</h1>
          <button className="btn" onClick={onLogout} disabled={loading}>
            Logout
          </button>
        </div>

        {loading ? (
          <div className="spinner" aria-label="loading" />
        ) : (
          <>
            {error ? <div className="error">{error}</div> : null}
            <p>
              {auth.username ? (
                <span>
                  <strong>{auth.username}</strong>, you are authenticated.
                </span>
              ) : (
                <span>You are authenticated.</span>
              )}
            </p>
            <p className="muted">This is a protected route verified by the backend using Bearer tokens.</p>
          </>
        )}
      </div>
    </div>
  );
}

type AuthFormsProps = {
  apiBase: string;
  onAuth: (token: string, username: string) => void;
  onError: (message: string) => void;
};

function AuthForms({ apiBase, onAuth, onError }: AuthFormsProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onError('');

    const trimmed = username.trim();
    if (!trimmed || !password) {
      setLocalError('Username and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${apiBase}/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmed, password }),
      });

      const data = (await res.json().catch(() => null)) as unknown;

      if (!res.ok) {
        const detail =
          data && typeof data === 'object' && 'detail' in data && typeof (data as any).detail === 'string'
            ? ((data as any).detail as string)
            : null;

        if (mode === 'login' && res.status === 401) {
          setLocalError('Invalid credentials');
          onError('Invalid credentials');
          return;
        }

        setLocalError(detail ?? 'Request failed');
        onError(detail ?? 'Request failed');
        return;
      }

      const token =
        data && typeof data === 'object' && 'access_token' in data && typeof (data as any).access_token === 'string'
          ? ((data as any).access_token as string)
          : null;

      if (!token) {
        setLocalError('No token received');
        onError('No token received');
        return;
      }

      window.localStorage.setItem('token', token);
      onAuth(token, trimmed);
    } catch {
      setLocalError('Network error');
      onError('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="tabs">
        <button className={mode === 'register' ? 'tab active' : 'tab'} type="button" onClick={() => setMode('register')}>
          Register
        </button>
        <button className={mode === 'login' ? 'tab active' : 'tab'} type="button" onClick={() => setMode('login')}>
          Login
        </button>
      </div>

      <form className="form" onSubmit={submit}>
        <label className="label">
          Username
          <input className="input" value={username} onChange={(ev) => setUsername(ev.target.value)} autoComplete="username" />
        </label>

        <label className="label">
          Password
          <input className="input" type="password" value={password} onChange={(ev) => setPassword(ev.target.value)} autoComplete="current-password" />
        </label>

        <button className="btnPrimary" type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Log in'}
        </button>

        {localError ? <div className="error" role="alert">{localError}</div> : null}
      </form>
    </div>
  );
}

