import { formatAmount, formatDate } from '../data/sampleData';

export default function OpportunityModal({ opp, isSaved, onClose, onToggleSave, onApply }) {
  if (!opp) return null;

  const id = opp.id || opp.funding_id;
  const domain = opp.domain || opp.research_domain;
  const amount = opp.amount ?? opp.funding_amount ?? 0;
  const deadline = opp.deadline || opp.application_deadline;
  const tags = Array.isArray(opp.tags)
    ? opp.tags
    : String(opp.tags || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{opp.title}</h3>
          <button className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
            {domain && <span className="badge badge-navy">{domain}</span>}
            {(opp.type || opp.opp_type) && (
              <span className="badge badge-blue">{opp.type || opp.opp_type}</span>
            )}
            {opp.country && <span className="badge badge-blue">🌍 {opp.country}</span>}
            {opp.status && <span className="badge badge-success">{opp.status}</span>}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              background: 'var(--bg-pale)',
              padding: '16px',
              borderRadius: 'var(--radius)',
              marginBottom: '18px',
            }}
          >
            <div>
              <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>ORGANIZATION</div>
              <div style={{ fontWeight: 600, color: 'var(--navy)' }}>{opp.organization}</div>
            </div>
            <div>
              <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>FUNDING AMOUNT</div>
              <div style={{ fontWeight: 700, color: 'var(--blue)' }}>
                {formatAmount(amount, opp.currency || '$')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>DEADLINE</div>
              <div style={{ fontWeight: 600, color: 'var(--navy)' }}>{formatDate(deadline)}</div>
            </div>
          </div>

          <h4 style={{ marginBottom: '6px' }}>Description</h4>
          <p style={{ color: 'var(--text-mid)', fontSize: '.92rem', marginBottom: '16px' }}>
            {opp.description || 'No description provided.'}
          </p>

          {opp.eligibility && (
            <>
              <h4 style={{ marginBottom: '6px' }}>Eligibility</h4>
              <p style={{ color: 'var(--text-mid)', fontSize: '.92rem', marginBottom: '16px' }}>
                {opp.eligibility}
              </p>
            </>
          )}

          {tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              {tags.map((tag) => (
                <span key={tag} className="badge badge-blue">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {opp.application_link && (
            <p style={{ fontSize: '.85rem', marginTop: '12px' }}>
              Official Link:{' '}
              <a href={opp.application_link} target="_blank" rel="noreferrer">
                {opp.application_link}
              </a>
            </p>
          )}
        </div>

        <div
          style={{
            padding: '16px 28px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <button className="btn btn-primary" onClick={() => onApply(opp)}>
            ✍️ Apply / Write Proposal
          </button>
          <button
            className={`btn ${isSaved ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => onToggleSave(id, isSaved)}
          >
            {isSaved ? '🔖 Saved' : '🔖 Save'}
          </button>
          <button className="btn btn-outline" style={{ marginLeft: 'auto' }} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
