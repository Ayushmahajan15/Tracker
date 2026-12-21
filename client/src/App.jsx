import { useCallback, useEffect, useState } from 'react';
import { createApplication, deleteApplication, updateApplication } from './api/applications';
import ApplicationCard from './components/ApplicationCard';
import ApplicationForm from './components/ApplicationForm';
import Pagination from './components/Pagination';
import StatsBar from './components/StatsBar';
import Toolbar from './components/Toolbar';
import { PAGE_SIZE, STATUS_LABELS } from './constants';
import { useApplications } from './hooks/useApplications';
import { useDebouncedValue } from './hooks/useDebouncedValue';

export default function App() {
  // Filter state
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [followUpDue, setFollowUpDue] = useState(false);
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchInput.trim());

  // UI state
  const [editing, setEditing] = useState(null); // null = closed, {} = new, object = edit
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null); // { type: 'success' | 'error', text }

  const { applications, pagination, stats, loading, error, reload } = useApplications({
    status,
    search,
    sort,
    page,
    limit: PAGE_SIZE,
    followUpDue,
  });

  // Any filter change starts again from page 1. Adjusting state during render
  // (instead of in an effect) avoids fetching the old page first.
  const filterKey = `${status}|${search}|${sort}|${followUpDue}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  // Success messages disappear after a few seconds.
  useEffect(() => {
    if (notice?.type !== 'success') return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const closeForm = useCallback(() => setEditing(null), []);

  async function handleSave(values) {
    if (editing?._id) {
      await updateApplication(editing._id, values);
      setNotice({ type: 'success', text: `Updated ${values.company}` });
    } else {
      await createApplication(values);
      setNotice({ type: 'success', text: `Added ${values.company}` });
    }
    // Errors thrown above propagate to the form, which shows them inline.
    setEditing(null);
    reload();
  }

  async function handleStatusChange(application, newStatus) {
    setBusyId(application._id);
    try {
      await updateApplication(application._id, { status: newStatus });
      setNotice({ type: 'success', text: `${application.company} moved to ${STATUS_LABELS[newStatus]}` });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(application) {
    if (!window.confirm(`Delete the application to ${application.company}? This cannot be undone.`)) return;
    setBusyId(application._id);
    try {
      await deleteApplication(application._id);
      setNotice({ type: 'success', text: `Deleted ${application.company}` });
      // Deleting the only item on a later page would leave it empty: step back.
      if (applications.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  function selectStatus(value) {
    setStatus(value);
    setFollowUpDue(false);
  }

  const hasFilters = status !== 'all' || search || followUpDue;

  return (
    <div className="app">
      <header className="app__header">
        <h1>Job Application Tracker</h1>
        <p>Keep every application, interview and follow-up in one place.</p>
      </header>

      <StatsBar
        stats={stats}
        activeStatus={status}
        followUpDueOnly={followUpDue}
        onSelectStatus={selectStatus}
        onToggleFollowUps={() => setFollowUpDue((v) => !v)}
      />

      <Toolbar
        search={searchInput}
        status={status}
        sort={sort}
        onSearchChange={setSearchInput}
        onStatusChange={setStatus}
        onSortChange={setSort}
        onAdd={() => setEditing({})}
      />

      {notice && (
        <div className={`alert alert--${notice.type}`} role="status">
          {notice.text}
          <button type="button" className="alert__close" aria-label="Dismiss" onClick={() => setNotice(null)}>×</button>
        </div>
      )}

      {error ? (
        <div className="alert alert--error">
          {error}
          <button type="button" className="btn" onClick={reload}>Retry</button>
        </div>
      ) : loading && applications.length === 0 ? (
        <p className="empty">Loading…</p>
      ) : applications.length === 0 ? (
        <div className="empty">
          {hasFilters ? (
            <p>No applications match these filters.</p>
          ) : (
            <>
              <p>No applications yet.</p>
              <button type="button" className="btn btn--primary" onClick={() => setEditing({})}>
                Add your first application
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          {followUpDue && <p className="hint">Showing open applications with a follow-up due today or earlier.</p>}
          <div className={`cards ${loading ? 'cards--loading' : ''}`}>
            {applications.map((application) => (
              <ApplicationCard
                key={application._id}
                application={application}
                busy={busyId === application._id}
                onStatusChange={handleStatusChange}
                onEdit={setEditing}
                onDelete={handleDelete}
              />
            ))}
          </div>
          <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={setPage} />
        </>
      )}

      {editing && (
        <ApplicationForm
          application={editing._id ? editing : null}
          onSubmit={handleSave}
          onCancel={closeForm}
        />
      )}
    </div>
  );
}
