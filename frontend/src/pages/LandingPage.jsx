import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RESEARCH_DOMAINS } from '../data/sampleData';

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');
  const [domain, setDomain] = useState('');
  const [country, setCountry] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (domain) params.set('domain', domain);
    if (country) params.set('country', country);
    navigate(`/opportunities${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const capabilities = [
    {
      num: '01',
      icon: '🤖',
      title: 'AI Funding Matching',
      desc: 'TF-IDF + cosine similarity ranks open grants against your research description with transparent percentage match scores.',
      to: '/opportunities',
    },
    {
      num: '02',
      icon: '✍️',
      title: '5-Step Proposal Builder',
      desc: 'Guided workflow covering problem statement, objectives, methodology, budget breakdown, and Gemini-powered generation.',
      to: '/proposals',
    },
    {
      num: '03',
      icon: '📊',
      title: 'Proposal Analyzer',
      desc: 'Real-time completeness scoring, missing section detection, writing tips, and eligibility reminders.',
      to: '/proposals',
    },
    {
      num: '04',
      icon: '🧠',
      title: 'Domain Classifier',
      desc: 'Automatically identify primary and secondary research domains from your abstract or project summary.',
      to: '/proposals',
    },
    {
      num: '05',
      icon: '💬',
      title: 'AI Chat Assistant',
      desc: 'Multi-turn research assistant to refine methodology, budgets, and grant strategy.',
      to: '/proposals',
    },
    {
      num: '06',
      icon: '📚',
      title: 'My Publications & Alerts',
      desc: 'Track journal papers, DOIs, and citations alongside automated grant deadline reminders.',
      to: isAuthenticated ? '/publications' : '/opportunities',
    },
  ];

  return (
    <div>
      {/* Navbar */}
      <nav className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="navbar-brand">
            <div className="brand-icon">🔬</div>
            <span>
              ResearchFund <strong>AI</strong>
            </span>
          </Link>

          <ul className={`nav-links ${menuOpen ? 'mobile-open' : ''}`}>
            <li>
              <a href="#features" className="nav-link" onClick={() => setMenuOpen(false)}>
                Capabilities
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="nav-link" onClick={() => setMenuOpen(false)}>
                Workflow
              </a>
            </li>
            <li>
              <Link to="/opportunities" className="nav-link" onClick={() => setMenuOpen(false)}>
                Funding
              </Link>
            </li>
            <li>
              <Link to="/proposals" className="nav-link" onClick={() => setMenuOpen(false)}>
                Proposal Studio
              </Link>
            </li>
            <li>
              <Link to="/publications" className="nav-link" onClick={() => setMenuOpen(false)}>
                Publications
              </Link>
            </li>
            {menuOpen && (
              <li style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    className="btn btn-primary btn-sm"
                    onClick={() => setMenuOpen(false)}
                  >
                    Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="btn btn-outline-white btn-sm"
                      onClick={() => setMenuOpen(false)}
                    >
                      Login
                    </Link>
                    <Link
                      to="/register"
                      className="btn btn-primary btn-sm"
                      onClick={() => setMenuOpen(false)}
                    >
                      Register
                    </Link>
                  </>
                )}
              </li>
            )}
          </ul>

          <div className="nav-actions public-actions">
            {isAuthenticated ? (
              <>
                <span className="text-white" style={{ fontSize: '.86rem', padding: '0 8px' }}>
                  👤 {(user?.full_name || user?.name || 'User').split(' ')[0]}
                </span>
                <Link to="/dashboard" className="btn btn-primary btn-sm">
                  Open Workspace →
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-white btn-sm">
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            className="hamburger"
            aria-label="Menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </nav>

      {/* Split Editorial Hero */}
      <section className="hero">
        <div className="container hero-content">
          <div className="hero-split">
            <div>
              <div className="hero-eyebrow">✦ AI Research Grant & Proposal Studio</div>
              <h1>
                Discover Grants.
                <br />
                Craft <span>Winning Proposals</span>.
              </h1>
              <p>
                An editorial workspace uniting TF-IDF semantic grant discovery, Google Gemini
                proposal drafting, and publication tracking for researchers and faculty.
              </p>
              <div className="hero-actions">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/register'}
                  className="btn btn-primary btn-lg"
                >
                  {isAuthenticated ? 'Enter Workspace →' : 'Start Free Account →'}
                </Link>
                <Link to="/opportunities" className="btn btn-outline-white btn-lg">
                  Explore Funding
                </Link>
              </div>

              <form className="search-hero-box" onSubmit={handleSearch}>
                <h3>🔍 Instant Grant Discovery</h3>
                <div className="search-hero-row">
                  <input
                    type="text"
                    placeholder="Keywords, agency, topic…"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                  <select value={domain} onChange={(e) => setDomain(e.target.value)}>
                    <option value="">All Domains</option>
                    {RESEARCH_DOMAINS.filter((d) => d !== 'Other').map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select value={country} onChange={(e) => setCountry(e.target.value)}>
                    <option value="">All Regions</option>
                    <option value="USA">USA</option>
                    <option value="EU">EU</option>
                    <option value="India">India</option>
                    <option value="UK">UK</option>
                    <option value="Global">Global</option>
                  </select>
                  <button type="submit" className="btn btn-primary">
                    Search
                  </button>
                </div>
              </form>

              <div className="hero-stats">
                <div className="hero-stat-item">
                  <div className="value">TF-IDF</div>
                  <div className="label">Semantic Grant Ranking</div>
                </div>
                <div className="hero-stat-item">
                  <div className="value">9-Part</div>
                  <div className="label">Gemini Proposal Drafts</div>
                </div>
                <div className="hero-stat-item">
                  <div className="value">5-Step</div>
                  <div className="label">Guided Submission Flow</div>
                </div>
              </div>
            </div>

            {/* Right Showcase Panel */}
            <div className="hero-showcase">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '14px',
                  fontSize: '.78rem',
                  color: 'var(--sky)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <span>LIVE AI WORKSPACE PREVIEW</span>
                <span>● ONLINE</span>
              </div>

              <div className="showcase-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span className="badge badge-success">🤖 94% TF-IDF Match</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '.82rem', color: 'var(--blue)', fontWeight: 700 }}>
                    $500K
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '.96rem', color: 'var(--navy)' }}>
                  NSF Research Grant in Artificial Intelligence
                </div>
                <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                  National Science Foundation · USA · Federal Grant
                </div>
              </div>

              <div className="showcase-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '8px',
                  }}
                >
                  <span style={{ fontSize: '.8rem', fontWeight: 700, color: 'var(--navy)' }}>
                    📊 Proposal Completeness
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '.85rem', fontWeight: 700, color: 'var(--success)' }}>
                    92 / 100
                  </span>
                </div>
                <div
                  style={{
                    height: '7px',
                    background: 'var(--bg-stone)',
                    borderRadius: '999px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: '92%',
                      height: '100%',
                      background: 'linear-gradient(90deg, var(--blue), #22c55e)',
                    }}
                  />
                </div>
                <div style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                  Abstract · Problem Statement · Methodology · Budget Ready
                </div>
              </div>

              <div className="showcase-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '.82rem', fontWeight: 700, color: 'var(--navy)' }}>
                    📚 Publication Portfolio
                  </div>
                  <div style={{ fontSize: '.76rem', color: 'var(--text-muted)' }}>
                    DOIs, Citations & One-Click APA Export
                  </div>
                </div>
                <Link to="/publications" className="btn btn-primary btn-sm">
                  Open →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="features" className="section-pad">
        <div className="container">
          <div className="section-heading">
            <div className="eyebrow">Capabilities</div>
            <h2>Everything Researchers Need</h2>
            <p>
              From semantic funding discovery to AI-assisted proposal drafting, publication
              tracking, and deadline alerts.
            </p>
          </div>
          <div className="features-grid">
            {capabilities.map((f) => (
              <Link
                key={f.title}
                to={f.to}
                className="feature-card"
                style={{ display: 'block', textDecoration: 'none' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="feature-num">{f.num}</span>
                  <span style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--blue)' }}>
                    Open →
                  </span>
                </div>
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="how-it-works" className="section-pad bg-pale">
        <div className="container">
          <div className="section-heading">
            <div className="eyebrow">Workflow</div>
            <h2>Four Steps from Idea to Submission</h2>
          </div>
          <div className="steps-grid">
            {[
              {
                n: '01',
                t: 'Create Profile',
                d: 'Add your institution, domain, research interests, and publications.',
                to: isAuthenticated ? '/profile' : '/register',
              },
              {
                n: '02',
                t: 'Discover Grants',
                d: 'Filter opportunities or run TF-IDF AI recommendations.',
                to: '/opportunities',
              },
              {
                n: '03',
                t: 'Build Proposal',
                d: 'Complete the 5-step guided form and generate structured drafts.',
                to: '/proposals',
              },
              {
                n: '04',
                t: 'Analyze & Submit',
                d: 'Review completeness score, export text, and submit.',
                to: '/proposals',
              },
            ].map((s) => (
              <Link
                key={s.n}
                to={s.to}
                className="step-box"
                style={{ display: 'block', textDecoration: 'none' }}
              >
                <div className="step-num">{s.n}</div>
                <h4>{s.t}</h4>
                <p style={{ fontSize: '.88rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                  {s.d}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h4>🔬 ResearchFund AI</h4>
              <p style={{ fontSize: '.9rem', maxWidth: '320px' }}>
                AI-Driven Framework for Research Funding Opportunity Discovery and Intelligent Proposal
                Development Assistance.
              </p>
            </div>
            <div>
              <h4>Workspace</h4>
              <div className="footer-links">
                <Link to="/opportunities">Opportunities</Link>
                <Link to="/proposals">Proposal Studio</Link>
                <Link to="/publications">My Publications</Link>
                <Link to="/dashboard">Dashboard</Link>
              </div>
            </div>
            <div>
              <h4>Account</h4>
              <div className="footer-links">
                <Link to="/login">Login</Link>
                <Link to="/register">Register</Link>
                <Link to="/profile">Profile</Link>
              </div>
            </div>
            <div>
              <h4>Demo Access</h4>
              <p style={{ fontSize: '.84rem', color: 'rgba(255,255,255,.72)' }}>
                santoshkc@bietdvg.edu
                <br />
                Santosh@18
              </p>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} ResearchFund AI · React + Flask</span>
            <span>Research Grant & Proposal Studio</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
