import { useCallback, useEffect, useState } from 'react';
import { fetchApplications, fetchStats } from '../api/applications';

// Loads one page of applications for the given query, plus the summary stats.
// Call `reload()` after any create/update/delete to refresh both.
export function useApplications(query) {
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const { status, search, sort, page, limit, followUpDue } = query;

  useEffect(() => {
    // Abort the previous request when the query changes, so a slow old
    // response can never overwrite the results of a newer one.
    const controller = new AbortController();
    // Fetching is a genuine side effect, so showing its loading state here is intended.
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    setError('');

    Promise.all([
      fetchApplications({ status, search, sort, page, limit, followUpDue }, controller.signal),
      fetchStats(controller.signal),
    ])
      .then(([list, summary]) => {
        setApplications(list.data);
        setPagination(list.pagination);
        setStats(summary);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [status, search, sort, page, limit, followUpDue, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { applications, pagination, stats, loading, error, reload };
}
