import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AIApi,
  getStoredGeminiKey,
  setStoredGeminiKey,
  getStoredGeminiModel,
  setStoredGeminiModel,
} from '../services/api';

const DEFAULT_WELCOME = {
  role: 'bot',
  text: "👋 Hi! I'm your Gemini AI research assistant. Ask me about matching grants, proposals, methodology, or budgets.",
};

const DEFAULT_SUGGESTIONS = [
  'Suggest AI grants',
  'Draft a problem statement',
  'Methodology tips',
  'Budget breakdown',
];

function renderInlineMarkdown(text) {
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
}

export function GeminiChatPanel({
  context = null,
  suggestions = DEFAULT_SUGGESTIONS,
  chatHeight = '240px',
  subtitle = 'Ask about proposals, funding, or methodology',
  onClose = null,
  onStatusChange = null,
}) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const chatBoxRef = useRef(null);

  const [chatHistory, setChatHistory] = useState([]);
  const [chatMessages, setChatMessages] = useState([DEFAULT_WELCOME]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [geminiLive, setGeminiLive] = useState(false);
  const [activeModel, setActiveModel] = useState(null);
  const [availableModels, setAvailableModels] = useState([]);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => getStoredGeminiKey());
  const [selectedModel, setSelectedModel] = useState(() => getStoredGeminiModel());
  const [verifyingKey, setVerifyingKey] = useState(false);

  const refreshAiStatus = () => {
    AIApi.status()
      .then((s) => {
        const live = Boolean(s?.gemini_available);
        setGeminiLive(live);
        setActiveModel(s?.model || null);
        if (Array.isArray(s?.available_models)) {
          setAvailableModels(s.available_models);
        }
        if (onStatusChange) onStatusChange(live, s?.model || null);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshAiStatus();
    const syncKey = () => {
      setGeminiKey(getStoredGeminiKey());
      setSelectedModel(getStoredGeminiModel());
      refreshAiStatus();
    };
    window.addEventListener('rfp:gemini-key-updated', syncKey);
    return () => window.removeEventListener('rfp:gemini-key-updated', syncKey);
  }, []);

  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chatMessages, chatLoading]);

  const handleSaveKey = async () => {
    const trimmedKey = geminiKey.trim();
    setStoredGeminiKey(trimmedKey);
    setStoredGeminiModel(selectedModel);

    if (!trimmedKey) {
      window.dispatchEvent(new Event('rfp:gemini-key-updated'));
      refreshAiStatus();
      setShowKeyBox(false);
      toast.info('Custom Gemini API key cleared.');
      return;
    }

    setVerifyingKey(true);
    try {
      const check = await AIApi.verifyKey(trimmedKey);
      if (check?.valid) {
        if (Array.isArray(check.models)) setAvailableModels(check.models);
        const chosen = selectedModel || check.active_model;
        setActiveModel(chosen || null);
        setGeminiLive(true);
        window.dispatchEvent(new Event('rfp:gemini-key-updated'));
        setShowKeyBox(false);
        toast.success(`Gemini connected! Model: ${chosen || 'Auto'}`);
      } else {
        toast.error(check?.error || 'Could not verify Gemini API key.');
        refreshAiStatus();
      }
    } catch (err) {
      toast.error(err.message || 'Key verification failed.');
    } finally {
      setVerifyingKey(false);
    }
  };

  const handleClearChat = () => {
    setChatHistory([]);
    setChatMessages([DEFAULT_WELCOME]);
  };

  const handleSendChat = async (customMsg) => {
    const msg = (typeof customMsg === 'string' ? customMsg : chatInput).trim();
    if (!msg) return;
    if (!isAuthenticated) {
      toast.info('Please login to chat with the Gemini AI assistant.');
      return;
    }
    if (typeof customMsg !== 'string') setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', text: msg }]);
    const priorHistory = chatHistory.slice(-10);
    setChatLoading(true);
    try {
      const res = await AIApi.chat(msg, priorHistory, context);
      const reply = res.reply || 'Sorry, I could not generate a response.';
      const usedGem = Boolean(res.used_gemini);
      setGeminiLive(usedGem);
      if (res.model) setActiveModel(res.model);
      if (onStatusChange) onStatusChange(usedGem, res.model || null);
      setChatMessages((prev) => [
        ...prev,
        { role: 'bot', text: reply, usedGemini: usedGem, model: res.model },
      ]);
      if (!String(reply).startsWith('⚠️')) {
        setChatHistory([
          ...priorHistory,
          { role: 'user', parts: [msg] },
          { role: 'model', parts: [reply] },
        ]);
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'bot', text: `❌ ${err.message || 'Chat unavailable.'}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '4px',
        }}
      >
        <h4 style={{ fontSize: '.95rem', margin: 0 }}>✨ Gemini AI Chatbot</h4>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            className={`badge ${geminiLive ? 'badge-success' : 'badge-warning'}`}
            title={
              geminiLive
                ? `Connected to ${activeModel || 'Gemini API'}`
                : 'Using Local AI fallback — click Key to connect Gemini API'
            }
          >
            {geminiLive ? `✨ ${activeModel || 'Gemini Live'}` : '⚡ Local AI'}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ padding: '3px 8px', fontSize: '.74rem' }}
            onClick={() => setShowKeyBox((v) => !v)}
            title="Configure Gemini API key & model"
          >
            🔑 Key / Model
          </button>
          {chatHistory.length > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '3px 7px', fontSize: '.74rem' }}
              onClick={handleClearChat}
              title="Clear conversation"
            >
              ↺
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '3px 8px', fontSize: '.74rem' }}
              onClick={onClose}
              aria-label="Close chatbot"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <p style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
        {subtitle}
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
            Gemini API Key (
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">
              Get free key ↗
            </a>
            ):
          </div>
          <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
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
              onClick={handleSaveKey}
              disabled={verifyingKey}
            >
              {verifyingKey ? 'Verifying…' : 'Save'}
            </button>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '4px', color: 'var(--text-mid)' }}>
              Gemini Model:
            </label>
            <select
              className="form-control form-select"
              style={{ fontSize: '.78rem', padding: '5px 10px' }}
              value={selectedModel}
              onChange={(e) => {
                const m = e.target.value;
                setSelectedModel(m);
                setStoredGeminiModel(m);
                window.dispatchEvent(new Event('rfp:gemini-key-updated'));
                refreshAiStatus();
              }}
            >
              <option value="">Auto (Best Supported via ListModels)</option>
              {availableModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {!isAuthenticated ? (
        <div
          style={{
            background: 'var(--bg-pale)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '18px',
            textAlign: 'center',
            fontSize: '.85rem',
            color: 'var(--text-mid)',
          }}
        >
          <p style={{ marginBottom: '12px' }}>
            Sign in to chat with Gemini AI about funding opportunities and research proposals.
          </p>
          <Link to="/login" className="btn btn-primary btn-sm">
            Login to Chat
          </Link>
        </div>
      ) : (
        <>
          <div
            ref={chatBoxRef}
            style={{
              height: chatHeight,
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
                        {m.usedGemini
                          ? `✨ ${m.model || 'Gemini'}`
                          : '⚡ Local AI · Add key in 🔑 Key / Model for Gemini'}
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
              placeholder="Ask Gemini AI a question…"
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
            {suggestions.map((q) => (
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
        </>
      )}
    </div>
  );
}

export default function FloatingGeminiChatbot() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // ProposalBuilderPage already displays the docked GeminiChatPanel in its right sidebar
  if (location.pathname === '/proposals') {
    return null;
  }

  const context = {
    domain: user?.research_domain || user?.domain || '',
    pi_name: user?.full_name || user?.name || '',
    institution: user?.institution || '',
  };

  return (
    <div className="gemini-widget-root">
      {open && (
        <div className="gemini-drawer" role="dialog" aria-label="Gemini AI Chatbot">
          <GeminiChatPanel
            context={context}
            chatHeight="280px"
            subtitle="Research funding & proposal assistant across your workspace"
            onClose={() => setOpen(false)}
          />
        </div>
      )}
      <button
        type="button"
        className="gemini-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close Gemini AI Chatbot' : 'Open Gemini AI Chatbot'}
      >
        <span>{open ? '✕' : '✨'}</span>
        <span>{open ? 'Close AI' : 'Gemini AI'}</span>
      </button>
    </div>
  );
}
