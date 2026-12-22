import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AIApi,
  FundingAPI,
  ProposalAPI,
  getStoredGeminiKey,
  setStoredGeminiKey,
} from '../services/api';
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
  const [proposalStatus, setProposalStatus] = useState('draft');
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [editingGenerated, setEditingGenerated] = useState(false);
  const previewRef = useRef(null);
  const chatBoxRef = useRef(null);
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
  const [geminiLive, setGeminiLive] = useState(false);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => getStoredGeminiKey());

  const refreshAiStatus = () => {
    AIApi.status()
      .then((s) => setGeminiLive(Boolean(s?.gemini_available)))
      .catch(() => {});
  };

  const loadPrevious = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await ProposalAPI.list({ per_page: 25 });
      setPrevProposals(res.data || []);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    refreshAiStatus();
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
    ...(generatedText ? { generated_content: generatedText } : {}),
  });

  const handleNewProposal = () => {
    setProposalId(null);
    setProposalStatus('draft');
    setLastSavedAt(null);
    setEditingGenerated(false);
    setGeneratedText('');
    setServerAiScore(null);
    setAnalysis(null);
    setDomainInfo(null);
    setStep(1);
    setForm({
      title: '',
      domain: user?.research_domain || user?.domain || '',
      pi_name: user?.full_name || user?.name || '',
      institution: user?.institution || '',
      funding_id: '',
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
    toast.info('Started a new proposal draft.');
  };

  const handleLoadProposal = async (id) => {
    try {
      const full = await ProposalAPI.get(id);
      setProposalId(full.id || full.proposal_id);
      setProposalStatus(full.status || full.proposal_status || 'draft');
      setLastSavedAt(full.updated_at ? new Date(full.updated_at).toLocaleTimeString() : null);
      setEditingGenerated(false);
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

  const handleDeleteProposal = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this saved proposal?')) return;
    try {
      await ProposalAPI.remove(id);
      if (proposalId === id) handleNewProposal();
      await loadPrevious();
      toast.info('Proposal deleted.');
    } catch (err) {
      toast.error(err.message || 'Could not delete proposal.');
    }
  };

  const ensureSaved = async () => {
    const payload = collectPayload();
    if (!payload.title.trim()) {
      throw { message: 'Proposal title is required.' };
    }
    if (proposalId) {
      const updated = await ProposalAPI.update(proposalId, payload);
      setLastSavedAt(new Date().toLocaleTimeString());
      return updated.id || updated.proposal_id;
    }
    const created = await ProposalAPI.create(payload);
    const newId = created.id || created.proposal_id;
    setProposalId(newId);
    setProposalStatus(created.status || created.proposal_status || 'draft');
    setLastSavedAt(new Date().toLocaleTimeString());
    return newId;
  };

  const handleSaveDraft = async () => {
    if (!isAuthenticated) {
      toast.info('Please login to save proposals to the database.');
      return;
    }
    if (proposalId && ['submitted', 'approved'].includes(proposalStatus)) {
      toast.warning('This proposal is already submitted. Click "+ New" to create a new draft.');
      return;
    }
    setSaving(true);
    try {
      await ensureSaved();
      await loadPrevious();
      toast.success('Proposal saved to My Proposals!');
    } catch (err) {
      toast.error(err.message || 'Could not save proposal.');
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
    if (proposalId && ['submitted', 'approved'].includes(proposalStatus)) {
      toast.warning('Submitted proposals cannot be regenerated. Click "+ New" to create a new one.');
      return;
    }
    setGenerating(true);
    try {
      const id = await ensureSaved();
      const res = await AIApi.generateProposal({ proposal_id: id });
      setGeneratedText(res.generated_text || '');
      setServerAiScore(res.ai_score ?? null);
      setUsedGemini(Boolean(res.used_gemini));
      setEditingGenerated(false);
      setLastSavedAt(new Date().toLocaleTimeString());
      await loadPrevious();
      setTimeout(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      toast.success(
        res.used_gemini
          ? '✨ Proposal generated & saved with Gemini AI!'
          : '📄 Proposal generated & saved to My Proposals!'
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
      setProposalStatus('submitted');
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

  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chatMessages, chatLoading]);

  const renderInlineMarkdown = (text) => {
    const parts = String(text || '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={i}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  const handleSendChat = async (customMsg) => {
    const msg = (typeof customMsg === 'string' ? customMsg : chatInput).trim();
    if (!msg) return;
    if (!isAuthenticated) {
      toast.info('Please login to chat with the AI assistant.');
      return;
    }
    if (typeof customMsg !== 'string') setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', text: msg }]);
    const priorHistory = chatHistory.slice(-10);
    setChatLoading(true);
    const context = {
      title: form.title,
      domain: form.domain,
      pi_name: form.pi_name,
      institution: form.institution,
      problem_statement: form.problem_statement,
      objectives: form.objectives,
      methodology: form.methodology,
      budget_total: form.budget_total,
      currency: form.currency,
    };
    try {
      const res = await AIApi.chat(msg, priorHistory, context);
      const reply = res.reply || 'Sorry, I could not generate a response.';
      setGeminiLive(Boolean(res.used_gemini));
      setChatMessages((prev) => [
        ...prev,
        { role: 'bot', text: reply, usedGemini: Boolean(res.used_gemini), model: res.model },
      ]);
      setChatHistory([
        ...priorHistory,
        { role: 'user', parts: [msg] },
        { role: 'model', parts: [reply] },
      ]);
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
            <div ref={previewRef} className="card" style={{ marginTop: '24px' }}>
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
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="badge badge-success">
                      {usedGemini ? '✨ Gemini AI' : '📄 Template Engine'}
                    </span>
                    {proposalId && (
                      <span className="badge badge-blue">
                        ✅ Saved #{proposalId}{lastSavedAt ? ` · ${lastSavedAt}` : ''}
                      </span>
                    )}
                    <span className="badge badge-navy">{proposalStatus.toUpperCase()}</span>
                  </div>
                  <h2 style={{ fontSize: '1.25rem', marginTop: '8px' }}>
                    {form.title || 'Generated Proposal'}
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setEditingGenerated((v) => !v)}
                  >
                    {editingGenerated ? '👁️ Preview' : '✏️ Edit Text'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleSaveDraft}
                    disabled={saving || ['submitted', 'approved'].includes(proposalStatus)}
                  >
                    {saving ? 'Saving…' : '💾 Save Proposal'}
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
                    🖨️ Print
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={handleExport}>
                    ⬇️ Download .txt
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSubmitProposal}
                    disabled={submitting || proposalStatus !== 'draft'}
                  >
                    {submitting
                      ? 'Submitting…'
                      : proposalStatus === 'draft'
                        ? '📤 Submit Proposal'
                        : `✅ ${proposalStatus.toUpperCase()}`}
                  </button>
                </div>
              </div>

              {editingGenerated ? (
                <textarea
                  className="form-control"
                  style={{ minHeight: '420px', fontFamily: 'var(--font)', lineHeight: 1.7 }}
                  value={generatedText}
                  onChange={(e) => setGeneratedText(e.target.value)}
                />
              ) : (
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
              )}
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
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '4px',
              }}
            >
              <h4 style={{ fontSize: '.95rem', margin: 0 }}>💬 AI Chat Assistant</h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className={`badge ${geminiLive ? 'badge-success' : 'badge-warning'}`}>
                  {geminiLive ? '✨ Gemini Live' : '⚡ Local AI'}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ padding: '3px 8px', fontSize: '.74rem' }}
                  onClick={() => setShowKeyBox((v) => !v)}
                  title="Configure Gemini API key"
                >
                  🔑 Key
                </button>
              </div>
            </div>
            <p style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Ask about proposals, funding, or methodology
            </p>

            {showKeyBox && (
              <div
                style={{
                  background: 'var(--bg-pale)',
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  padding: '10px',
                  marginBottom: '10px',
                  fontSize: '.78rem',
                }}
              >
                <div style={{ marginBottom: '6px', color: 'var(--text-mid)' }}>
                  Paste your Gemini API key (
                  <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">
                    Get key ↗
                  </a>
                  ):
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="password"
                    className="form-control"
                    style={{ fontSize: '.8rem', padding: '6px 10px' }}
                    placeholder="AIza..."
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setStoredGeminiKey(geminiKey);
                      refreshAiStatus();
                      setShowKeyBox(false);
                      toast.success(geminiKey.trim() ? 'Gemini API key saved!' : 'Gemini API key cleared.');
                    }}
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
            <div
              ref={chatBoxRef}
              style={{
                height: '240px',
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
                    borderRadius: '10px',
                    padding: '9px 12px',
                    fontSize: '.82rem',
                    lineHeight: 1.55,
                    maxWidth: '92%',
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    background: m.role === 'user' ? 'var(--blue)' : 'var(--white)',
                    color: m.role === 'user' ? 'var(--white)' : 'var(--text-mid)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {m.role === 'bot' ? (
                    <>
                      {renderInlineMarkdown(m.text)}
                      {m.usedGemini !== undefined && (
                        <div
                          style={{
                            fontSize: '.68rem',
                            color: 'var(--text-muted)',
                            marginTop: '6px',
                            opacity: 0.85,
                          }}
                        >
                          {m.usedGemini ? `✨ ${m.model || 'Gemini'}` : '⚡ Local AI'}
                        </div>
                      )}
                    </>
                  ) : (
                    m.text
                  )}
                </div>
              ))}
              {chatLoading && (
                <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>⏳ Thinking…</div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <input
                className="form-control"
                style={{ fontSize: '.85rem' }}
                placeholder="Ask a question…"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleSendChat()}
                disabled={chatLoading}
              >
                Send
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {['Suggest AI grants', 'Methodology tips', 'Budget breakdown', 'Improve AI score'].map((q) => (
                <button
                  key={q}
                  type="button"
                  className="badge badge-blue"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleSendChat(q)}
                  disabled={chatLoading}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Previous Proposals */}
          <div className="card" style={{ marginTop: '20px', padding: '20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
              }}
            >
              <h4 style={{ fontSize: '.95rem', margin: 0 }}>📂 My Proposals ({prevProposals.length})</h4>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleNewProposal}>
                + New
              </button>
            </div>
            {prevProposals.length === 0 ? (
              <p className="text-muted" style={{ fontSize: '.82rem' }}>
                No saved proposals yet.
              </p>
            ) : (
              prevProposals.map((p) => {
                const pid = p.id || p.proposal_id;
                const isSelected = proposalId === pid;
                return (
                  <div
                    key={pid}
                    onClick={() => handleLoadProposal(pid)}
                    style={{
                      padding: '10px',
                      marginBottom: '6px',
                      borderRadius: '8px',
                      border: isSelected ? '1.5px solid var(--blue)' : '1px solid var(--border)',
                      background: isSelected ? 'var(--bg-light)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <div style={{ fontSize: '.85rem', fontWeight: 600, color: 'var(--navy)' }}>
                        {p.title || p.research_title || 'Untitled'}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteProposal(e, pid)}
                        title="Delete proposal"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '.85rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                    <div
                      style={{
                        fontSize: '.75rem',
                        color: 'var(--text-muted)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginTop: '4px',
                      }}
                    >
                      <span>{(p.status || p.proposal_status || 'draft').toUpperCase()}</span>
                      {p.ai_score !== null && p.ai_score !== undefined && <span>Score: {p.ai_score}</span>}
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
