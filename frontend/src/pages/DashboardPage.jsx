import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { DashboardAPI, ProposalAPI } from '../services/api';
import { formatAmount, formatDate } from '../data/sampleData';

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [recommended, setRecommended] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [activity, setActivity] = useState([]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isAuthenticated) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        DashboardAPI.checkDeadlines().catch(() => {});
        const [st, rec, dl, propRes, act] = await Promise.all([
          DashboardAPI.stats(),
          DashboardAPI.recommended(4),
          DashboardAPI.upcomingDeadlines(5),
          ProposalAPI.list({ per_page: 5 }),
          DashboardAPI.activity(8),
        ]);
        if (!active) return;
        setStats(st);
        setRecommended(Array.isArray(rec) ? rec : []);
        setDeadlines(Array.isArray(dl) ? dl : []);
        setProposals(Array.isArray(propRes?.data) ? propRes.data : []);
        setActivity(Array.isArray(act) ? act : []);
      } catch {
        // fallback handled cleanly in UI
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const name = user?.full_name || user?.name || 'Researcher';
  const pStats = stats?.proposals || {};

  return (
    <AppShell
      savedCount={stats?.saved_opportunities ?? 0}
      oppCount={stats?.total_opportunities ?? null}
    >
      {!isAuthenticated && (
        <div className="alert alert-info">
          <span>ℹ️</span>
          <span>
            You are viewing in guest mode. <Link to="/login">Login</Link> to load your live
            dashboard, saved grants, and proposals.
          </span>
        </div>
      )}

      <div className="welcome-banner">
        <div>
          <h1>Welcome back, {name}! 👋</h1>
          <p>
            {user?.research_domain || user?.domain
              ? `Domain: ${user.research_domain || user.domain} · Here's your research funding overview.`
              : "Here's your research funding overview for today."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/opportunities" className="btn btn-outline-white btn-sm">
            Browse Funding
          </Link>
          <Link
            to="/proposals"
            className="btn btn-sm"
            style={{ background: 'var(--white)', color: 'var(--navy)' }}
          >
            + New Proposal
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid-4 mb-3">
        <div className="stat-card">
          <div className="stat-icon">🔍</div>
          <div className="stat-value">{stats?.total_opportunities ?? '—'}</div>
          <div className="stat-label">Total Opportunities</div>
        </div>
        <div className="stat-card" style={{ borderLeftColor: 'var(--warning)' }}>
          <div className="stat-icon">🔖</div>
          <div className="stat-value">{stats?.saved_opportunities ?? '—'}</div>
          <div className="stat-label">Saved Opportunities</div>
        </div>
        <div className="stat-card" style={{ borderLeftColor: '#9c27b0' }}>
          <div className="stat-icon">📄</div>
          <div className="stat-value">{pStats.total ?? '—'}</div>
          <div className="stat-label">My Proposals</div>
        </div>
        <div className="stat-card" style={{ borderLeftColor: 'var(--danger)' }}>
          <div className="stat-icon">⏰</div>
          <div className="stat-value">{stats?.upcoming_deadlines ?? '—'}</div>
          <div className="stat-label">Upcoming Deadlines</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions-grid">
        <Link to="/opportunities" className="qa-card">
          <div className="qa-icon">🔍</div>
          <div className="qa-label">Find Opportunities</div>
        </Link>
        <Link to="/proposals" className="qa-card">
          <div className="qa-icon">✍️</div>
          <div className="qa-label">Write Proposal</div>
        </Link>
        <Link to="/opportunities?filter=saved" className="qa-card">
          <div className="qa-icon">🔖</div>
          <div className="qa-label">Saved Opportunities</div>
        </Link>
        <Link to="/profile" className="qa-card">
          <div className="qa-icon">👤</div>
          <div className="qa-label">Update Profile</div>
        </Link>
      </div>

      {/* Proposal Status Overview */}
      <div className="card mb-3" style={{ padding: '16px 20px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ fontSize: '.88rem', fontWeight: 600, color: 'var(--navy)' }}>
            📊 Proposal Status Overview
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <span className="badge badge-blue">Draft: {pStats.draft ?? 0}</span>
            <span className="badge badge-navy">Submitted: {pStats.submitted ?? 0}</span>
            <span className="badge badge-warning">Under Review: {pStats.under_review ?? 0}</span>
            <span className="badge badge-success">Approved: {pStats.approved ?? 0}</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }} />
          <p className="text-muted">Loading dashboard data…</p>
        </div>
      ) : (
        <>
          <div className="grid-2 mb-3">
            {/* Recommended */}
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px',
                }}
              >
                <h3 style={{ fontSize: '1rem' }}>🤖 Recommended Opportunities</h3>
                <Link to="/opportunities" style={{ fontSize: '.82rem' }}>
                  View all →
                </Link>
              </div>
              {recommended.length === 0 ? (
                <p className="text-muted" style={{ fontSize: '.88rem' }}>
                  No recommendations yet.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {recommended.map((opp) => (
                    <Link
                      key={opp.id || opp.funding_id}
                      to={`/opportunities?q=${encodeURIComponent(opp.title)}`}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius)',
                        padding: '14px',
                        display: 'block',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: 'var(--navy)', fontSize: '.9rem' }}>
                        {opp.title}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          marginTop: '4px',
                          fontSize: '.8rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>{opp.organization}</span>
                        <strong style={{ color: 'var(--blue)' }}>
                          {formatAmount(opp.amount ?? opp.funding_amount, opp.currency || '$')}
                        </strong>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Deadlines */}
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px',
                }}
              >
                <h3 style={{ fontSize: '1rem' }}>⏰ Upcoming Deadlines</h3>
                <Link to="/opportunities" style={{ fontSize: '.82rem' }}>
                  View all →
                </Link>
              </div>
              {deadlines.length === 0 ? (
                <p className="text-muted" style={{ fontSize: '.88rem' }}>
                  No upcoming deadlines in the next 90 days.
                </p>
              ) : (
                deadlines.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 0',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background:
                          d.days_left <= 14
                            ? 'var(--danger)'
                            : d.days_left <= 30
                              ? 'var(--warning)'
                              : 'var(--success)',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '.88rem', fontWeight: 600, color: 'var(--navy)' }}>
                        {d.title}
                      </div>
                      <div style={{ fontSize: '.78rem', color: 'var(--text-muted)' }}>
                        {d.organization} · {formatDate(d.deadline)}
                      </div>
                    </div>
                    <span className="badge badge-blue">{d.days_left}d</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid-2">
            {/* My Proposals */}
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px',
                }}
              >
                <h3 style={{ fontSize: '1rem' }}>📄 My Proposals</h3>
                <Link to="/proposals" className="btn btn-primary btn-sm">
                  + New Proposal
                </Link>
              </div>
              {proposals.length === 0 ? (
                <p className="text-muted" style={{ fontSize: '.88rem' }}>
                  No proposals created yet.
                </p>
              ) : (
                proposals.map((p) => (
                  <div
                    key={p.id || p.proposal_id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '12px 0',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--navy)', fontSize: '.9rem' }}>
                        {p.title || p.research_title}
                      </div>
                      <div style={{ fontSize: '.78rem', color: 'var(--text-muted)' }}>
                        {p.domain || p.research_domain || 'General'}{' '}
                        {p.ai_score ? `· AI Score: ${p.ai_score}/100` : ''}
                      </div>
                    </div>
                    <span className="badge badge-blue">{p.status || p.proposal_status}</span>
                  </div>
                ))
              )}
            </div>

            {/* Activity Feed */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', marginBottom: '16px' }}>🕒 Recent Activity</h3>
              {activity.length === 0 ? (
                <p className="text-muted" style={{ fontSize: '.88rem' }}>
                  No recent activity yet.
                </p>
              ) : (
                activity.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      gap: '10px',
                      padding: '10px 0',
                      borderBottom: '1px solid var(--border)',
                      fontSize: '.85rem',
                    }}
                  >
                    <span>{item.icon || '📌'}</span>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{ color: 'var(--text-mid)' }}
                        dangerouslySetInnerHTML={{ __html: item.text }}
                      />
                      {item.time && (
                        <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>
                          {new Date(item.time).toLocaleString()}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
