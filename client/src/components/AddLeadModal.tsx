import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { ApiError, createLead } from '../services/lead.service';
import type { CreateLeadInput, Lead } from '../types/lead';
import { validateLead, type LeadFieldErrors } from '../validators/lead.validator';

const FIELDS = [
  { name: 'name', label: 'Name', type: 'text' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel' },
] as const;

const EMPTY_LEAD: CreateLeadInput = { name: '', email: '', phone: '' };

type AddLeadModalProps = {
  onCreated: (lead: Lead) => void;
  onClose: () => void;
};

export function AddLeadModal({ onCreated, onClose }: AddLeadModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRefs = useRef<Partial<Record<keyof CreateLeadInput, HTMLInputElement | null>>>({});
  const [values, setValues] = useState(EMPTY_LEAD);
  const [fieldErrors, setFieldErrors] = useState<LeadFieldErrors>({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // showModal (unlike the open attribute) makes the browser trap focus, close on
    // Escape, and return focus to the Add Lead button afterwards.
    // There is no cleanup: StrictMode runs effects twice in development, and closing
    // in between would fire onClose and remove the modal as soon as it opened.
    dialogRef.current?.showModal();
  }, []);

  function changeField(field: keyof CreateLeadInput, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function showFieldErrors(errors: LeadFieldErrors) {
    // Rendered before focus moves, so a screen reader reads the error with the field.
    flushSync(() => setFieldErrors(errors));
    const firstInvalid = FIELDS.find(({ name }) => errors[name]);
    if (firstInvalid) {
      inputRefs.current[firstInvalid.name]?.focus();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError('');
    const errors = validateLead(values);
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const lead = await createLead(values);
      onCreated(lead);
      dialogRef.current?.close();
    } catch (error) {
      setIsSubmitting(false);
      const serverErrors = toFieldErrors(error);
      if (FIELDS.some(({ name }) => serverErrors[name])) {
        showFieldErrors(serverErrors);
      } else {
        setFormError(error instanceof Error ? error.message : 'Please try again.');
      }
    }
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    // Closing mid-request would hide whether the lead was saved. Chromium lets a page cancel
    // only the first Escape, so closedby below blocks the rest; this covers older browsers.
    if (isSubmitting) {
      event.preventDefault();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="add-lead-title"
      closedby={isSubmitting ? 'none' : 'closerequest'}
      onCancel={handleCancel}
      onClose={onClose}
    >
      <h2 id="add-lead-title">Add Lead</h2>

      {/* noValidate: our messages replace the browser's own validation popups. */}
      <form noValidate onSubmit={handleSubmit}>
        {FIELDS.map(({ name, label, type }) => {
          const error = fieldErrors[name];
          const errorId = `lead-${name}-error`;
          return (
            <div key={name} className="field">
              <label htmlFor={`lead-${name}`}>{label}</label>
              <input
                ref={(input) => {
                  inputRefs.current[name] = input;
                }}
                id={`lead-${name}`}
                name={name}
                type={type}
                className="control"
                autoComplete="off"
                required
                readOnly={isSubmitting}
                value={values[name]}
                onChange={(event) => changeField(name, event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
              {error && (
                <p id={errorId} className="field-error">
                  {error}
                </p>
              )}
            </div>
          );
        })}

        {formError && (
          <p className="form-error" role="alert">
            Could not add the lead. {formError}
          </p>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={isSubmitting}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={isSubmitting}>
            {isSubmitting && <span className="spinner" aria-hidden="true" />}
            {isSubmitting ? 'Adding…' : 'Add Lead'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function toFieldErrors(error: unknown): LeadFieldErrors {
  if (!(error instanceof ApiError)) {
    return {};
  }
  // Email is the only unique field, so a conflict is always about the email.
  if (error.status === 409) {
    return { email: error.message };
  }
  return error.fields;
}
