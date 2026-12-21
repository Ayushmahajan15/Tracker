import { STATUSES } from '../constants';
import { formatDate, isDue } from '../utils/dates';

export default function ApplicationCard({ application, busy, onStatusChange, onEdit, onDelete }) {
  const { company, role, status, location, jobUrl, appliedDate, followUpDate, notes } = application;
  const open = status !== 'offer' && status !== 'rejected';
  const followUpDue = open && isDue(followUpDate);

  return (
    <article className={`card card--${status}`} aria-busy={busy}>
      <header className="card__header">
        <div>
          <h3 className="card__company">{company}</h3>
          <p className="card__role">{role}</p>
        </div>

        {/* Quick status change without opening the edit form. */}
        <select
          className={`badge badge--${status}`}
          aria-label={`Status for ${company}`}
          value={status}
          disabled={busy}
          onChange={(e) => onStatusChange(application, e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </header>

      <dl className="card__meta">
        {location && (
          <div><dt>Location</dt><dd>{location}</dd></div>
        )}
        <div><dt>Applied</dt><dd>{formatDate(appliedDate)}</dd></div>
        {followUpDate && (
          <div>
            <dt>Follow up</dt>
            <dd className={followUpDue ? 'due' : ''}>
              {formatDate(followUpDate)}{followUpDue && ' · due'}
            </dd>
          </div>
        )}
      </dl>

      {notes && <p className="card__notes">{notes}</p>}

      <footer className="card__actions">
        {jobUrl && (
          <a href={jobUrl} target="_blank" rel="noopener noreferrer" className="btn btn--link">
            Job posting ↗
          </a>
        )}
        <span className="spacer" />
        <button type="button" className="btn" onClick={() => onEdit(application)} disabled={busy}>
          Edit
        </button>
        <button type="button" className="btn btn--danger" onClick={() => onDelete(application)} disabled={busy}>
          Delete
        </button>
      </footer>
    </article>
  );
}
