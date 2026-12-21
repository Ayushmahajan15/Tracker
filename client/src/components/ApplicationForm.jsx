import { useEffect, useRef, useState } from 'react';
import { STATUSES } from '../constants';
import { toDateInput, todayInput } from '../utils/dates';
import { validateApplication } from '../utils/validateApplication';

function initialValues(application) {
  return {
    company: application?.company ?? '',
    role: application?.role ?? '',
    status: application?.status ?? 'applied',
    location: application?.location ?? '',
    jobUrl: application?.jobUrl ?? '',
    appliedDate: application ? toDateInput(application.appliedDate) : todayInput(),
    followUpDate: toDateInput(application?.followUpDate),
    notes: application?.notes ?? '',
  };
}

// Modal form used for both "add" (no application) and "edit".
// `onSubmit` returns a promise; if it rejects with field details from the
// server, those messages are shown next to the matching inputs.
export default function ApplicationForm({ application, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => initialValues(application));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const firstInput = useRef(null);
  const isEdit = Boolean(application);

  useEffect(() => {
    firstInput.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  function handleChange(e) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear a field's error as soon as the user edits it.
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateApplication(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await onSubmit({
        ...values,
        company: values.company.trim(),
        role: values.role.trim(),
        location: values.location.trim(),
        jobUrl: values.jobUrl.trim(),
        // An empty date input means "no follow-up", which the API stores as null.
        followUpDate: values.followUpDate || null,
      });
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setSaving(false);
    }
  }

  function field(name, label, input) {
    return (
      <label className="field">
        <span className="field__label">{label}</span>
        {input}
        {errors[name] && <span className="field__error" role="alert">{errors[name]}</span>}
      </label>
    );
  }

  const inputProps = (name) => ({
    name,
    value: values[name],
    onChange: handleChange,
    className: `input ${errors[name] ? 'input--invalid' : ''}`,
    'aria-invalid': Boolean(errors[name]),
  });

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal" onSubmit={handleSubmit} noValidate aria-labelledby="form-title">
        <h2 id="form-title">{isEdit ? 'Edit application' : 'Add application'}</h2>

        {formError && <p className="alert alert--error">{formError}</p>}

        <div className="grid">
          {field('company', 'Company *', <input ref={firstInput} {...inputProps('company')} maxLength={100} />)}
          {field('role', 'Role *', <input {...inputProps('role')} maxLength={100} />)}
          {field('status', 'Status',
            <select {...inputProps('status')}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          )}
          {field('location', 'Location', <input {...inputProps('location')} maxLength={100} placeholder="e.g. Remote" />)}
          {field('appliedDate', 'Applied on *', <input type="date" {...inputProps('appliedDate')} />)}
          {field('followUpDate', 'Follow up on', <input type="date" {...inputProps('followUpDate')} min={values.appliedDate} />)}
        </div>

        {field('jobUrl', 'Job posting URL', <input type="url" {...inputProps('jobUrl')} placeholder="https://…" />)}
        {field('notes', `Notes (${values.notes.length}/2000)`, <textarea rows={4} {...inputProps('notes')} />)}

        <div className="modal__actions">
          <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add application'}
          </button>
        </div>
      </form>
    </div>
  );
}
