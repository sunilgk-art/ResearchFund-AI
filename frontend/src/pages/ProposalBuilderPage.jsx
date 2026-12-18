import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AIApi, FundingAPI, ProposalAPI } from '../services/api';
import { RESEARCH_DOMAINS } from '../data/sampleData';

const STEPS = [
  '1. Research Info',
  '2. Problem & Objectives',
  '3. Methodology',
  '4. Budget & Timeline',
  '5. Review & AI',
];

export default function ProposalBuilderPage() {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState(1);
  const [proposalId, setProposalId] = useState(null);
  const [savedOpps, setSavedOpps] = useState([]);
  const [prevProposals, setPrevProposals] = useState([]);

  const [form, setForm] = useState({
    title: '',
    domain: user?.research_domain || user?.domain || '',
    pi_name: user?.full_name || user?.name || '',
    institution: user?.institution || '',
    funding_id: searchParams.get('from') || '',
    problem_statement: '',
    objectives: '',
    research_questions: '',
    literature_review: '',
    methodology: '',
    expected_outcomes: '',
    budget_total: '',
    currency: 'USD',
    budget_justification: '',
    start_date: '',
    end_date: '',
    notes: '',
  });

  const [budgetRows, setBudgetRows] = useState([
    { label: 'Personnel (Salaries)', amount: '' },
    { label: 'Equipment & Materials', amount: '' },
    { label: 'Travel & Conferences', amount: '' },
    { label: 'Overhead / Indirect', amount: '' },
  ]);

  const [generatedText, setGeneratedText] = useState('');
  const [usedGemini, setUsedGemini] = useState(false);
  const [serverAiScore, setServerAiScore] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [domainInfo, setDomainInfo] = useState(null);
  const [classifying, setClassifying] = useState(false);

  const [chatHistory, setChatHistory] = useState([]);
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'bot',
      text: "👋 Hi! I'm your AI research assistant. Ask me about proposals, funding, or methodology.",
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const loadPrevious = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await ProposalAPI.list({ per_page: 10 });
      setPrevProposals(res.data || []);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    FundingAPI.list({ per_page: 50 })
      .then((res) => setSavedOpps(res.data || []))
      .catch(() => {});
    loadPrevious();
  }, [isAuthenticated]);

  const update = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const liveScore = useMemo(() => {
    if (serverAiScore !== null) return serverAiScore;
    const keys = [
      'title',
      'domain',
      'problem_statement',
      'objectives',
      'methodology',
      'expected_outcomes',
      'budget_total',
    ];
    const filled = keys.filter((k) => String(form[k] || '').trim().length > 0).length;
    return Math.round((filled / keys.length) * 100);
  }, [form, serverAiScore]);

  const collectPayload = () => ({
    ...form,
    budget_total: form.budget_total ? Number(form.budget_total) : null,
    funding_id: form.funding_id ? Number(form.funding_id) : null,
    budget_breakdown: budgetRows,
  });

  const handleLoadProposal = async (id) => {
    try {
      const full = await ProposalAPI.get(id);
      setProposalId(full.id || full.proposal_id);
      setForm({
        title: full.title || full.research_title || '',
        domain: full.domain || full.research_domain || '',
        pi_name: full.pi_name || '',
        institution: full.institution || '',
        funding_id: full.funding_id ? String(full.funding_id) : '',
        problem_statement: full.problem_statement || '',
        objectives: full.objectives || '',
        research_questions: full.research_questions || '',
        literature_review: full.literature_review || '',
        methodology: full.methodology || '',
        expected_outcomes: full.expected_outcomes || '',
        budget_total: full.budget_total ?? full.estimated_budget ?? '',
        currency: full.currency || 'USD',
        budget_justification: full.budget_justification || '',
        start_date: full.start_date || '',
        end_date: full.end_date || '',
        notes: full.notes || '',
      });
      if (Array.isArray(full.budget_breakdown) && full.budget_breakdown.length) {
        setBudgetRows(full.budget_breakdown);
      }
      setGeneratedText(full.generated_content || full.generated_text || '');
      setServerAiScore(full.ai_score ?? null);
      toast.info('Loaded saved proposal.');
    } catch (err) {
      toast.error(err.message || 'Could not load proposal.');
    }
  };

  const ensureSaved = async () => {
    const payload = collectPayload();
    if (!payload.title.trim()) {
      throw { message: 'Proposal title is required.' };
    }
    if (proposalId) {
      const updated = await ProposalAPI.update(proposalId, payload);
      return updated.id || updated.proposal_id;
    }
    const created = await ProposalAPI.create(payload);
    const newId = created.id || created.proposal_id;
    setProposalId(newId);
    return newId;
  };

  const handleSaveDraft = async () => {
    if (!isAuthenticated) {
      toast.info('Please login to save proposals to the database.');
      return;
    }
    setSaving(true);
    try {
      await ensureSaved();
      await loadPrevious();
      toast.success('Draft saved!');
    } catch (err) {
      toast.error(err.message || 'Could not save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      toast.info('Please login to generate proposals with AI.');
      return;
    }
    if (!form.title.trim()) {
      toast.warning('Please enter a research title in Step 1.');
      setStep(1);
      return;
    }
    setGenerating(true);
    try {
      const id = await ensureSaved();
      const res = await AIApi.generateProposal({ proposal_id: id });
      setGeneratedText(res.generated_text || '');
      setServerAiScore(res.ai_score ?? null);
      setUsedGemini(Boolean(res.used_gemini));
      await loadPrevious();
      toast.success(
        res.used_gemini
          ? '✨ Proposal generated by Gemini AI!'
          : '📄 Proposal generated successfully!'
      );
    } catch (err) {
      toast.error(err.message || 'Failed to generate proposal.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitProposal = async () => {
    if (!proposalId) {
      toast.info('Please save or generate the proposal first.');
      return;
    }
    setSubmitting(true);
    try {
      await ProposalAPI.submit(proposalId);
      await loadPrevious();
      toast.success('🎉 Proposal submitted successfully!');
    } catch (err) {
      toast.error(err.message || 'Failed to submit proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = async () => {
    if (!proposalId) {
      toast.info('Save or generate a proposal first.');
      return;
    }
    try {
      await ProposalAPI.exportText(proposalId);
      toast.success('Proposal downloaded!');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  const handleAnalyze = async () => {
    if (!isAuthenticated) {
      toast.info('Please login to use the AI analyzer.');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await AIApi.analyzeProposal({
        title: form.title,
        domain: form.domain,
        pi_name: form.pi_name,
        institution: form.institution,
        problem_statement: form.problem_statement,
        objectives: form.objectives,
        methodology: form.methodology,
        expected_outcomes: form.expected_outcomes,
        budget: form.budget_total,
      });
      setAnalysis(res);
      if (res.completeness_score !== undefined) setServerAiScore(res.completeness_score);
      toast.success('Analysis complete!');
    } catch (err) {
      toast.error(err.message || 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleClassify = async () => {
    if (!isAuthenticated) {
      toast.info('Please login to classify domains.');
      return;
    }
    const text = `${form.title} ${form.problem_statement} ${form.objectives}`.trim();
    if (text.length < 15) {
      toast.warning('Add a title and problem statement first.');
      return;
    }
    setClassifying(true);
    try {
      const res = await AIApi.classifyDomain(text);
      setDomainInfo(res);
      if (res.primary_domain) {
        setForm((prev) => ({ ...prev, domain: res.primary_domain }));
      }
      toast.success('Domain classified!');
    } catch (err) {
      toast.error(err.message || 'Classification failed.');
    } finally {
      setClassifying(false);
    }
  };

  const handleSendChat = async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    if (!isAuthenticated) {
      toast.info('Please login to chat with the AI assistant.');
      return;
    }
    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', text: msg }]);
    const nextHistory = [...chatHistory, { role: 'user', parts: [msg] }];
    setChatLoading(true);
    try {
      const res = await AIApi.chat(msg, nextHistory.slice(-10));
      const reply = res.reply || 'Sorry, I could not generate a response.';
      setChatMessages((prev) => [...prev, { role: 'bot', text: reply }]);
      setChatHistory([...nextHistory, { role: 'model', parts: [reply] }]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'bot', text: `❌ ${err.message || 'Chat unavailable.'}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const updateBudgetRow = (idx, field, value) => {
    setBudgetRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const budgetSum = budgetRows.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);

  return (
    <AppShell>
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/dashboard">Dashboard</Link> <span>›</span> <span>Proposal Builder</span>
        </div>
        <h1>📄 AI Proposal Builder</h1>
        <p>Build, analyze, and generate structured grant proposals in 5 guided steps</p>
      </div>

      <div className="proposal-layout">
        {/* Left: Form & Preview */}
        <div>
          <div className="card">
            {/* Step Indicator */}
            <div className="steps-indicator">
              {STEPS.map((label, idx) => {
                const n = idx + 1;
                return (
                  <div key={label} className="step-item" style={{ flex: n < 5 ? 1 : 'initial' }}>
                    <div
                      style={{ cursor: 'pointer', textAlign: 'center' }}
                      onClick={() => setStep(n)}
                      title={label}
                    >
                      <div
                        className={`step-circle ${
                          step === n ? 'active' : step > n ? 'done' : ''
                        }`}
                      >
                        {step > n ? '✓' : n}
                      </div>
                    </div>
                    {n < 5 && <div className={`step-line ${step > n ? 'done' : ''}`} />}
                  </div>
                );
              })}
            </div>

            <h3 style={{ marginBottom: '18px' }}>{STEPS[step - 1]}</h3>

            {step === 1 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Research Title *</label>
                  <input
                    className="form-control"
                    placeholder="e.g. Explainable AI for Early Clinical Diagnosis"
                    value={form.title}
                    onChange={update('title')}
                  />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Research Domain *</label>
                    <select
                      className="form-control form-select"
                      value={form.domain}
                      onChange={update('domain')}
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
                    <label className="form-label">Target Funding Opportunity</label>
                    <select
                      className="form-control form-select"
                      value={form.funding_id}
                      onChange={update('funding_id')}
                    >
                      <option value="">General / Unlinked</option>
                      {savedOpps.map((o) => (
                        <option key={o.id || o.funding_id} value={o.id || o.funding_id}>
                          {o.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Principal Investigator (PI)</label>
                    <input
                      className="form-control"
                      value={form.pi_name}
                      onChange={update('pi_name')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Institution</label>
                    <input
                      className="form-control"
                      value={form.institution}
                      onChange={update('institution')}
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Problem Statement *</label>
                  <textarea
                    className="form-control"
                    placeholder="Describe the research gap and why it matters…"
                    value={form.problem_statement}
                    onChange={update('problem_statement')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Research Objectives *</label>
                  <textarea
                    className="form-control"
                    placeholder="List specific, measurable objectives…"
                    value={form.objectives}
                    onChange={update('objectives')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Research Questions</label>
                  <textarea
                    className="form-control"
                    placeholder="Key hypotheses or questions…"
                    value={form.research_questions}
                    onChange={update('research_questions')}
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <div className="form-group">
                  <label className="form-label">Literature Review Summary</label>
                  <textarea
                    className="form-control"
                    placeholder="Key prior work and state-of-the-art…"
                    value={form.literature_review}
                    onChange={update('literature_review')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Methodology *</label>
                  <textarea
                    className="form-control"
                    placeholder="Datasets, experiments, architecture, evaluation metrics…"
                    value={form.methodology}
                    onChange={update('methodology')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Expected Outcomes & Impact *</label>
                  <textarea
                    className="form-control"
                    placeholder="Publications, open-source tools, clinical/societal impact…"
                    value={form.expected_outcomes}
                    onChange={update('expected_outcomes')}
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Estimated Total Budget *</label>
                    <input
                      type="number"
                      className="form-control"
                      placeholder="e.g. 250000"
                      value={form.budget_total}
                      onChange={update('budget_total')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Currency</label>
                    <select
                      className="form-control form-select"
                      value={form.currency}
                      onChange={update('currency')}
                    >
                      <option value="USD">USD ($)</option>
                      <option value="INR">INR (₹)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Budget Breakdown (Itemized sum: {budgetSum.toLocaleString()})
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {budgetRows.map((row, i) => (
                      <div
                        key={i}
                        style={{ display: 'grid', gridTemplateColumns: '1fr 130px 36px', gap: '8px' }}
                      >
                        <input
                          className="form-control"
                          placeholder="Category"
                          value={row.label}
                          onChange={(e) => updateBudgetRow(i, 'label', e.target.value)}
                        />
                        <input
                          type="number"
                          className="form-control"
                          placeholder="Amount"
                          value={row.amount}
                          onChange={(e) => updateBudgetRow(i, 'amount', e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ padding: '0', justifyContent: 'center' }}
                          onClick={() =>
                            setBudgetRows((prev) => prev.filter((_, idx) => idx !== i))
                          }
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() =>
                        setBudgetRows((prev) => [...prev, { label: '', amount: '' }])
                      }
                    >
                      + Add Row
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Budget Justification</label>
                  <textarea
                    className="form-control"
                    value={form.budget_justification}
                    onChange={update('budget_justification')}
                  />
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Start Date</label>
                    <input
                      type="date"
                      className="form-control"
                      value={form.start_date}
                      onChange={update('start_date')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">End Date</label>
                    <input
                      type="date"
                      className="form-control"
                      value={form.end_date}
                      onChange={update('end_date')}
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 5 && (
              <div>
                <div
                  style={{
                    background: 'var(--bg-pale)',
                    padding: '18px',
                    borderRadius: 'var(--radius)',
                    marginBottom: '20px',
                    fontSize: '.9rem',
                  }}
                >
                  <p>
                    <strong>Title:</strong> {form.title || '—'}
                  </p>
                  <p>
                    <strong>Domain:</strong> {form.domain || '—'}
                  </p>
                  <p>
                    <strong>PI / Institution:</strong> {form.pi_name || '—'} ({form.institution || '—'})
                  </p>
                  <p>
                    <strong>Budget:</strong>{' '}
                    {form.budget_total ? `${form.currency} ${Number(form.budget_total).toLocaleString()}` : '—'}
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label">Additional Notes for AI Generator</label>
                  <textarea
                    className="form-control"
                    value={form.notes}
                    onChange={update('notes')}
                    placeholder="Any formatting preferences or agency-specific priorities…"
                  />
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleGenerate}
                    disabled={generating}
                  >
                    {generating ? 'Generating…' : '🤖 Generate Full Proposal with AI'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleSaveDraft}
                    disabled={saving}
                  >
                    {saving ? 'Saving…' : '💾 Save Draft'}
                  </button>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '24px',
                paddingTop: '18px',
                borderTop: '1px solid var(--border)',
              }}
            >
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={step <= 1}
                onClick={() => setStep((s) => s - 1)}
              >
                ← Previous
              </button>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleSaveDraft}
                  disabled={saving}
                >
                  💾 Save Draft
                </button>
                {step < 5 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setStep((s) => s + 1)}
                  >
                    Next →
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Generated Proposal Preview */}
          {generatedText && (
            <div className="card" style={{ marginTop: '24px' }}>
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
                <div>
                  <span className="badge badge-success">
                    {usedGemini ? '✨ Gemini AI' : '📄 Template Engine'}
                  </span>
                  <h2 style={{ fontSize: '1.25rem', marginTop: '6px' }}>
                    {form.title || 'Generated Proposal'}
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
                    🖨️ Print
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={handleExport}>
                    ⬇️ Download .txt
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleSubmitProposal}
                    disabled={submitting}
                  >
                    {submitting ? 'Submitting…' : '📤 Submit Proposal'}
                  </button>
                </div>
              </div>

              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'var(--font)',
                  fontSize: '.9rem',
                  lineHeight: 1.7,
                  color: 'var(--text-mid)',
                  background: 'var(--bg-pale)',
                  padding: '20px',
                  borderRadius: 'var(--radius)',
                }}
              >
                {generatedText}
              </pre>
            </div>
          )}
        </div>

        {/* Right: AI Panel + Chat + Previous */}
        <div>
          <div className="ai-panel">
            <div className="ai-panel-header">
              <h4>🤖 AI Writing Assistant</h4>
              <p>Quality scoring, analysis & domain detection</p>
            </div>
            <div className="ai-panel-body">
              <div className="ai-score-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div className="ai-score-value">{liveScore}</div>
                    <div style={{ fontSize: '.78rem', color: 'var(--text-muted)' }}>
                      AI Quality Score
                    </div>
                  </div>
                  <div style={{ fontSize: '2rem' }}>
                    {liveScore >= 80 ? '🌟' : liveScore >= 50 ? '📊' : '📝'}
                  </div>
                </div>
              </div>

              <button
                className="btn btn-outline btn-sm btn-block mb-1"
                onClick={handleAnalyze}
                disabled={analyzing}
              >
                {analyzing ? 'Analyzing…' : '🔍 Analyze with AI'}
              </button>

              {analysis && (
                <div
                  style={{
                    background: 'var(--bg-pale)',
                    padding: '12px',
                    borderRadius: 'var(--radius)',
                    fontSize: '.82rem',
                    marginBottom: '12px',
                  }}
                >
                  <p>
                    <strong>Completeness:</strong> {analysis.completeness_score}/100
                  </p>
                  {analysis.missing_sections?.length > 0 && (
                    <div style={{ marginTop: '6px' }}>
                      <strong style={{ color: 'var(--danger)' }}>Missing:</strong>{' '}
                      {analysis.missing_sections.join(', ')}
                    </div>
                  )}
                  {analysis.grammar_hints?.length > 0 && (
                    <ul style={{ marginTop: '6px', paddingLeft: '16px', listStyle: 'disc' }}>
                      {analysis.grammar_hints.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <button
                className="btn btn-outline btn-sm btn-block"
                onClick={handleClassify}
                disabled={classifying}
              >
                {classifying ? 'Classifying…' : '🧠 Classify Research Domain'}
              </button>

              {domainInfo?.domains?.length > 0 && (
                <div
                  style={{
                    background: 'var(--bg-pale)',
                    padding: '10px',
                    borderRadius: 'var(--radius)',
                    fontSize: '.8rem',
                    marginTop: '10px',
                  }}
                >
                  <strong>Identified Domains:</strong>
                  {domainInfo.domains.map((d) => (
                    <div
                      key={d.domain}
                      style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}
                    >
                      <span>{d.domain}</span>
                      <span>{d.confidence}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Chat */}
          <div className="card" style={{ marginTop: '20px', padding: '20px' }}>
            <h4 style={{ fontSize: '.95rem', marginBottom: '4px' }}>💬 AI Chat Assistant</h4>
            <p style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Ask about proposals, funding, or methodology
            </p>
            <div
              style={{
                height: '220px',
                overflowY: 'auto',
                background: 'var(--bg-pale)',
                borderRadius: 'var(--radius)',
                padding: '12px',
                marginBottom: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              {chatMessages.map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '.82rem',
                    maxWidth: '92%',
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    background: m.role === 'user' ? 'var(--blue)' : 'var(--white)',
                    color: m.role === 'user' ? 'var(--white)' : 'var(--text-mid)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {m.text}
                </div>
              ))}
              {chatLoading && (
                <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>⏳ Thinking…</div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                className="form-control"
                style={{ fontSize: '.85rem' }}
                placeholder="Ask a question…"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              />
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSendChat}
                disabled={chatLoading}
              >
                Send
              </button>
            </div>
          </div>

          {/* Previous Proposals */}
          <div className="card" style={{ marginTop: '20px', padding: '20px' }}>
            <h4 style={{ fontSize: '.95rem', marginBottom: '12px' }}>📂 My Proposals</h4>
            {prevProposals.length === 0 ? (
              <p className="text-muted" style={{ fontSize: '.82rem' }}>
                No saved proposals yet.
              </p>
            ) : (
              prevProposals.map((p) => {
                const pid = p.id || p.proposal_id;
                return (
                  <div
                    key={pid}
                    onClick={() => handleLoadProposal(pid)}
                    style={{
                      padding: '10px 0',
                      borderBottom: '1px solid var(--border)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: '.85rem', fontWeight: 600, color: 'var(--navy)' }}>
                      {p.title || p.research_title || 'Untitled'}
                    </div>
                    <div
                      style={{
                        fontSize: '.75rem',
                        color: 'var(--text-muted)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginTop: '3px',
                      }}
                    >
                      <span>{(p.status || p.proposal_status || 'draft').toUpperCase()}</span>
                      {p.ai_score && <span>Score: {p.ai_score}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
