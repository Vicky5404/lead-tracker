import { useEffect, useState } from 'react';
import { AddLeadModal } from './components/AddLeadModal';
import { LeadTable } from './components/LeadTable';
import { getLeads } from './services/lead.service';
import { LEAD_STATUSES, type Lead } from './types/lead';

const SUCCESS_MESSAGE_MS = 5000;

// One value per stage of the request, so the screen can never show the loading
// message and an error at the same time, or old leads next to an error.
type LeadsState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; leads: Lead[] };

export function App() {
  const [leadsState, setLeadsState] = useState<LeadsState>({ kind: 'loading' });
  // Changing this number runs the loading effect again. The current table stays on
  // screen until the new list arrives, so a refresh does not flash "Loading".
  const [refreshCount, setRefreshCount] = useState(0);
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    // Cancelled on cleanup so a response that arrives after the screen is gone is
    // dropped. React StrictMode mounts twice in development, which triggers this.
    const controller = new AbortController();

    getLeads(controller.signal)
      .then((leads) => setLeadsState({ kind: 'ready', leads }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : 'Please try again.';
        setLeadsState({ kind: 'error', message });
      });

    return () => controller.abort();
  }, [refreshCount]);

  useEffect(() => {
    if (!successMessage) {
      return;
    }
    const timer = setTimeout(() => setSuccessMessage(''), SUCCESS_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [successMessage]);

  function openAddLead() {
    setSuccessMessage('');
    setIsAddingLead(true);
  }

  function handleLeadCreated(lead: Lead) {
    setSuccessMessage(`${lead.name} was added.`);
    setRefreshCount((count) => count + 1);
  }

  return (
    <main className="page">
      <header className="page-header">
        <h1>Leads</h1>
        <button type="button" className="button button-primary" onClick={openAddLead}>
          Add Lead
        </button>
      </header>

      <div className="toolbar">
        <input
          type="search"
          className="control search-input"
          placeholder="Search by name, email or phone"
          aria-label="Search leads"
          disabled
        />
        <select className="control" aria-label="Filter by status" defaultValue="" disabled>
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <section className="panel">
        <LeadsContent state={leadsState} />
      </section>

      {/* Always in the page: screen readers announce text added to an existing
          status region, but may miss a region that appears with its text. */}
      <div className="toast-region" role="status">
        {successMessage && <p className="toast">{successMessage}</p>}
      </div>

      {isAddingLead && (
        <AddLeadModal onCreated={handleLeadCreated} onClose={() => setIsAddingLead(false)} />
      )}
    </main>
  );
}

function LeadsContent({ state }: { state: LeadsState }) {
  switch (state.kind) {
    case 'loading':
      return (
        <p className="panel-message" role="status">
          Loading leads…
        </p>
      );
    case 'error':
      return (
        <p className="panel-message panel-message-error" role="alert">
          Could not load leads. {state.message}
        </p>
      );
    case 'ready':
      return state.leads.length === 0 ? (
        <p className="panel-message">No leads yet.</p>
      ) : (
        <LeadTable leads={state.leads} />
      );
  }
}
