import { STATUSES } from '../constants';

// Summary tiles. Clicking a tile filters the list to that status;
// clicking the active tile again clears the filter.
export default function StatsBar({ stats, activeStatus, followUpDueOnly, onSelectStatus, onToggleFollowUps }) {
  if (!stats) return null;

  return (
    <section className="stats" aria-label="Application summary">
      <button
        type="button"
        className={`stat ${activeStatus === 'all' && !followUpDueOnly ? 'stat--active' : ''}`}
        onClick={() => onSelectStatus('all')}
      >
        <span className="stat__count">{stats.total}</span>
        <span className="stat__label">Total</span>
      </button>

      {STATUSES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={`stat stat--${value} ${activeStatus === value ? 'stat--active' : ''}`}
          onClick={() => onSelectStatus(activeStatus === value ? 'all' : value)}
        >
          <span className="stat__count">{stats.byStatus[value]}</span>
          <span className="stat__label">{label}</span>
        </button>
      ))}

      <button
        type="button"
        className={`stat stat--due ${followUpDueOnly ? 'stat--active' : ''}`}
        onClick={onToggleFollowUps}
        title="Open applications whose follow-up date is today or earlier"
      >
        <span className="stat__count">{stats.followUpsDue}</span>
        <span className="stat__label">Follow-ups due</span>
      </button>
    </section>
  );
}
