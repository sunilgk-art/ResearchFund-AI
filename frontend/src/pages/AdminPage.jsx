import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AdminApi } from '../services/api';
import { RESEARCH_DOMAINS, formatAmount } from '../data/sampleData';

export default function AdminPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('users');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [funding, setFunding] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [editingFunding, setEditingFunding] = useState({
    id: null,
    title: '',
    organization: '',
    research_domain: 'Artificial Intelligence',
    funding_amount: '',
    currency: 'USD',
    country: 'Global',
    opp_type: 'Federal Grant',
    application_deadline: '',
    status: 'open',
    description: '',
  });

  const loadAll = async () => {
    try {
      const [st, uRes, fRes, pRes] = await Promise.all([
        AdminApi.stats(),
        AdminApi.listUsers({ q: userSearch, per_page: 50 }),
        AdminApi.listFunding({ per_page: 50 }),
        AdminApi.listProposals({ per_page: 50 }),
      ]);
      setStats(st);
      setUsers(uRes.data || []);
      setFunding(fRes.data || []);
      setProposals(pRes.data || []);
    } catch (err) {
      toast.error(err.message || 'Admin access required.');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user?.role, userSearch]);

  const handleToggleUserActive = async (u) => {
    try {
      const uid = u.id || u.user_id;
      await AdminApi.updateUser(uid, { is_active: !u.is_active });
      toast.success('User status updated.');
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Failed to update user.');
    }
  };

  const handleSaveFunding = async (e) => {
    e.preventDefault();
    try {
      if (editingFunding.id) {
        await AdminApi.updateFunding(editingFunding.id, editingFunding);
        toast.success('Funding updated!');
      } else {
        await AdminApi.createFunding(editingFunding);
        toast.success('Funding created!');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not save funding.');
    }
  };

  const handleDeleteFunding = async (id) => {
    if (!window.confirm('Delete this funding opportunity?')) return;
    try {
      await AdminApi.deleteFunding(id);
      toast.info('Funding deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not delete funding.');
    }
  };

  const handleProposalStatus = async (pid, status) => {
    try {
      await AdminApi.updateProposalStatus(pid, status);
      toast.success(`Proposal updated to ${status}.`);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not update status.');
    }
  };

  if (user?.role !== 'admin') {
    return (
      <AppShell>
        <div className="alert alert-warning">
          <span>⚠️</span>
          <span>
            Admin access required. <Link to="/dashboard">Return to Dashboard</Link>
          </span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/dashboard">Dashboard</Link> <span>›</span> <span>Admin Panel</span>
        </div>
        <h1>🛡️ Admin Panel</h1>
        <p>Manage platform users, funding listings, and submitted proposals</p>
      </div>

      <div className="grid-4 mb-3">
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-value">{stats?.users?.total ?? '—'}</div>
          <div className="stat-label">Active Users</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <div className="stat-value">{stats?.funding?.total ?? '—'}</div>
          <div className="stat-label">Funding Listings</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📄</div>
          <div className="stat-value">{stats?.proposals?.total ?? '—'}</div>
          <div className="stat-label">Total Proposals</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🔖</div>
          <div className="stat-value">{stats?.saves?.total ?? '—'}</div>
          <div className="stat-label">Saved Bookmarks</div>
        </div>
      </div>

      <div className="tabs-bar">
        <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          👥 Users ({users.length})
        </button>
        <button
          className={`tab-btn ${tab === 'funding' ? 'active' : ''}`}
          onClick={() => setTab('funding')}
        >
          💰 Funding ({funding.length})
        </button>
        <button
          className={`tab-btn ${tab === 'proposals' ? 'active' : ''}`}
          onClick={() => setTab('proposals')}
        >
          📄 Proposals ({proposals.length})
        </button>
      </div>

      {tab === 'users' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '16px',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <h3>Registered Users</h3>
            <input
              className="form-control"
              style={{ maxWidth: '240px' }}
              placeholder="Search name or email…"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const uid = u.id || u.user_id;
                  return (
                    <tr key={uid}>
                      <td>{u.full_name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className="badge badge-blue">{u.role}</span>
                      </td>
                      <td>
                        <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleToggleUserActive(u)}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'funding' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '16px',
            }}
          >
            <h3>Funding Opportunities</h3>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingFunding({
                  id: null,
                  title: '',
                  organization: '',
                  research_domain: 'Artificial Intelligence',
                  funding_amount: '',
                  currency: 'USD',
                  country: 'Global',
                  opp_type: 'Federal Grant',
                  application_deadline: '',
                  status: 'open',
                  description: '',
                });
                setModalOpen(true);
              }}
            >
              + Add Opportunity
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Organization</th>
                  <th>Domain</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {funding.map((f) => {
                  const fid = f.id || f.funding_id;
                  return (
                    <tr key={fid}>
                      <td>{f.title}</td>
                      <td>{f.organization}</td>
                      <td>{f.research_domain || f.domain}</td>
                      <td>{formatAmount(f.funding_amount ?? f.amount, f.currency)}</td>
                      <td>
                        <span className="badge badge-blue">{f.status}</span>
                      </td>
                      <td style={{ display: 'flex', gap: '6px' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setEditingFunding({
                              id: fid,
                              title: f.title,
                              organization: f.organization,
                              research_domain: f.research_domain || f.domain || '',
                              funding_amount: f.funding_amount ?? f.amount ?? '',
                              currency: f.currency || 'USD',
                              country: f.country || '',
                              opp_type: f.opp_type || f.type || '',
                              application_deadline: f.application_deadline || f.deadline || '',
                              status: f.status || 'open',
                              description: f.description || '',
                            });
                            setModalOpen(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteFunding(fid)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'proposals' && (
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>All Proposals</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>PI</th>
                  <th>Domain</th>
                  <th>AI Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {proposals.map((p) => {
                  const pid = p.id || p.proposal_id;
                  return (
                    <tr key={pid}>
                      <td>{p.title || p.research_title}</td>
                      <td>{p.pi_name || '—'}</td>
                      <td>{p.domain || p.research_domain || '—'}</td>
                      <td>{p.ai_score ?? '—'}</td>
                      <td>
                        <select
                          className="filter-select"
                          value={p.status || p.proposal_status}
                          onChange={(e) => handleProposalStatus(pid, e.target.value)}
                        >
                          <option value="draft">draft</option>
                          <option value="submitted">submitted</option>
                          <option value="under_review">under_review</option>
                          <option value="approved">approved</option>
                          <option value="rejected">rejected</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="modal" onClick={() => setModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingFunding.id ? 'Edit Opportunity' : 'Add Funding Opportunity'}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSaveFunding}>
              <div className="form-group">
                <label className="form-label">Title *</label>
                <input
                  className="form-control"
                  required
                  value={editingFunding.title}
                  onChange={(e) =>
                    setEditingFunding((p) => ({ ...p, title: e.target.value }))
                  }
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Organization *</label>
                  <input
                    className="form-control"
                    required
                    value={editingFunding.organization}
                    onChange={(e) =>
                      setEditingFunding((p) => ({ ...p, organization: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Domain *</label>
                  <select
                    className="form-control form-select"
                    value={editingFunding.research_domain}
                    onChange={(e) =>
                      setEditingFunding((p) => ({ ...p, research_domain: e.target.value }))
                    }
                  >
                    {RESEARCH_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Amount</label>
                  <input
                    type="number"
                    className="form-control"
                    value={editingFunding.funding_amount}
                    onChange={(e) =>
                      setEditingFunding((p) => ({ ...p, funding_amount: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Deadline</label>
                  <input
                    type="date"
                    className="form-control"
                    value={editingFunding.application_deadline}
                    onChange={(e) =>
                      setEditingFunding((p) => ({
                        ...p,
                        application_deadline: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-control"
                  value={editingFunding.description}
                  onChange={(e) =>
                    setEditingFunding((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Opportunity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
