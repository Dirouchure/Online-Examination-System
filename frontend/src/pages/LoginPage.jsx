import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const REMEMBER_EMAIL_KEY = 'cloudexam_remembered_email';
const REMEMBER_ME_KEY = 'cloudexam_remember_me';
const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@exam.edu', password: 'Password123!' },
  { label: 'Instructor', email: 'instructor@exam.edu', password: 'Password123!' },
  { label: 'Student', email: 'student@exam.edu', password: 'Password123!' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBER_EMAIL_KEY) || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(
    () => localStorage.getItem(REMEMBER_ME_KEY) === 'true',
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoAccount, setDemoAccount] = useState('');
  const [serviceStatus, setServiceStatus] = useState('checking');

  useEffect(() => {
    let active = true;
    const apiBaseUrl = (
      import.meta.env.VITE_API_URL || 'http://localhost:4000'
    ).replace(/\/$/, '');

    Promise.allSettled([
      fetch(`${apiBaseUrl}/health/dynamodb`),
      fetch(`${apiBaseUrl}/health/s3`),
    ]).then((results) => {
      if (!active) return;
      setServiceStatus(
        results.every((result) => result.status === 'fulfilled' && result.value.ok)
          ? 'online'
          : 'degraded',
      );
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
        localStorage.setItem(REMEMBER_ME_KEY, 'true');
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
        localStorage.removeItem(REMEMBER_ME_KEY);
      }
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-scene reference-login-scene">
      <main className="reference-login-card auth-page-card auth-login-card">
        <h1>Welcome Back</h1>
        <div className={`login-service-status ${serviceStatus}`} role="status">
          <span aria-hidden="true" />
          {serviceStatus === 'checking'
            ? 'Checking services'
            : serviceStatus === 'online'
              ? 'Services online'
              : 'Some services unavailable'}
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="reference-field demo-account-field">
            <label htmlFor="demo-account">Demo account</label>
            <select
              id="demo-account"
              value={demoAccount}
              onChange={(event) => {
                const account = DEMO_ACCOUNTS.find((item) => item.email === event.target.value);
                setDemoAccount(event.target.value);
                if (account) {
                  setEmail(account.email);
                  setPassword(account.password);
                }
              }}
            >
              <option value="">Choose a demo account</option>
              {DEMO_ACCOUNTS.map((account) => (
                <option key={account.email} value={account.email}>
                  {account.label} — {account.email}
                </option>
              ))}
            </select>
          </div>

          <div className="reference-field">
            <label htmlFor="email">Email</label>
            <div className="reference-input-wrap">
              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="reference-field">
            <label htmlFor="password">Password</label>
            <div className="reference-input-wrap reference-password-wrap">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="pwd-toggle-btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.86 21.86 0 0 1 5.06-6.94" />
                    <path d="M1 1l22 22" />
                  </svg>
                ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <label className="remember-me">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span>Remember me</span>
          </label>

          <button className="reference-login-button" type="submit" disabled={submitting}>
            {submitting && <span className="btn-spinner" />}
            <span>{submitting ? 'Signing in...' : 'Login'}</span>
          </button>
        </form>

        <button
          type="button"
          className="reference-forgot-link"
          onClick={() => navigate('/forgot-password')}
        >
          Forgot Password?
        </button>
        <p className="reference-create-account">
          Need an account? <Link to="/register">Create account</Link>
        </p>
      </main>
    </div>
  );
}
