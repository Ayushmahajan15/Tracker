// Dates are stored as full timestamps but edited as calendar days.

// "2026-12-01T00:00:00.000Z" -> "2026-12-01" for <input type="date">.
export function toDateInput(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

export function todayInput() {
  return toDateInput(new Date());
}

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// True when the follow-up day is today or already past.
export function isDue(value) {
  return Boolean(value) && toDateInput(value) <= todayInput();
}
