import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotificationApi } from '../services/api';
import NotificationsDrawer from './NotificationsDrawer';
import FloatingGeminiChatbot from './GeminiChatbot';

export default function AppShell({ children, savedCount = null, oppCount = null }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) return;
    NotificationApi.unreadCount()
      .then((c) => setUnreadCount(c))
      .catch(() => { });
  }, [isAuthenticated]);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 768) {
      setSidebarOpen((o) => !o);
    } else {
      setSidebarCollapsed((c) => !c);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = user?.full_name || user?.name || 'Researcher';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?';

  const isSavedView =
    location.pathname === '/opportunities' &&
    new URLSearchParams(location.search).get('filter') === 'saved';
  const isSettingsView =
    location.pathname === '/profile' && location.hash === '#settings';

  return (
    <>
      <nav className="navbar app-navbar">
        <div className="navbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <button
              onClick={handleToggleSidebar}
              style={{
                background: 'var(--bg-pale)',
                border: '1px solid var(--border)',
                color: 'var(--navy)',
                cursor: 'pointer',
                fontSize: '1.1rem',
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                flexShrink: 0,
              }}
              aria-label="Toggle navigation menu"
            >
              ☰
            </button>
            <Link to="/" className="navbar-brand">
              <div className="brand-icon">🔬</div>
              <span>
                ResearchFund <strong>AI</strong>
              </span>
            </Link>
          </div>

          <div className="app-nav-links">
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/opportunities"
              className={() =>
                `nav-link ${location.pathname === '/opportunities' && !isSavedView ? 'active' : ''}`
              }
            >
              Opportunities
            </NavLink>
            <NavLink
              to="/proposals"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Proposals
            </NavLink>
            <NavLink
              to="/publications"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Publications
            </NavLink>
            <NavLink
              to="/profile"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Profile
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                Admin
              </NavLink>
            )}
          </div>

          <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link to="/opportunities" className="btn btn-outline-white btn-sm nav-find-btn">
              🔍 Find Funding
            </Link>

            {isAuthenticated && (
              <>
                <div style={{ position: 'relative', display: 'inline-flex' }}>
                  <button
                    onClick={() => setNotifOpen((v) => !v)}
                    style={{
                      background: 'var(--bg-pale)',
                      border: '1px solid var(--border)',
                      color: 'var(--navy)',
                      cursor: 'pointer',
                      fontSize: '1.05rem',
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                    }}
                    title="Notifications"
                  >
                    🔔
                  </button>
                  {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
                </div>

                <Link
                  to="/profile"
                  style={{
                    color: 'var(--navy)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    textDecoration: 'none',
                  }}
                >
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg,var(--blue),var(--navy))',
                      color: 'var(--white)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '.78rem',
                      fontWeight: 700,
                    }}
                  >
                    {initials}
                  </span>
                  <span className="nav-user-name" style={{ fontSize: '.88rem', fontWeight: 600 }}>
                    {displayName.split(' ')[0]}
                  </span>
                </Link>

                <button onClick={handleLogout} className="btn btn-outline-white btn-sm">
                  Logout
                </button>
              </>
            )}

            {!isAuthenticated && (
              <Link to="/login" className="btn btn-primary btn-sm">
                Login
              </Link>
            )}
          </div>
        </div>
      </nav>

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        onUnreadChange={setUnreadCount}
      />

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            top: '64px',
            background: 'rgba(0,0,0,.35)',
            zIndex: 850,
          }}
        />
      )}

      <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-menu">
            <div className="sidebar-section-label">Main Menu</div>
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">🏠</span> Dashboard
            </NavLink>
            <Link
              to="/opportunities"
              className={`sidebar-link ${location.pathname === '/opportunities' && !isSavedView ? 'active' : ''
                }`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">🔍</span> Opportunities
              {oppCount !== null && <span className="badge badge-blue">{oppCount}</span>}
            </Link>
            <NavLink
              to="/proposals"
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">📄</span> My Proposals
            </NavLink>
            <NavLink
              to="/publications"
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">📚</span> My Publications
            </NavLink>
            <Link
              to="/profile"
              className={`sidebar-link ${location.pathname === '/profile' && !isSettingsView ? 'active' : ''
                }`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">👤</span> My Profile
            </Link>

            <div className="sidebar-section-label">Saved</div>
            <Link
              to="/opportunities?filter=saved"
              className={`sidebar-link ${isSavedView ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">🔖</span> Saved
              {savedCount !== null && <span className="badge badge-blue">{savedCount}</span>}
            </Link>

            {user?.role === 'admin' && (
              <>
                <div className="sidebar-section-label">Admin</div>
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <span className="link-icon">🛡️</span> Admin Panel
                </NavLink>
              </>
            )}

            <div className="sidebar-section-label">Account</div>
            <Link
              to="/profile#settings"
              className={`sidebar-link ${isSettingsView ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="link-icon">⚙️</span> Settings
            </Link>
            {isAuthenticated ? (
              <button className="sidebar-link" onClick={handleLogout}>
                <span className="link-icon">🚪</span> Logout
              </button>
            ) : (
              <Link to="/login" className="sidebar-link" onClick={() => setSidebarOpen(false)}>
                <span className="link-icon">🔑</span> Login
              </Link>
            )}
          </div>
        </aside>

        <main className="main-content">{children}</main>
      </div>

      <FloatingGeminiChatbot />
    </>
  );
}
