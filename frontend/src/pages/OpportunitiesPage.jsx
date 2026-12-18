import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import OpportunityCard from '../components/OpportunityCard';
import OpportunityModal from '../components/OpportunityModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AIApi, FundingAPI } from '../services/api';
import { RESEARCH_DOMAINS, SAMPLE_OPPORTUNITIES } from '../data/sampleData';

export default function OpportunitiesPage() {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(() => searchParams.get('q') || '');
  const [domain, setDomain] = useState(() => searchParams.get('domain') || '');
  const [country, setCountry] = useState(() => searchParams.get('country') || '');
  const [oppType, setOppType] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [amountRange, setAmountRange] = useState('');
  const [sort, setSort] = useState('deadline_asc');
  const [savedOnly, setSavedOnly] = useState(() => searchParams.get('filter') === 'saved');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [savedIds, setSavedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOpp, setSelectedOpp] = useState(null);

  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResults, setAiResults] = useState(null);

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setDomain(searchParams.get('domain') || '');
    setCountry(searchParams.get('country') || '');
    setSavedOnly(searchParams.get('filter') === 'saved');
    setPage(1);
  }, [searchParams]);

  const parseAmountRange = (range) => {
    if (!range) return {};
    if (range === '1000000+') return { amount_min: 1000000 };
    const [min, max] = range.split('-').map(Number);
    return { amount_min: min, amount_max: max };
  };

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    try {
      if (savedOnly) {
        if (!isAuthenticated) {
          setItems([]);
          setTotal(0);
          setTotalPages(1);
          setLoading(false);
          return;
        }
        const res = await FundingAPI.getSaved({ page, per_page: 12 });
        const list = res.data || [];
        setItems(list);
        setTotal(res.total ?? list.length);
        setTotalPages(res.total_pages || 1);
        setSavedIds(list.map((o) => o.id || o.funding_id));
      } else {
        const res = await FundingAPI.list({
          q: q.trim(),
          domain,
          country,
          type: oppType,
          eligibility,
          sort,
          page,
          per_page: 12,
          ...parseAmountRange(amountRange),
        });
        const list = res.data || [];
        setItems(list);
        setTotal(res.total ?? list.length);
        setTotalPages(res.total_pages || 1);
        setSavedIds(list.filter((o) => o.is_saved).map((o) => o.id || o.funding_id));
      }
    } catch {
      const filtered = SAMPLE_OPPORTUNITIES.filter((o) => {
        if (q && !`${o.title} ${o.organization} ${o.description}`.toLowerCase().includes(q.toLowerCase()))
          return false;
        if (domain && o.domain !== domain) return false;
        if (country && o.country !== country) return false;
        if (oppType && o.type !== oppType) return false;
        return true;
      });
      setItems(filtered);
      setTotal(filtered.length);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [q, domain, country, oppType, eligibility, amountRange, sort, savedOnly, page, isAuthenticated]);

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  const handleToggleSave = async (id, currentlySaved) => {
    if (!isAuthenticated) {
      toast.info('Please login to save opportunities.');
      return;
    }
    try {
      if (currentlySaved) {
        await FundingAPI.unsave(id);
        setSavedIds((prev) => prev.filter((x) => x !== id));
        toast.info('Removed from saved.');
        if (savedOnly) fetchOpportunities();
      } else {
        await FundingAPI.save(id);
        setSavedIds((prev) => [...new Set([...prev, id])]);
        toast.success('Opportunity saved!');
      }
    } catch (err) {
      toast.error(err.message || 'Could not update saved status.');
    }
  };

  const handleApply = (opp) => {
    const id = opp.id || opp.funding_id;
    navigate(`/proposals?from=${id}`);
  };

  const clearFilters = () => {
    setQ('');
    setDomain('');
    setCountry('');
    setOppType('');
    setEligibility('');
    setAmountRange('');
    setSavedOnly(false);
    setPage(1);
    setSearchParams({});
  };

  const runAIRecommend = async (customQuery) => {
    if (!isAuthenticated) {
      toast.info('Please login to use AI TF-IDF recommendations.');
      return;
    }
    const queryText = (customQuery ?? aiQuery).trim();
    if (!queryText) {
      toast.warning('Describe your research topic first.');
      return;
    }
    setAiLoading(true);
    try {
      const data = await AIApi.recommend(queryText, 6);
      setAiResults(data);
      toast.success(`Found ${data.results?.length || 0} AI-matched grants!`);
    } catch (err) {
      toast.error(err.message || 'Could not generate AI recommendations.');
    } finally {
      setAiLoading(false);
    }
  };

  const useProfileReco = () => {
    const profileText = [user?.research_domain || user?.domain, user?.interests]
      .filter(Boolean)
      .join(' ');
    if (!profileText) {
      toast.info('Add your research domain or interests in Profile first.');
      return;
    }
    setAiQuery(profileText);
    runAIRecommend(profileText);
  };

  return (
    <AppShell savedCount={savedIds.length} oppCount={total}>
      <div className="page-header">
        <div className="breadcrumb">
          <Link to="/dashboard">Dashboard</Link> <span>›</span> <span>Funding Opportunities</span>
        </div>
        <h1>🔍 Funding Opportunities</h1>
        <p>Discover {total} curated research funding opportunities</p>
      </div>

      {/* Search */}
      <div className="search-bar" style={{ maxWidth: '640px', marginBottom: '20px' }}>
        <span>🔍</span>
        <input
          type="text"
          placeholder="Search by title, organization, keyword…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <button className="btn btn-primary btn-sm" onClick={fetchOpportunities}>
          Search
        </button>
      </div>

      {/* Filters */}
      <div className="filters-row">
        <select
          className="filter-select"
          value={domain}
          onChange={(e) => {
            setDomain(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Domains</option>
          {RESEARCH_DOMAINS.filter((d) => d !== 'Other').map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={amountRange}
          onChange={(e) => {
            setAmountRange(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any Amount</option>
          <option value="0-100000">Up to $100K</option>
          <option value="100000-500000">$100K – $500K</option>
          <option value="500000-1000000">$500K – $1M</option>
          <option value="1000000+">Over $1M</option>
        </select>

        <select
          className="filter-select"
          value={eligibility}
          onChange={(e) => {
            setEligibility(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Eligibility</option>
          <option>PhD Students</option>
          <option>Researchers</option>
          <option>Professors</option>
          <option>Early Career</option>
          <option>Faculty</option>
        </select>

        <select
          className="filter-select"
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Regions</option>
          <option>USA</option>
          <option>EU</option>
          <option>India</option>
          <option>UK</option>
          <option>Global</option>
        </select>

        <select
          className="filter-select"
          value={oppType}
          onChange={(e) => {
            setOppType(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Types</option>
          <option>Federal Grant</option>
          <option>International Grant</option>
          <option>Industry Grant</option>
          <option>Academic Grant</option>
          <option>Government Grant</option>
          <option>Private Grant</option>
        </select>

        <button className="btn btn-outline btn-sm" onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      {/* AI Recommend Box */}
      <div
        style={{
          marginBottom: '22px',
          background: 'var(--white)',
          borderRadius: 'var(--radius-lg)',
          padding: '16px 20px',
          border: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '.88rem', fontWeight: 700, color: 'var(--navy)' }}>
            🧠 AI TF-IDF Recommendations
          </div>
          <input
            type="text"
            className="form-control"
            style={{ flex: 1, minWidth: '220px', fontSize: '.88rem' }}
            placeholder="Describe your research (e.g. machine learning for healthcare)…"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runAIRecommend()}
          />
          <button
            className="btn btn-primary btn-sm"
            onClick={() => runAIRecommend()}
            disabled={aiLoading}
          >
            {aiLoading ? 'Matching…' : 'Find Matches'}
          </button>
          <button className="btn btn-outline btn-sm" onClick={useProfileReco}>
            Use My Profile
          </button>
        </div>

        {aiResults && (
          <div style={{ marginTop: '16px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
              }}
            >
              <strong style={{ fontSize: '.88rem', color: 'var(--navy)' }}>
                🤖 Top Matches ({aiResults.nlp_pipeline || 'TF-IDF'})
              </strong>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => setAiResults(null)}
              >
                ✕ Close
              </button>
            </div>
            {aiResults.results?.length ? (
              <div className="opp-grid">
                {aiResults.results.map((opp) => {
                  const id = opp.id || opp.funding_id;
                  return (
                    <OpportunityCard
                      key={`ai-${id}`}
                      opp={opp}
                      isSaved={savedIds.includes(id)}
                      onToggleSave={handleToggleSave}
                      onViewDetails={setSelectedOpp}
                      onApply={handleApply}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="text-muted" style={{ fontSize: '.85rem' }}>
                No matching grants found for that description. Try broader keywords.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Results Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '18px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <span style={{ fontSize: '.9rem', color: 'var(--text-muted)' }}>
          Showing <strong>{items.length}</strong> of <strong>{total}</strong> opportunities
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <select
            className="filter-select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="deadline_asc">Deadline: Soonest</option>
            <option value="deadline_desc">Deadline: Latest</option>
            <option value="amount_desc">Amount: High → Low</option>
            <option value="amount_asc">Amount: Low → High</option>
            <option value="title_asc">Title: A → Z</option>
          </select>
          <button
            className={`btn btn-sm ${savedOnly ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setSavedOnly((v) => !v);
              setPage(1);
            }}
          >
            🔖 Saved Only
          </button>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }} />
          <p className="text-muted">Loading funding opportunities…</p>
        </div>
      ) : items.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>🔍</div>
          <h3>No opportunities found</h3>
          <p className="text-muted" style={{ marginTop: '6px' }}>
            {savedOnly
              ? 'Save opportunities to see them here.'
              : 'Try adjusting your search or filters.'}
          </p>
        </div>
      ) : (
        <div className="opp-grid">
          {items.map((opp) => {
            const id = opp.id || opp.funding_id;
            return (
              <OpportunityCard
                key={id}
                opp={opp}
                isSaved={savedIds.includes(id) || Boolean(opp.is_saved)}
                onToggleSave={handleToggleSave}
                onViewDetails={setSelectedOpp}
                onApply={handleApply}
              />
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '28px' }}>
          <button
            className="btn btn-outline btn-sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            ← Prev
          </button>
          <span style={{ alignSelf: 'center', fontSize: '.9rem', color: 'var(--text-muted)' }}>
            Page {page} of {totalPages}
          </span>
          <button
            className="btn btn-outline btn-sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next →
          </button>
        </div>
      )}

      <OpportunityModal
        opp={selectedOpp}
        isSaved={
          selectedOpp
            ? savedIds.includes(selectedOpp.id || selectedOpp.funding_id) ||
              Boolean(selectedOpp.is_saved)
            : false
        }
        onClose={() => setSelectedOpp(null)}
        onToggleSave={handleToggleSave}
        onApply={handleApply}
      />
    </AppShell>
  );
}
