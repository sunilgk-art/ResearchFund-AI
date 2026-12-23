import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const fillDemo = (e) => {
    e.preventDefault();
    setEmail('santoshkc@bietdvg.edu');
    setPassword('Santosh@18');
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Password is required.');
      return;
    }

    setLoading(true);
    try {
      const res = await login(email.trim(), password);
      const name = res.data?.user?.full_name || 'User';
      toast.success(`Welcome back, ${name}!`);
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
      toast.error('Enter a valid email address.');
      return;
    }
    toast.info(`If an account exists for ${forgotEmail.trim()}, a reset link will be sent.`);
    setForgotOpen(false);
    setForgotEmail('');
  };

  return (
    <div className="auth-page">
      <div style={{ width: '100%', maxWidth: '460px', margin: '0 auto' }}>
        <div className="auth-logo">
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              className="brand-icon"
              style={{
                background: 'linear-gradient(135deg,var(--white),rgba(255,255,255,.7))',
                color: 'var(--navy)',
                width: '48px',
                height: '48px',
                fontSize: '1.4rem',
              }}
            >
              🔬
            </div>
            <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--white)' }}>
              ResearchFund <strong>AI</strong>
            </span>
          </Link>
        </div>

        <div className="auth-card">
          <h2>Welcome Back</h2>
          <p className="auth-subtitle">Sign in to your research account</p>

          <div className="demo-box">
            🔑 <strong>Demo credentials:</strong>
            <br />
            Email: <code>santoshkc@bietdvg.edu</code> &nbsp;|&nbsp; Password:{' '}
            <code>Santosh@18</code>
            <br />
            <a
              href="#demo"
              onClick={fillDemo}
              style={{ color: 'var(--blue)', fontSize: '.8rem', fontWeight: 600 }}
            >
              Auto-fill demo →
            </a>
          </div>

          {errorMsg && <div className="alert alert-danger">⚠️ {errorMsg}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <div className="input-group">
                <span className="input-icon">📧</span>
                <input
                  type="email"
                  className="form-control"
                  placeholder="you@institution.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <label className="form-label" style={{ margin: 0 }}>
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '.82rem',
                    color: 'var(--blue)',
                    cursor: 'pointer',
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="input-group">
                <span className="input-icon">🔒</span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPwd((v) => !v)}
                  title="Show/hide password"
                >
                  {showPwd ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
              <input
                type="checkbox"
                id="rememberMe"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ accentColor: 'var(--blue)' }}
              />
              <label
                htmlFor="rememberMe"
                style={{ fontSize: '.88rem', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                Remember me
              </label>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading ? 'Signing in…' : 'Login to Account'}
            </button>
          </form>

          <div className="auth-divider">New to ResearchFund AI?</div>
          <Link to="/register" className="btn btn-outline btn-block">
            Create a Free Account
          </Link>

          <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '.82rem' }}>
            <Link to="/">← Back to Home</Link>
          </p>
        </div>
      </div>

      {forgotOpen && (
        <div className="modal" onClick={() => setForgotOpen(false)}>
          <div
            className="modal-box"
            style={{ maxWidth: '400px', padding: '32px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: '8px' }}>Reset Your Password</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '.88rem', marginBottom: '20px' }}>
              Enter your registered email and we'll send reset instructions.
            </p>
            <form onSubmit={handleForgotSubmit}>
              <div className="form-group">
                <label className="form-label">Email Address *</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="your@email.com"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => setForgotOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }}>
                  Send Reset Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
