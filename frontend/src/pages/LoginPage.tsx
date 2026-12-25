import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLiquidDyeBackground from '../styles/AuthLiquidDyeBackground';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import './AuthPages.css';

interface LocationState {
  from?: string;
}

const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = (location.state as LocationState | null)?.from || '/jobs';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      if (rememberMe) {
        localStorage.setItem('cf_last_email', email.trim());
      } else {
        localStorage.removeItem('cf_last_email');
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to log in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cf-auth-page cf-page-login">
      <Link to="/" className="cf-back-btn" aria-label="Back to home">
            <span className="cf-back-btn-arrow" aria-hidden="true">←</span>
            <span>Home</span>
      </Link>

      <div className="cf-bg-layer">
        <AuthLiquidDyeBackground />
        <div className="cf-visual-overlay" />
      </div>

      <div className="cf-sliding-panel cf-panel-login-expand-settle" aria-hidden="true" />

      <div className="cf-auth-form-side">
        <div className="cf-form-card">
          <div className="cf-form-header cf-anim-fade-up cf-delay-form-1">
            <h2>Welcome Back</h2>
            <p>Log in to continue to ClipForge AI</p>
          </div>

          <form onSubmit={handleSubmit} className="cf-form">
            <div className="cf-field cf-anim-fade-up cf-delay-form-2">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="cf-field cf-anim-fade-up cf-delay-form-3">
              <label htmlFor="login-password">Password</label>
              <div className="cf-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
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

            <div className="cf-row-between cf-anim-fade-up cf-delay-form-4">
              <label className="cf-checkbox-row">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <Link to="/register" className="cf-forgot-link">
                Need an account?
              </Link>
            </div>

            {error && <div className="cf-error-msg">{error}</div>}

            <button
              type="submit"
              className="cf-submit-btn cf-anim-fade-up cf-delay-form-5"
              disabled={submitting}
            >
              {submitting ? 'Logging in...' : 'Log In'}
            </button>
          </form>

          <p className="cf-switch-text cf-anim-fade-up cf-delay-form-6">
            Don&apos;t have an account? <Link to="/register">Sign up</Link>
          </p>
        </div>
      </div>

      <div className="cf-auth-visual">
        <div className="cf-visual-content">
          <Link to="/" className="cf-brand-row cf-brand-link cf-anim-from-right cf-delay-text-1">
            <span className="cf-brand-main">ClipForge</span>
            <span className="cf-brand-ai">AI</span>
          </Link>
          <h1 className="cf-visual-title cf-anim-from-right cf-delay-text-2">
            Welcome back <br />
            <span className="cf-gradient-text">Creator</span>
          </h1>
          <p className="cf-visual-subtitle cf-anim-from-right cf-delay-text-3">
            Pick up right where you left off. Your clips, edits, and projects are waiting for you.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;