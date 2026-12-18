import { daysUntil, formatAmount, formatDate } from '../data/sampleData';

function DeadlineBadge({ deadline }) {
  const days = daysUntil(deadline);
  if (days === null) return <span className="badge badge-blue">Open</span>;
  if (days < 0) return <span className="badge badge-danger">Closed</span>;
  if (days <= 14) return <span className="badge badge-warning">⚠️ {days}d left</span>;
  if (days <= 30) return <span className="badge badge-blue">{days}d left</span>;
  return <span className="badge badge-success">📅 {formatDate(deadline)}</span>;
}

export default function OpportunityCard({ opp, isSaved, onToggleSave, onViewDetails, onApply }) {
  const id = opp.id || opp.funding_id;
  const domain = opp.domain || opp.research_domain;
  const amount = opp.amount ?? opp.funding_amount ?? 0;
  const deadline = opp.deadline || opp.application_deadline;
  const oppType = opp.type || opp.opp_type || 'Grant';

  return (
    <div className="opp-card">
      <div className="opp-card-header">
        <div>
          <div className="opp-card-title">{opp.title}</div>
          <div className="opp-card-org">🏛️ {opp.organization}</div>
        </div>
        <span className="badge badge-blue">{oppType}</span>
      </div>

      {opp.match_score !== undefined && (
        <div>
          <span className="badge badge-success">🤖 {opp.match_score}% AI Match</span>
        </div>
      )}

      <p style={{ fontSize: '.88rem', color: 'var(--text-mid)', lineHeight: 1.55 }}>
        {opp.description || 'Research funding opportunity.'}
      </p>

      <div className="opp-card-meta">
        {domain && <span className="badge badge-navy">{domain}</span>}
        {opp.country && <span className="badge badge-blue">🌍 {opp.country}</span>}
        <DeadlineBadge deadline={deadline} />
      </div>

      <div className="opp-card-amount">{formatAmount(amount, opp.currency || '$')}</div>

      <div className="opp-card-actions">
        <button className="btn btn-primary btn-sm" onClick={() => onViewDetails(opp)}>
          View Details
        </button>
        <button
          className={`btn btn-sm ${isSaved ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => onToggleSave(id, isSaved)}
        >
          {isSaved ? '🔖 Saved' : '🔖 Save'}
        </button>
        <button className="btn btn-outline btn-sm" onClick={() => onApply(opp)}>
          ✍️ Apply
        </button>
      </div>
    </div>
  );
}
