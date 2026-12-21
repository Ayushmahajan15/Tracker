// Client-side checks that mirror the server's schema rules, so the user gets
// instant feedback. The server still validates everything: this is only UX.
const URL_PATTERN = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function validateApplication(values) {
  const errors = {};

  if (!values.company.trim()) errors.company = 'Company is required';
  else if (values.company.trim().length > 100) errors.company = 'Company must be at most 100 characters';

  if (!values.role.trim()) errors.role = 'Role is required';
  else if (values.role.trim().length > 100) errors.role = 'Role must be at most 100 characters';

  if (values.location.trim().length > 100) errors.location = 'Location must be at most 100 characters';

  if (values.jobUrl.trim() && !URL_PATTERN.test(values.jobUrl.trim())) {
    errors.jobUrl = 'Job URL must be a valid http(s) URL';
  }

  if (!values.appliedDate) errors.appliedDate = 'Applied date is required';

  if (values.followUpDate && values.appliedDate && values.followUpDate < values.appliedDate) {
    errors.followUpDate = 'Follow-up date cannot be before the applied date';
  }

  if (values.notes.length > 2000) errors.notes = 'Notes must be at most 2000 characters';

  return errors;
}
