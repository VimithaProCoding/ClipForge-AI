import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Clapperboard,
  Settings,
  Infinity as InfinityIcon,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './AppLayout.css';

export const TopNavOnly: React.FC<{ onBrandClick?: () => void }> = ({ onBrandClick }) => {
  const navigate = useNavigate();

  return (
    <header className="cf-app-topbar">
      <button
        type="button"
        className="cf-brand cf-brand-btn"
        onClick={() => {
            navigate('/')
        //   if (onBrandClick) onBrandClick();
        //   else navigate('/jobs');
        }}
      >
        <span className="cf-brand-main">ClipForge</span>
        <span className="cf-brand-ai">AI</span>
      </button>

      <div className="cf-credits-box" aria-label="Unlimited credits">
        <InfinityIcon size={14} strokeWidth={2} className="cf-credits-icon" />
        <span className="cf-credits-label">Credits</span>
      </div>
    </header>
  );
};

const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const displayName = user?.email?.split('@')[0] || 'Creator';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'C';

  const isHomeActive = location.pathname === '/jobs';
  const isProjectsActive =
    location.pathname.startsWith('/jobs/') && location.pathname !== '/jobs/new';
  const isSettingsActive = location.pathname.startsWith('/settings');

  const handleLogout = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="cf-app-shell">
      <TopNavOnly onBrandClick={() => navigate('/jobs')} />

      <div className="cf-app-body">
        <aside className="cf-app-sidebar" aria-label="Workspace navigation">
          <div className="cf-profile-block">
            <div className="cf-avatar-square" aria-hidden="true">
              {initial}
            </div>
            <div className="cf-profile-meta">
              <div className="cf-profile-name" title={user?.email || displayName}>
                {displayName}
              </div>
              <a href="#logout" className="cf-logout-link" onClick={handleLogout}>
                Logout
              </a>
            </div>
            <ChevronRight
              size={16}
              strokeWidth={2}
              className="cf-profile-chevron"
              aria-hidden="true"
            />
          </div>

          <nav className="cf-nav-list">
            <button
              type="button"
              className={`cf-nav-item ${isHomeActive ? 'is-active' : ''}`}
              onClick={() => navigate('/jobs')}
            >
              <Home size={18} strokeWidth={2} />
              <span>Home</span>
            </button>

            <button
              type="button"
              className={`cf-nav-item ${isProjectsActive ? 'is-active' : ''}`}
              onClick={() => navigate('/jobs/projects')}
            >
              <Clapperboard size={18} strokeWidth={2} />
              <span>Projects</span>
            </button>
          </nav>

          <div className="cf-sidebar-footer">
            <button
              type="button"
              className={`cf-nav-item ${isSettingsActive ? 'is-active' : ''}`}
              onClick={() => navigate('/settings')}
            >
              <Settings size={18} strokeWidth={2} />
              <span>Settings</span>
            </button>
          </div>
        </aside>

        <main className="cf-app-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;