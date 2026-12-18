import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ProfileAPI, PublicationAPI } from '../services/api';
import { RESEARCH_DOMAINS } from '../data/sampleData';

export default function ProfilePage() {
  const { user, isAuthenticated, refreshUser, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [tab, setTab] = useState(() => (location.hash === '#settings' ? 'settings' : 'profile'));
  const [saving, setSaving] = useState(false);
  const [publications, setPublications] = useState([]);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'researcher',
    institution: '',
    department: '',
    research_domain: '',
    interests: '',
    bio: '',
    orcid: '',
    website: '',
  });

  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  useEffect(() => {
    setTab(location.hash === '#settings' ? 'settings' : 'profile');
  }, [location.hash]);

  useEffect(() => {
    if (!isAuthenticated) return;
    ProfileAPI.get()
      .then((data) => {
        const interestsStr = Array.isArray(data.interests)
          ? data.interests.join(', ')
          : data.interests || '';
        setForm({
          full_name: data.full_name || '',
          email: data.email || '',
          phone: data.phone || '',
          role: data.role || 'researcher',
          institution: data.institution || '',
          department: data.department || '',
          research_domain: data.research_domain || data.domain || '',
          interests: interestsStr,
          bio: data.bio || '',
          orcid: data.orcid || '',
          website: data.website || '',
        });
      })
      .catch(() => {});
    PublicationAPI.list()
      .then((list) => setPublications(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [isAuthenticated]);

  const update = (field) => (e) => setForm((p) => ({ ...p, [field]: e.target.value }));

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await ProfileAPI.update(form);
      refreshUser(updated);
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      toast.error('New passwords do not match.');
      return;
    }
    try {
      await ProfileAPI.changePassword(pwdForm.current_password, pwdForm.new_password);
      toast.success('Password changed successfully!');
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      toast.error(err.message || 'Could not change password.');
    }
  };

  const handleDeactivate = async () => {
    const pwd = window.prompt('Enter your password to confirm account deactivation:');
    if (!pwd) return;
    try {
      await ProfileAPI.deleteAccount(pwd);
      toast.info('Account deactivated.');
      await logout();
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Failed to deactivate account.');
    }
  };

  const displayName = form.full_name || user?.full_name || 'Researcher';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'U';

  return (
    <AppShell>
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/dashboard">Dashboard</Link> <span>›</span> <span>My Profile</span>
        </div>
        <h1>👤 My Profile</h1>
        <p>Manage your researcher details, academic interests, and security settings</p>
      </div>

      {!isAuthenticated ? (
        <div className="alert alert-info">
          Please <Link to="/login">login</Link> to view and edit your profile.
        </div>
      ) : (
        <>
          <div
            style={{
              background: 'linear-gradient(135deg, var(--navy), var(--blue))',
              borderRadius: 'var(--radius-lg)',
              padding: '30px',
              display: 'flex',
              alignItems: 'center',
              gap: '22px',
              flexWrap: 'wrap',
              marginBottom: '24px',
              color: 'var(--white)',
            }}
          >
            <div
              style={{
                width: '78px',
                height: '78px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--sky), var(--blue))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.8rem',
                fontWeight: 800,
                border: '3px solid rgba(255,255,255,.35)',
              }}
            >
              {initials}
            </div>
            <div>
              <h2 style={{ color: 'var(--white)', fontSize: '1.4rem' }}>{displayName}</h2>
              <span
                className="badge"
                style={{
                  background: 'rgba(255,255,255,.18)',
                  color: 'var(--sky)',
                  marginTop: '6px',
                }}
              >
                {form.role}
              </span>
              <p style={{ color: 'rgba(255,255,255,.8)', fontSize: '.88rem', marginTop: '6px' }}>
                🏛️ {form.institution || 'Institution not set'} · 🔬{' '}
                {form.research_domain || 'Domain not set'}
              </p>
            </div>
          </div>

          <div className="tabs-bar">
            <button
              className={`tab-btn ${tab === 'profile' ? 'active' : ''}`}
              onClick={() => setTab('profile')}
            >
              👤 Profile & Academic Info
            </button>
            <button
              className={`tab-btn ${tab === 'publications' ? 'active' : ''}`}
              onClick={() => setTab('publications')}
            >
              📚 Publications ({publications.length})
            </button>
            <button
              className={`tab-btn ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              ⚙️ Security & Settings
            </button>
          </div>

          {tab === 'profile' && (
            <div className="card">
              <form onSubmit={handleSaveProfile}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      className="form-control"
                      value={form.full_name}
                      onChange={update('full_name')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={form.email}
                      onChange={update('email')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input
                      className="form-control"
                      value={form.phone}
                      onChange={update('phone')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Role</label>
                    <select
                      className="form-control form-select"
                      value={form.role}
                      onChange={update('role')}
                    >
                      <option value="student">Student</option>
                      <option value="researcher">Researcher</option>
                      <option value="professor">Professor</option>
                      {user?.role === 'admin' && <option value="admin">Admin</option>}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Institution</label>
                    <input
                      className="form-control"
                      value={form.institution}
                      onChange={update('institution')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Department</label>
                    <input
                      className="form-control"
                      value={form.department}
                      onChange={update('department')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Research Domain</label>
                    <select
                      className="form-control form-select"
                      value={form.research_domain}
                      onChange={update('research_domain')}
                    >
                      <option value="">Select domain…</option>
                      {RESEARCH_DOMAINS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">ORCID</label>
                    <input
                      className="form-control"
                      placeholder="0000-0002-1825-0097"
                      value={form.orcid}
                      onChange={update('orcid')}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Research Interests (comma-separated)</label>
                  <input
                    className="form-control"
                    value={form.interests}
                    onChange={update('interests')}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Website</label>
                  <input
                    className="form-control"
                    value={form.website}
                    onChange={update('website')}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Bio</label>
                  <textarea
                    className="form-control"
                    value={form.bio}
                    onChange={update('bio')}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : '💾 Save Profile'}
                </button>
              </form>
            </div>
          )}

          {tab === 'publications' && (
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '18px',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <h3>📚 My Publications</h3>
                <Link to="/publications" className="btn btn-primary btn-sm">
                  + Add / Manage Publications
                </Link>
              </div>
              {publications.length === 0 ? (
                <p className="text-muted">
                  No publications yet. Click &ldquo;+ Add / Manage Publications&rdquo; to add your
                  research papers.
                </p>
              ) : (
                publications.map((pub) => (
                  <div
                    key={pub.id || pub.publication_id}
                    style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}
                  >
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <span className="badge badge-blue">{pub.publication_type}</span>
                      {pub.publication_year && (
                        <span className="badge badge-navy">{pub.publication_year}</span>
                      )}
                      <span className="badge badge-success">
                        {pub.citation_count || 0} citations
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--navy)' }}>{pub.title}</div>
                    <div style={{ fontSize: '.84rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {[pub.authors, pub.venue].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'settings' && (
            <div className="grid-2">
              <div className="card">
                <h3 style={{ marginBottom: '16px' }}>🔒 Change Password</h3>
                <form onSubmit={handleChangePassword}>
                  <div className="form-group">
                    <label className="form-label">Current Password</label>
                    <input
                      type="password"
                      className="form-control"
                      value={pwdForm.current_password}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, current_password: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">New Password</label>
                    <input
                      type="password"
                      className="form-control"
                      value={pwdForm.new_password}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, new_password: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Confirm New Password</label>
                    <input
                      type="password"
                      className="form-control"
                      value={pwdForm.confirm_password}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, confirm_password: e.target.value }))
                      }
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Update Password
                  </button>
                </form>
              </div>

              <div className="card">
                <h3 style={{ color: 'var(--danger)', marginBottom: '12px' }}>⚠️ Danger Zone</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '.9rem', marginBottom: '20px' }}>
                  Deactivating your account disables login access while preserving database
                  integrity.
                </p>
                <button className="btn btn-danger" onClick={handleDeactivate}>
                  Deactivate Account
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
