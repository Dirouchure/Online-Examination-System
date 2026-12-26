import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/client';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function requestCode(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await authApi.requestPasswordReset({ email: email.trim() });
      setStep('code');
      setSuccess('If an account exists for that email, a reset code was sent.');
    } catch (err) {
      setError(err.message || 'Could not send reset code.');
    } finally {
      setSubmitting(false);
    }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await authApi.resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      setSuccess(result.message || 'Password reset successfully.');
      setStep('done');
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-scene reference-login-scene">
      <main className="reference-login-card auth-page-card auth-login-card forgot-password-card">
        <h1>Reset Password</h1>
        {error && <div className="alert-error">{error}</div>}
        {success && <div className="alert-success">{success}</div>}

        {step === 'email' && (
          <form onSubmit={requestCode}>
            <div className="reference-field">
              <label htmlFor="reset-email">Email</label>
              <div className="reference-input-wrap">
                <input
                  id="reset-email"
                  type="email"
                  placeholder="Enter your account email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <button className="reference-login-button" type="submit" disabled={submitting}>
              {submitting ? 'Sending...' : 'Send reset code'}
            </button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={resetPassword}>
            <div className="reference-field">
              <label htmlFor="reset-code">Email code</label>
              <div className="reference-input-wrap">
                <input
                  id="reset-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                />
              </div>
            </div>
            <div className="reference-field">
              <label htmlFor="reset-new-password">New password</label>
              <div className="reference-input-wrap">
                <input
                  id="reset-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="reference-field">
              <label htmlFor="reset-confirm-password">Confirm password</label>
              <div className="reference-input-wrap">
                <input
                  id="reset-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <button className="reference-login-button" type="submit" disabled={submitting}>
              {submitting ? 'Resetting...' : 'Reset password'}
            </button>
            <button type="button" className="reference-forgot-link" onClick={() => setStep('email')}>
              Change email / resend
            </button>
          </form>
        )}

        {step === 'done' && (
          <Link className="reference-login-button forgot-password-login" to="/login">
            Back to login
          </Link>
        )}

        {step !== 'done' && (
          <Link className="reference-forgot-link" to="/login">
            Back to login
          </Link>
        )}
      </main>
    </div>
  );
}
