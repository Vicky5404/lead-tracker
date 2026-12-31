import type { Lead, LeadStatus } from '../types/lead';

// Built once and reused: creating an Intl formatter costs far more than calling one.
// No locale is given, so each user sees dates in their browser's language.
const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

type LeadTableProps = {
  leads: Lead[];
};

export function LeadTable({ leads }: LeadTableProps) {
  return (
    // Narrow screens scroll the table sideways instead of squeezing the columns.
    <div className="table-scroll">
      <table className="lead-table" aria-label="Leads">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Phone</th>
            <th scope="col">Status</th>
            <th scope="col">Created At</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td className="cell-name">{lead.name}</td>
              <td>{lead.email}</td>
              <td className="cell-number">{lead.phone}</td>
              <td>
                <StatusBadge status={lead.status} />
              </td>
              <td className="cell-number">
                <time dateTime={lead.createdAt}>{dateFormatter.format(new Date(lead.createdAt))}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({ status }: { status: LeadStatus }) {
  // The text is always shown, so the color helps scanning but is never the only signal.
  return <span className={`status-badge status-badge-${status.toLowerCase()}`}>{status}</span>;
}
