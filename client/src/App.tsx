import { useEffect, useState } from 'react';
import { AddLeadModal } from './components/AddLeadModal';
import { LeadTable } from './components/LeadTable';
import { getLeads, updateLeadStatus } from './services/lead.service';
import { LEAD_STATUSES, type Lead, type LeadFilters, type LeadStatus } from './types/lead';

const TOAST_MS = 5000;
const SEARCH_DEBOUNCE_MS = 300;
// The server rejects a longer search (see server/src/validators/lead.validator.ts).
const MAX_SEARCH_LENGTH = 254;

// One value per stage of the request, so the screen can never show the loading
// message and an error at the same time, or old leads next to an error.
type LeadsState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  // isFiltered describes the request that returned these leads, not the current inputs,
  // so the empty message stays correct while a newer request is still loading.
  | { kind: 'ready'; leads: Lead[]; isFiltered: boolean };

type Toast = { kind: 'success' | 'error'; message: string };

export function App() {
  const [leadsState, setLeadsState] = useState<LeadsState>({ kind: 'loading' });
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadFilters['status']>('');
  // Changing this number runs the loading effect again. The current table stays on
  // screen until the new list arrives, so a refresh does not flash "Loading".
  const [refreshCount, setRefreshCount] = useState(0);
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    // Cancelled on cleanup, which runs before each new request, so a slow response
    // for an old search or filter can never replace the results of a newer one.
    const controller = new AbortController();

    getLeads({ search, status: statusFilter }, controller.signal)
      .then((leads) =>
        setLeadsState({ kind: 'ready', leads, isFiltered: Boolean(search || statusFilter) }),
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : 'Please try again.';
        setLeadsState({ kind: 'error', message });
      });

    return () => controller.abort();
  }, [search, statusFilter, refreshCount]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  function openAddLead() {
    setToast(null);
    setIsAddingLead(true);
  }

  function handleLeadCreated(lead: Lead) {
    setToast({ kind: 'success', message: `${lead.name} was added.` });
    setRefreshCount((count) => count + 1);
  }

  async function handleStatusChange(lead: Lead, status: LeadStatus) {
    try {
      const updated = await updateLeadStatus(lead.id, status);
      setLeadsState((current) =>
        current.kind === 'ready'
          ? {
              ...current,
              leads: current.leads.map((item) => (item.id === updated.id ? updated : item)),
            }
          : current,
      );
      // Reloading drops the lead if it no longer matches the filter, and cancels any
      // list request sent before the save, which could bring the old status back.
      setRefreshCount((count) => count + 1);
      setToast({ kind: 'success', message: `${updated.name} is now ${updated.status}.` });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Please try again.';
      setToast({ kind: 'error', message: `Could not update ${lead.name}. ${reason}` });
    }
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
          maxLength={MAX_SEARCH_LENGTH}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <select
          className="control"
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as LeadFilters['status'])}
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <section className="panel">
        <LeadsContent state={leadsState} onStatusChange={handleStatusChange} />
      </section>

      {/* Always in the page: screen readers announce text added to an existing
          status region, but may miss a region that appears with its text. */}
      <div className="toast-region" role="status">
        {toast && <p className={`toast toast-${toast.kind}`}>{toast.message}</p>}
      </div>

      {isAddingLead && (
        <AddLeadModal onCreated={handleLeadCreated} onClose={() => setIsAddingLead(false)} />
      )}
    </main>
  );
}

type LeadsContentProps = {
  state: LeadsState;
  onStatusChange: (lead: Lead, status: LeadStatus) => Promise<void>;
};

function LeadsContent({ state, onStatusChange }: LeadsContentProps) {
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
        <p className="panel-message">
          {state.isFiltered ? 'No leads match your search or filter.' : 'No leads yet.'}
        </p>
      ) : (
        <LeadTable leads={state.leads} onStatusChange={onStatusChange} />
      );
  }
}
