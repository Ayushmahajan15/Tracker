import { SORT_OPTIONS, STATUSES } from '../constants';

export default function Toolbar({ search, status, sort, onSearchChange, onStatusChange, onSortChange, onAdd }) {
  return (
    <div className="toolbar">
      <input
        type="search"
        className="input toolbar__search"
        placeholder="Search company, role or location…"
        aria-label="Search applications"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />

      <select
        className="input"
        aria-label="Filter by status"
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
      >
        <option value="all">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>

      <select
        className="input"
        aria-label="Sort applications"
        value={sort}
        onChange={(e) => onSortChange(e.target.value)}
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      <button type="button" className="btn btn--primary" onClick={onAdd}>
        + Add application
      </button>
    </div>
  );
}
