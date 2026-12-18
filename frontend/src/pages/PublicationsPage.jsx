import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PublicationAPI } from '../services/api';

const PUB_TYPES = [
  'Journal Article',
  'Conference Paper',
  'Book Chapter',
  'Preprint',
  'Patent',
  'Thesis',
  'Other',
];

const EMPTY_FORM = {
  id: null,
  title: '',
  authors: '',
  venue: '',
  publication_year: String(new Date().getFullYear()),
  publication_type: 'Journal Article',
  doi: '',
  url: '',
  citation_count: '0',
  tags: '',
  abstract: '',
};

export default function PublicationsPage() {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    authors: user?.full_name || '',
  });

  const loadPublications = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const data = await PublicationAPI.list({
        q: q.trim(),
        type: typeFilter,
      });
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load publications.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, q, typeFilter, toast]);

  useEffect(() => {
    loadPublications();
  }, [loadPublications]);

  const stats = useMemo(() => {
    const totalCitations = items.reduce((s, p) => s + (Number(p.citation_count) || 0), 0);
    const journals = items.filter((p) => p.publication_type === 'Journal Article').length;
    const conferences = items.filter((p) => p.publication_type === 'Conference Paper').length;
    return {
      total: items.length,
      citations: totalCitations,
      journals,
      conferences,
    };
  }, [items]);

  const openAdd = () => {
    setForm({
      ...EMPTY_FORM,
      authors: user?.full_name || '',
    });
    setModalOpen(true);
  };

  const openEdit = (pub) => {
    setForm({
      id: pub.id || pub.publication_id,
      title: pub.title || '',
      authors: pub.authors || '',
      venue: pub.venue || '',
      publication_year: pub.publication_year ? String(pub.publication_year) : '',
      publication_type: pub.publication_type || 'Journal Article',
      doi: pub.doi || '',
      url: pub.url || '',
      citation_count: String(pub.citation_count ?? 0),
      tags: Array.isArray(pub.tags) ? pub.tags.join(', ') : pub.tags || '',
      abstract: pub.abstract || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Publication title is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        authors: form.authors.trim(),
        venue: form.venue.trim(),
        publication_year: form.publication_year ? Number(form.publication_year) : null,
        publication_type: form.publication_type,
        doi: form.doi.trim(),
        url: form.url.trim(),
        citation_count: form.citation_count ? Number(form.citation_count) : 0,
        tags: form.tags.trim(),
        abstract: form.abstract.trim(),
      };
      if (form.id) {
        await PublicationAPI.update(form.id, payload);
        toast.success('Publication updated!');
      } else {
        await PublicationAPI.create(payload);
        toast.success('Publication added!');
      }
      setModalOpen(false);
      loadPublications();
    } catch (err) {
      toast.error(err.message || 'Could not save publication.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this publication?')) return;
    try {
      await PublicationAPI.remove(id);
      toast.info('Publication deleted.');
      loadPublications();
    } catch (err) {
      toast.error(err.message || 'Could not delete publication.');
    }
  };

  const handleCopyCitation = async (pub) => {
    const authors = pub.authors || user?.full_name || 'Author';
    const year = pub.publication_year ? `(${pub.publication_year}).` : '';
    const venue = pub.venue ? ` ${pub.venue}.` : '';
    const doi = pub.doi ? ` https://doi.org/${pub.doi.replace(/^https?:\/\/doi\.org\//i, '')}` : '';
    const citation = `${authors} ${year} ${pub.title}.${venue}${doi}`.replace(/\s+/g, ' ').trim();
    try {
      await navigator.clipboard.writeText(citation);
      toast.success('Citation copied to clipboard!');
    } catch {
      toast.info(citation);
    }
  };

  return (
    <AppShell>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div className="breadcrumb">
            <Link to="/dashboard">Dashboard</Link> <span>›</span> <span>My Publications</span>
          </div>
          <h1>📚 My Publications</h1>
          <p>Track your research papers, journals, conferences, citations, and DOIs</p>
        </div>
        {isAuthenticated && (
          <button className="btn btn-primary" onClick={openAdd}>
            + Add Publication
          </button>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="alert alert-info">
          <span>ℹ️</span>
          <span>
            Please <Link to="/login">login</Link> to manage your publications.
          </span>
        </div>
      ) : (
        <>
          <div className="grid-4 mb-3">
            <div className="stat-card">
              <div className="stat-icon">📚</div>
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Total Publications</div>
            </div>
            <div className="stat-card" style={{ borderLeftColor: 'var(--success)' }}>
              <div className="stat-icon">📈</div>
              <div className="stat-value">{stats.citations}</div>
              <div className="stat-label">Total Citations</div>
            </div>
            <div className="stat-card" style={{ borderLeftColor: 'var(--navy)' }}>
              <div className="stat-icon">📰</div>
              <div className="stat-value">{stats.journals}</div>
              <div className="stat-label">Journal Articles</div>
            </div>
            <div className="stat-card" style={{ borderLeftColor: 'var(--warning)' }}>
              <div className="stat-icon">🎤</div>
              <div className="stat-value">{stats.conferences}</div>
              <div className="stat-label">Conference Papers</div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              alignItems: 'center',
              marginBottom: '22px',
            }}
          >
            <div className="search-bar" style={{ flex: 1, minWidth: '240px', maxWidth: '520px' }}>
              <span>🔍</span>
              <input
                type="text"
                placeholder="Search title, authors, venue, DOI, tag…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>

            <select
              className="filter-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All Types</option>
              {PUB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
              <div className="spinner" style={{ margin: '0 auto 12px' }} />
              <p className="text-muted">Loading publications…</p>
            </div>
          ) : items.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '52px 24px' }}>
              <div style={{ fontSize: '2.8rem', marginBottom: '12px' }}>📚</div>
              <h3>No publications added yet</h3>
              <p className="text-muted" style={{ margin: '8px 0 20px' }}>
                Add your published papers, patents, or preprints to strengthen your researcher profile.
              </p>
              <button className="btn btn-primary" onClick={openAdd}>
                + Add Your First Publication
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {items.map((pub) => {
                const pid = pub.id || pub.publication_id;
                const doiHref = pub.doi
                  ? pub.doi.startsWith('http')
                    ? pub.doi
                    : `https://doi.org/${pub.doi}`
                  : null;
                return (
                  <div key={pid} className="card" style={{ padding: '22px 26px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '240px' }}>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                          <span className="badge badge-blue">{pub.publication_type}</span>
                          {pub.publication_year && (
                            <span className="badge badge-navy">{pub.publication_year}</span>
                          )}
                          <span className="badge badge-success">
                            📈 {pub.citation_count || 0} Citations
                          </span>
                        </div>
                        <h3 style={{ fontSize: '1.08rem', marginBottom: '6px' }}>{pub.title}</h3>
                        {pub.authors && (
                          <div style={{ fontSize: '.88rem', color: 'var(--text-mid)' }}>
                            👥 {pub.authors}
                          </div>
                        )}
                        {pub.venue && (
                          <div style={{ fontSize: '.85rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            🏛️ {pub.venue}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleCopyCitation(pub)}
                        >
                          📋 Cite
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => openEdit(pub)}>
                          ✏️ Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(pid)}
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>

                    {pub.abstract && (
                      <p
                        style={{
                          fontSize: '.88rem',
                          color: 'var(--text-mid)',
                          marginTop: '12px',
                          lineHeight: 1.6,
                        }}
                      >
                        {pub.abstract}
                      </p>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                        marginTop: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {(pub.tags || []).map((t) => (
                          <span key={t} className="badge badge-blue">
                            #{t}
                          </span>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '14px', fontSize: '.84rem' }}>
                        {doiHref && (
                          <a href={doiHref} target="_blank" rel="noreferrer">
                            DOI: {pub.doi} ↗
                          </a>
                        )}
                        {pub.url && (
                          <a href={pub.url} target="_blank" rel="noreferrer">
                            View Paper ↗
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <div className="modal" onClick={() => setModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{form.id ? 'Edit Publication' : 'Add Publication'}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Title *</label>
                <input
                  className="form-control"
                  required
                  placeholder="Full title of the paper or publication"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Authors</label>
                <input
                  className="form-control"
                  placeholder="e.g. Santosh K C, Anika Sharma"
                  value={form.authors}
                  onChange={(e) => setForm((p) => ({ ...p, authors: e.target.value }))}
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Journal / Conference / Venue</label>
                  <input
                    className="form-control"
                    placeholder="e.g. IEEE Transactions on Medical Imaging"
                    value={form.venue}
                    onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Publication Type</label>
                  <select
                    className="form-control form-select"
                    value={form.publication_type}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, publication_type: e.target.value }))
                    }
                  >
                    {PUB_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Year</label>
                  <input
                    type="number"
                    className="form-control"
                    min="1900"
                    max="2100"
                    value={form.publication_year}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, publication_year: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Citations</label>
                  <input
                    type="number"
                    className="form-control"
                    min="0"
                    value={form.citation_count}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, citation_count: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">DOI</label>
                  <input
                    className="form-control"
                    placeholder="10.1109/TMI.2025.0001"
                    value={form.doi}
                    onChange={(e) => setForm((p) => ({ ...p, doi: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Paper URL</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://ieeexplore.ieee.org/..."
                    value={form.url}
                    onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Keywords / Tags (comma-separated)</label>
                <input
                  className="form-control"
                  placeholder="Medical Imaging, Deep Learning, AI"
                  value={form.tags}
                  onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Abstract / Summary</label>
                <textarea
                  className="form-control"
                  placeholder="Brief summary of the publication…"
                  value={form.abstract}
                  onChange={(e) => setForm((p) => ({ ...p, abstract: e.target.value }))}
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
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : '💾 Save Publication'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
