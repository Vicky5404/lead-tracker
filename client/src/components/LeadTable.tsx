import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { LEAD_STATUSES, type Lead, type LeadStatus } from '../types/lead';

// Built once and reused: creating an Intl formatter costs far more than calling one.
// No locale is given, so each user sees dates in their browser's language.
const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

// On Windows and Linux these keys change a closed select at once, without opening it.
const STEP_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
];

type LeadTableProps = {
  leads: Lead[];
  // Resolves when the save has finished, whether it succeeded or failed.
  onStatusChange: (lead: Lead, status: LeadStatus) => Promise<void>;
};

export function LeadTable({ leads, onStatusChange }: LeadTableProps) {
  return (
    // On phones the CSS turns each row into a card. Changing the display of table elements
    // can remove their table meaning for screen readers, so the roles are written out.
    <div className="table-scroll">
      <table className="lead-table" role="table" aria-label="Leads">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Name</th>
            <th role="columnheader" scope="col">Email</th>
            <th role="columnheader" scope="col">Phone</th>
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Created At</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {leads.map((lead) => (
            <tr key={lead.id} role="row">
              <td role="cell" className="cell-name">
                <div className="lead-identity">
                  <span className="avatar" aria-hidden="true">{getInitials(lead.name)}</span>
                  {lead.name}
                </div>
              </td>
              <td role="cell" className="cell-email">{lead.email}</td>
              <td role="cell" className="cell-number">{lead.phone}</td>
              <td role="cell" className="cell-status">
                <StatusSelect lead={lead} onStatusChange={onStatusChange} />
              </td>
              <td role="cell" className="cell-number cell-created">
                <time dateTime={lead.createdAt}>{dateFormatter.format(new Date(lead.createdAt))}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  const initialWords = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Spreading splits by code point, so a letter outside the basic Unicode range stays whole.
  return initialWords.map((word) => [...(word ?? '')][0] ?? '').join('').toUpperCase();
}

type StatusSelectProps = {
  lead: Lead;
  onStatusChange: LeadTableProps['onStatusChange'];
};

function StatusSelect({ lead, onStatusChange }: StatusSelectProps) {
  const selectRef = useRef<HTMLSelectElement>(null);
  const shouldRestoreFocus = useRef(false);
  // Set only while saving. Clearing it shows lead.status again, which is the new
  // status after a success and still the old one after a failure.
  const [savingStatus, setSavingStatus] = useState<LeadStatus | null>(null);
  const isSaving = savingStatus !== null;
  const status = savingStatus ?? lead.status;

  // Disabling a focused control drops its focus, so keyboard users would lose their
  // place in the table after every change. Focus is left alone if it moved elsewhere.
  useEffect(() => {
    if (!isSaving && shouldRestoreFocus.current) {
      shouldRestoreFocus.current = false;
      if (document.activeElement === document.body) {
        selectRef.current?.focus();
      }
    }
  }, [isSaving]);

  async function handleChange(newStatus: LeadStatus) {
    shouldRestoreFocus.current = true;
    setSavingStatus(newStatus);
    await onStatusChange(lead, newStatus);
    setSavingStatus(null);
  }

  // Every change is saved, so stepping through a closed select would save each status on the
  // way. These keys open the list instead, and only the status chosen from it is saved.
  function handleKeyDown(event: KeyboardEvent<HTMLSelectElement>) {
    const select = event.currentTarget;
    // Without :open there is no way to tell whether the list is already open and needs the
    // key itself, so older browsers keep their own behavior.
    if (!STEP_KEYS.includes(event.key) || !CSS.supports('selector(:open)')) {
      return;
    }
    if (!select.matches(':open') && 'showPicker' in select) {
      event.preventDefault();
      select.showPicker();
    }
  }

  return (
    <select
      ref={selectRef}
      className={`status-select status-select-${status.toLowerCase()}`}
      aria-label={`Status for ${lead.name}`}
      value={status}
      disabled={isSaving}
      onKeyDown={handleKeyDown}
      onChange={(event) => void handleChange(event.target.value as LeadStatus)}
    >
      {LEAD_STATUSES.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}
