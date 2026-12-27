import React from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './PublicLayout.css';

const PublicLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="cf-public-shell">
      <header className="cf-nav">
        <Link to="/" className="cf-brand">
          <span className="cf-brand-main">ClipForge</span>
          <span className="cf-brand-ai">AI</span>
        </Link>

        <nav className="cf-nav-actions" aria-label="Primary navigation">
          {user ? (
            <>
              <Link to="/jobs" className="cf-btn-login">
                Dashboard
              </Link>
              <button
                type="button"
                className="cf-btn-signup"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="cf-btn-login">
                Login
              </Link>
              <Link to="/register" className="cf-btn-signup">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="cf-public-main">
        <Outlet />
      </main>

      <footer className="cf-footer">
        <div className="cf-footer-inner">
          <div className="cf-footer-top">
            <div className="cf-footer-brand-col">
              <div className="cf-footer-logo">ClipForge AI</div>
              <p className="cf-footer-tagline">
                Upload-first video-to-reel studio powered by Groq AI.
              </p>
              <a
                href="mailto:hmvimithavimitha@gmail.com"
                className="cf-footer-email"
              >
                hmvimithavimitha@gmail.com
              </a>
            </div>

            <div className="cf-footer-links-grid">
              <div className="cf-footer-col">
                <h4 className="cf-footer-heading">Product</h4>
                <Link to="/#features" className="cf-footer-link">
                  ClipForge Clipping
                </Link>
                <Link to="/#features" className="cf-footer-link">
                  ClipForge Agent
                </Link>
                <Link to="/jobs/new" className="cf-footer-link">
                  New Project
                </Link>
              </div>

              <div className="cf-footer-col">
                <h4 className="cf-footer-heading">Company</h4>
                <Link to="/" className="cf-footer-link">
                  About
                </Link>
                <a
                  href="mailto:hmvimithavimitha@gmail.com"
                  className="cf-footer-link"
                >
                  Contact
                </a>
                <Link to="/jobs" className="cf-footer-link">
                  My Jobs
                </Link>
              </div>

              <div className="cf-footer-col">
                <h4 className="cf-footer-heading">Legal</h4>
                <a href="#privacy" className="cf-footer-link">
                  Privacy Policy
                </a>
                <a href="#terms" className="cf-footer-link">
                  Terms of Service
                </a>
                <a href="#cookies" className="cf-footer-link">
                  Cookie Policy
                </a>
              </div>
            </div>
          </div>

          <div className="cf-footer-bottom">
            <p className="cf-footer-copyright">
              © 2026 ClipForge AI. All rights reserved.
            </p>
            <div className="cf-footer-meta">
              <span className="cf-footer-version">Version 1.3.1</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;