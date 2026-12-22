import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { RESEARCH_DOMAINS } from '../data/sampleData';

function getStrength(val) {
  let score = 0;
  if (val.length >= 8) score++;
  if (/[A-Z]/.test(val)) score++;
  if (/[a-z]/.test(val)) score++;
  if (/\d/.test(val)) score++;
  if (/[^A-Za-z0-9]/.test(val)) score++;

  const levels = [
    { pct: '0%', color: 'transparent', label: 'Enter a password' },
    { pct: '25%', color: '#ef5350', label: '😟 Very weak' },
    { pct: '50%', color: '#ff9800', label: '😐 Weak' },
    { pct: '65%', color: '#ffca28', label: '🙂 Moderate' },
    { pct: '85%', color: '#66bb6a', label: '😊 Strong' },
    { pct: '100%', color: '#2e7d32', label: '🔒 Very strong' },
  ];
  return levels[score] || levels[0];
}

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: '',
    institution: '',
    department: '',
    domain: '',
    interests: '',
    password: '',
    confirm_password: '',
    terms: false,
  });

  const update = (field) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: val }));
    setErrorMsg('');
  };

  const nextStep = () => {
    setErrorMsg('');
    if (step === 1) {
      if (!form.full_name.trim()) return setErrorMsg('Full name is required.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
        return setErrorMsg('Enter a valid email address.');
      if (!/^\d{10}$/.test(form.phone.trim()))
        return setErrorMsg('Mobile number must be exactly 10 digits.');
      if (!form.role) return setErrorMsg('Please select your role.');
    }
    if (step === 2) {
      if (!form.institution.trim()) return setErrorMsg('Institution name is required.');
      if (!form.domain) return setErrorMsg('Please select your research domain.');
    }
    setStep((s) => s + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(form.password)) {
      return setErrorMsg(
        'Password must be at least 8 characters with uppercase, lowercase, and a number.'
      );
    }
    if (form.password !== form.confirm_password) {
      return setErrorMsg('Passwords do not match.');
    }
    if (!form.terms) {
      return setErrorMsg('You must accept the terms to continue.');
    }

    setLoading(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        role: form.role,
        institution: form.institution.trim(),
        department: form.department.trim(),
        domain: form.domain,
        interests: form.interests.trim(),
        password: form.password,
      });
      toast.success('Account created successfully!');
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const strength = getStrength(form.password);

  return (
    <div className="auth-page">
      <div style={{ width: '100%', maxWidth: '560px', margin: '0 auto' }}>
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
          <h2>Create Your Account</h2>
          <p className="auth-subtitle">
            Join thousands of researchers discovering funding opportunities
          </p>

          <div className="step-tabs">
            {['1. Personal', '2. Academic', '3. Security'].map((label, idx) => {
              const s = idx + 1;
              return (
                <button
                  key={label}
                  type="button"
                  className={`step-tab ${step === s ? 'active' : step > s ? 'done' : ''}`}
                  onClick={() => s < step && setStep(s)}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {errorMsg && <div className="alert alert-danger">⚠️ {errorMsg}</div>}

          <form onSubmit={handleSubmit} noValidate>
            {step === 1 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <div className="input-group">
                    <span className="input-icon">👤</span>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Dr. / Prof. Full Name"
                      value={form.full_name}
                      onChange={update('full_name')}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <div className="input-group">
                    <span className="input-icon">📧</span>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="you@institution.edu"
                      value={form.email}
                      onChange={update('email')}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number (10 digits) *</label>
                  <div className="input-group">
                    <span className="input-icon">📞</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      className="form-control"
                      placeholder="10-digit mobile number (e.g. 9876543210)"
                      value={form.phone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setForm((prev) => ({ ...prev, phone: digits }));
                        setErrorMsg('');
                      }}
                    />
                  </div>
                  <div className="form-hint">Only 10-digit mobile numbers are accepted ({form.phone.length}/10).</div>
                </div>
                <div className="form-group">
                  <label className="form-label">User Role *</label>
                  <select
                    className="form-control form-select"
                    value={form.role}
                    onChange={update('role')}
                  >
                    <option value="">Select your role…</option>
                    <option value="student">Student</option>
                    <option value="researcher">Researcher</option>
                    <option value="professor">Professor</option>
                  </select>
                </div>
                <button type="button" className="btn btn-primary btn-block" onClick={nextStep}>
                  Continue →
                </button>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Institution / University *</label>
                  <div className="input-group">
                    <span className="input-icon">🏛️</span>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. BIET, IIT Bombay, IISc"
                      value={form.institution}
                      onChange={update('institution')}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Computer Science & Engineering"
                    value={form.department}
                    onChange={update('department')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Research Domain *</label>
                  <select
                    className="form-control form-select"
                    value={form.domain}
                    onChange={update('domain')}
                  >
                    <option value="">Select your research domain…</option>
                    {RESEARCH_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Research Interests / Keywords</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Machine Learning, NLP, Computer Vision"
                    value={form.interests}
                    onChange={update('interests')}
                  />
                  <div className="form-hint">
                    Separate keywords with commas to improve AI recommendations.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ flex: 1 }}
                    onClick={() => setStep(1)}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 2 }}
                    onClick={nextStep}
                  >
                    Continue →
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <div className="input-group">
                    <span className="input-icon">🔒</span>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      className="form-control"
                      placeholder="Create a strong password"
                      value={form.password}
                      onChange={update('password')}
                    />
                    <button
                      type="button"
                      className="input-icon-right"
                      onClick={() => setShowPwd((v) => !v)}
                    >
                      {showPwd ? '🙈' : '👁️'}
                    </button>
                  </div>
                  <div style={{ marginTop: '6px' }}>
                    <div
                      style={{
                        height: '4px',
                        borderRadius: '2px',
                        background: 'var(--border)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: strength.pct,
                          background: strength.color,
                          transition: 'var(--transition)',
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontSize: '.75rem',
                        marginTop: '4px',
                        color: strength.color || 'var(--text-muted)',
                      }}
                    >
                      {strength.label}
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Confirm Password *</label>
                  <div className="input-group">
                    <span className="input-icon">🔒</span>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      className="form-control"
                      placeholder="Re-enter your password"
                      value={form.confirm_password}
                      onChange={update('confirm_password')}
                    />
                  </div>
                </div>

                <div
                  className="form-group"
                  style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}
                >
                  <input
                    type="checkbox"
                    id="termsCheck"
                    checked={form.terms}
                    onChange={update('terms')}
                    style={{ marginTop: '4px', accentColor: 'var(--blue)' }}
                  />
                  <label
                    htmlFor="termsCheck"
                    style={{ fontSize: '.88rem', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    I agree to the Terms of Service and Privacy Policy. *
                  </label>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ flex: 1 }}
                    onClick={() => setStep(2)}
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ flex: 2 }}
                    disabled={loading}
                  >
                    {loading ? 'Creating Account…' : '🚀 Create Account'}
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="auth-divider">Already have an account?</div>
          <Link to="/login" className="btn btn-outline btn-block">
            Login to Your Account
          </Link>
          <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '.85rem' }}>
            <Link to="/">← Back to Home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
