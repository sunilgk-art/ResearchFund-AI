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
                Features
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="nav-link" onClick={() => setMenuOpen(false)}>
                How It Works
              </a>
            </li>
            <li>
              <Link to="/opportunities" className="nav-link" onClick={() => setMenuOpen(false)}>
                Funding
              </Link>
            </li>
            <li>
              <Link to="/proposals" className="nav-link" onClick={() => setMenuOpen(false)}>
                Proposal AI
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
                <span className="text-white" style={{ fontSize: '.88rem', padding: '0 8px' }}>
                  👤 {(user?.full_name || user?.name || 'User').split(' ')[0]}
                </span>
                <Link to="/dashboard" className="btn btn-primary btn-sm">
                  Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-white btn-sm">
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register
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

      {/* Hero */}
      <section className="hero">
        <div className="container hero-content">
          <div className="hero-eyebrow">🤖 AI-Powered Research Platform</div>
          <h1>
            Discover Funding.
            <br />
            Develop <span>Winning Proposals</span>.
          </h1>
          <p>
            An intelligent framework that leverages Google Gemini and TF-IDF cosine similarity to
            match researchers with the right funding opportunities and assist in crafting compelling
            grant proposals.
          </p>
          <div className="hero-actions">
            <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn btn-primary btn-lg">
              {isAuthenticated ? 'Go to Dashboard →' : 'Get Started Free →'}
            </Link>
            <Link to="/opportunities" className="btn btn-outline-white btn-lg">
              Browse Opportunities
            </Link>
          </div>

          <form className="search-hero-box" onSubmit={handleSearch}>
            <h3>🔍 Quick Funding Search</h3>
            <div className="search-hero-row">
              <input
                type="text"
                placeholder="Search funding opportunities, keywords…"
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
              <div className="label">Real NLP Matching</div>
            </div>
            <div className="hero-stat-item">
              <div className="value">Gemini AI</div>
              <div className="label">9-Section Proposal Builder</div>
            </div>
            <div className="hero-stat-item">
              <div className="value">5-Step</div>
              <div className="label">Guided Grant Workflow</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="section-pad">
        <div className="container">
          <div className="section-heading">
            <div className="eyebrow">Capabilities</div>
            <h2>Everything Researchers Need</h2>
            <p>
              From semantic funding discovery to AI-assisted proposal drafting, analysis, and
              deadline tracking.
            </p>
          </div>
          <div className="features-grid">
            {[
              {
                icon: '🤖',
                title: 'AI Funding Matching',
                desc: 'TF-IDF + cosine similarity ranks open grants against your research description with transparent percentage match scores.',
              },
              {
                icon: '✍️',
                title: '5-Step Proposal Builder',
                desc: 'Guided workflow covering problem statement, objectives, methodology, budget breakdown, and Gemini-powered generation.',
              },
              {
                icon: '📊',
                title: 'Proposal Analyzer',
                desc: 'Real-time completeness scoring, missing section detection, writing tips, and eligibility reminders.',
              },
              {
                icon: '🧠',
                title: 'Domain Classifier',
                desc: 'Automatically identify primary and secondary research domains from your abstract or project summary.',
              },
              {
                icon: '💬',
                title: 'AI Chat Assistant',
                desc: 'Multi-turn research assistant to refine methodology, budgets, and grant strategy.',
              },
              {
                icon: '🔔',
                title: 'Deadline Alerts',
                desc: 'Bookmark target grants and get automatic notifications for upcoming submission deadlines.',
              },
            ].map((f) => (
              <div key={f.title} className="feature-card">
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="section-pad bg-pale">
        <div className="container">
          <div className="section-heading">
            <div className="eyebrow">Workflow</div>
            <h2>How It Works</h2>
          </div>
          <div className="steps-grid">
            {[
              { n: '1', t: 'Create Profile', d: 'Add your institution, domain, and research interests.' },
              { n: '2', t: 'Discover Grants', d: 'Filter opportunities or run AI NLP recommendations.' },
              { n: '3', t: 'Build Proposal', d: 'Complete the 5-step guided form and generate sections.' },
              { n: '4', t: 'Analyze & Export', d: 'Check AI score, export to text, and submit.' },
            ].map((s) => (
              <div key={s.n} className="step-box">
                <div className="step-num">{s.n}</div>
                <h4>{s.t}</h4>
                <p style={{ fontSize: '.88rem', color: 'var(--text-muted)', marginTop: '6px' }}>{s.d}</p>
              </div>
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
              <h4>Platform</h4>
              <div className="footer-links">
                <Link to="/opportunities">Opportunities</Link>
                <Link to="/proposals">Proposal Builder</Link>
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
              <p style={{ fontSize: '.84rem', color: 'rgba(255,255,255,.7)' }}>
                anika.sharma@biet.edu.in
                <br />
                Demo@1234
              </p>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} ResearchFund AI · React + Flask</span>
            <span>Academic Research Assistant</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
