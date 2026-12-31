import { useEffect, useRef, useState } from 'react';
import { LEAD_STATUSES, type Lead, type LeadStatus } from '../types/lead';

// Built once and reused: creating an Intl formatter costs far more than calling one.
// No locale is given, so each user sees dates in their browser's language.
const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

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
              <td role="cell" className="cell-name">{lead.name}</td>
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

  return (
    <select
      ref={selectRef}
      className={`status-select status-select-${status.toLowerCase()}`}
      aria-label={`Status for ${lead.name}`}
      value={status}
      disabled={isSaving}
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
