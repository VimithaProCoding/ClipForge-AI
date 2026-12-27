import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Home,
  Clapperboard,
  Settings,
  Infinity as InfinityIcon,
  ChevronRight,
  Menu,
  X,
  Search,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './AppLayout.css';

export type JobStatusFilter = 'all' | 'completed' | 'processing' | 'failed';

export const TopNavOnly: React.FC<{ onBrandClick?: () => void }> = ({ onBrandClick }) => {
  const navigate = useNavigate();

  return (
    <header className="cf-app-topbar">
      <button
        type="button"
        className="cf-brand cf-brand-btn"
        onClick={() => {
          if (onBrandClick) onBrandClick();
          else navigate('/');
        }}
      >
        <span className="cf-brand-main">ClipForge</span>
        <span className="cf-brand-ai">AI</span>
      </button>

      <div className="cf-credits-box" aria-label="Unlimited credits">
        <InfinityIcon size={18} strokeWidth={2} className="cf-credits-icon" />
        <span className="cf-credits-label">Credits</span>
      </div>
    </header>
  );
};

const STATUS_OPTIONS: Array<{
  value: Exclude<JobStatusFilter, 'all'>;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
}> = [
  { value: 'completed', label: 'Completed', icon: CheckCircle2 },
  { value: 'processing', label: 'Processing', icon: Loader2 },
  { value: 'failed', label: 'Failed', icon: AlertCircle },
];

const normalizeStatusFilter = (raw: string | null): JobStatusFilter => {
  if (raw === 'completed' || raw === 'processing' || raw === 'failed') {
    return raw;
  }
  return 'all';
};

const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const urlQuery = searchParams.get('q') ?? '';
  const urlStatus = normalizeStatusFilter(searchParams.get('status'));

  const isOnProjectsRoute = location.pathname === '/jobs/projects';
  const [searchText, setSearchText] = useState(isOnProjectsRoute ? urlQuery : '');
  const [activeStatus, setActiveStatus] = useState<JobStatusFilter>(
    isOnProjectsRoute ? urlStatus : 'all'
  );

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const displayName = user?.email?.split('@')[0] || 'Creator';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'C';

  const isHomeActive = location.pathname === '/jobs';
  const isProjectsActive =
    location.pathname.startsWith('/jobs/') && location.pathname !== '/jobs/new';
  const isSettingsActive = location.pathname.startsWith('/settings');

  useEffect(() => {
    setSidebarOpen(false);
    setDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname === '/jobs/projects') {
      setSearchText(urlQuery);
      setActiveStatus(urlStatus);
    }
  }, [location.pathname, urlQuery, urlStatus]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [dropdownOpen]);

  const pushProjectsFilter = (nextQ: string, nextStatus: JobStatusFilter) => {
    const params = new URLSearchParams();
    const trimmed = nextQ.trim();
    if (trimmed) params.set('q', trimmed);
    if (nextStatus !== 'all') params.set('status', nextStatus);

    const qs = params.toString();
    navigate(qs ? `/jobs/projects?${qs}` : '/jobs/projects', {
      replace: location.pathname === '/jobs/projects',
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchText(value);
    pushProjectsFilter(value, activeStatus);
  };

  const handleSelectStatus = (status: Exclude<JobStatusFilter, 'all'>) => {
    const nextStatus: JobStatusFilter = activeStatus === status ? 'all' : status;
    setActiveStatus(nextStatus);
    setDropdownOpen(false);
    pushProjectsFilter(searchText, nextStatus);
  };

  const handleClearSearch = () => {
    setSearchText('');
    setActiveStatus('all');
    setDropdownOpen(false);
    if (location.pathname === '/jobs/projects') {
      navigate('/jobs/projects', { replace: true });
    }
  };

  const handleLogout = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    await logout();
    navigate('/login', { replace: true });
  };

  const projectsNavTarget = (() => {
    const params = new URLSearchParams();
    if (searchText.trim()) params.set('q', searchText.trim());
    if (activeStatus !== 'all') params.set('status', activeStatus);
    const qs = params.toString();
    return qs ? `/jobs/projects?${qs}` : '/jobs/projects';
  })();

  return (
    <div className="cf-app-shell">
      {sidebarOpen && (
        <div
          className="cf-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`cf-app-sidebar ${sidebarOpen ? 'is-open' : ''}`}
        aria-label="Workspace navigation"
      >
        <div className="cf-sidebar-brand-row">
          <button
            type="button"
            className="cf-brand cf-brand-btn"
            onClick={() => navigate('/')}
          >
            <span className="cf-brand-main">ClipForge</span>
            <span className="cf-brand-ai">AI</span>
          </button>

          <button
            type="button"
            className="cf-sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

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
            onClick={() => navigate(projectsNavTarget)}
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

      <div className="cf-app-right">
        <header className="cf-workspace-topbar">
          <div className="cf-workspace-topbar-left">
            <button
              type="button"
              className="cf-mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} strokeWidth={2} />
            </button>

            <div className="cf-search-wrap" ref={searchBoxRef}>
              <div className={`cf-search-box ${dropdownOpen ? 'is-open' : ''}`}>
                <Search size={16} strokeWidth={2.1} className="cf-search-icon" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  className="cf-search-input"
                  value={searchText}
                  placeholder="Search"
                  aria-label="Search projects by ID"
                  onFocus={() => setDropdownOpen(true)}
                  onClick={() => setDropdownOpen(true)}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setDropdownOpen(false);
                      pushProjectsFilter(searchText, activeStatus);
                    }
                  }}
                />

                {activeStatus !== 'all' && (
                  <span className={`cf-search-filter-pill is-${activeStatus}`}>
                    {activeStatus}
                  </span>
                )}

                {(searchText || activeStatus !== 'all') && (
                  <button
                    type="button"
                    className="cf-search-clear-btn"
                    onClick={handleClearSearch}
                    aria-label="Clear search and filters"
                    title="Clear"
                  >
                    <X size={14} strokeWidth={2.2} />
                  </button>
                )}
              </div>

              {dropdownOpen && (
                <div className="cf-search-dropdown" role="listbox" aria-label="Filter projects by status">
                  <div className="cf-search-dropdown-title">Filter by status</div>
                  {STATUS_OPTIONS.map((opt) => {
                    // const Icon = opt.icon;
                    const selected = activeStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`cf-search-option is-${opt.value} ${selected ? 'is-selected' : ''}`}
                        onClick={() => handleSelectStatus(opt.value)}
                      >
                        {/* <Icon
                          size={15}
                          className={opt.value === 'processing' ? 'cf-spin-slow' : ''}
                        /> */}
                        <span>{opt.label}</span>
                        {/* {selected && <span className="cf-option-tag">Active</span>} */}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="cf-credits-box" aria-label="Unlimited credits">
            <InfinityIcon size={18} strokeWidth={2} className="cf-credits-icon" />
            <span className="cf-credits-label">Credits</span>
          </div>
        </header>

        <main className="cf-app-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;