import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLiquidDyeBackground from '../styles/AuthLiquidDyeBackground';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import './AuthPages.css';

interface LocationState {
  from?: string;
}

const RegisterPage: React.FC = () => {
  const { register, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = (location.state as LocationState | null)?.from || '/jobs';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.trim();

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreeTerms) {
      setError('Please agree to the Terms & Privacy Policy.');
      return;
    }

    setSubmitting(true);
    try {
      await register(normalizedEmail, password);

      // Register hari giyama auto login call karanawa
      try {
        await login(normalizedEmail, password);
        navigate(redirectTo, { replace: true });
      } catch {
        // Account haduna, habai auto-login fail unoth login page ekata yawanaawa (prefill nathuwa)
        navigate('/login', { replace: true, state: { from: redirectTo } });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to create account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cf-auth-page cf-page-register">
      <Link to="/" className="cf-back-btn" aria-label="Back to home">
        <span className="cf-back-btn-arrow" aria-hidden="true">←</span>
        <span>Home</span>
      </Link>

      <div className="cf-bg-layer">
        <AuthLiquidDyeBackground />
        <div className="cf-visual-overlay" />
      </div>

      <div className="cf-sliding-panel cf-panel-reg-expand-settle" aria-hidden="true" />

      <div className="cf-auth-visual">
        <div className="cf-visual-content">
          <Link to="/" className="cf-brand-row cf-brand-link cf-anim-from-left cf-delay-text-1">
            <span className="cf-brand-main">ClipForge</span>
            <span className="cf-brand-ai">AI</span>
          </Link>
          <h1 className="cf-visual-title cf-anim-from-left cf-delay-text-2">
            Create your <br />
            <span className="cf-gradient-text">Free Account</span>
          </h1>
          <p className="cf-visual-subtitle cf-anim-from-left cf-delay-text-3">
            Share your artwork, edit clips, and bring your creative projects to life in one place.
          </p>
        </div>
      </div>

      <div className="cf-auth-form-side">
        <div className="cf-form-card">
          <div className="cf-form-header cf-anim-fade-up cf-delay-form-1">
            <h2>Sign Up</h2>
            <p>Start creating with ClipForge AI today</p>
          </div>

          <form onSubmit={handleSubmit} className="cf-form">
            <div className="cf-field cf-anim-fade-up cf-delay-form-2">
              <label htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="cf-field cf-anim-fade-up cf-delay-form-3">
              <label htmlFor="reg-password">Password</label>
              <div className="cf-input-wrap">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create a strong password (8+ chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="cf-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="cf-field cf-anim-fade-up cf-delay-form-4">
              <label htmlFor="reg-confirm">Confirm Password</label>
              <div className="cf-input-wrap">
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="cf-eye-btn"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label="Toggle confirm password visibility"
                >
                  {showConfirm ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <label className="cf-checkbox-row cf-anim-fade-up cf-delay-form-5">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
              />
              <span>
                I agree to the <a href="#terms">Terms &amp; Conditions</a> and{' '}
                <a href="#privacy">Privacy Policy</a>
              </span>
            </label>

            {error && <div className="cf-error-msg">{error}</div>}

            <button
              type="submit"
              className="cf-submit-btn cf-anim-fade-up cf-delay-form-5"
              disabled={submitting}
            >
              {submitting ? 'Creating account & logging in...' : 'Create Account'}
            </button>
          </form>

          <p className="cf-switch-text cf-anim-fade-up cf-delay-form-6">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;