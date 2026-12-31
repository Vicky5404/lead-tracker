import { useEffect, useRef, useState } from 'react';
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
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLElement>(null);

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

  // Retry and Clear filters both remove the button that was pressed, which would drop
  // keyboard focus to the top of the page, so each one moves focus somewhere useful.
  function retryLoading() {
    setLeadsState({ kind: 'loading' });
    setRefreshCount((count) => count + 1);
    panelRef.current?.focus();
  }

  function clearFilters() {
    setSearchText('');
    // Set here as well, so clearing does not wait for the search delay.
    setSearch('');
    setStatusFilter('');
    searchRef.current?.focus();
  }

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
          ref={searchRef}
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

      <section
        ref={panelRef}
        className="panel"
        aria-label="Lead list"
        aria-busy={leadsState.kind === 'loading'}
        tabIndex={-1}
      >
        <LeadsContent
          state={leadsState}
          onRetry={retryLoading}
          onClearFilters={clearFilters}
          onStatusChange={handleStatusChange}
        />
      </section>

      {/* Both status regions are always in the page: screen readers announce text added
          to an existing region, but may miss a region that appears with its text. */}
      <p className="visually-hidden" role="status">
        {describeResults(leadsState)}
      </p>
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
  onRetry: () => void;
  onClearFilters: () => void;
  onStatusChange: (lead: Lead, status: LeadStatus) => Promise<void>;
};

function LeadsContent({ state, onRetry, onClearFilters, onStatusChange }: LeadsContentProps) {
  switch (state.kind) {
    case 'loading':
      return (
        <div className="panel-message">
          <span className="spinner" aria-hidden="true" />
          <p>Loading leads…</p>
        </div>
      );
    case 'error':
      return (
        <div className="panel-message">
          <div role="alert">
            <p className="panel-title panel-title-error">Could not load leads</p>
            <p>{state.message}</p>
          </div>
          <button type="button" className="button button-secondary" onClick={onRetry}>
            Try again
          </button>
        </div>
      );
    case 'ready':
      if (state.leads.length > 0) {
        return <LeadTable leads={state.leads} onStatusChange={onStatusChange} />;
      }
      return state.isFiltered ? (
        <div className="panel-message">
          <p className="panel-title">No matching leads</p>
          <p>Try a different search or status.</p>
          <button type="button" className="button button-secondary" onClick={onClearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="panel-message">
          <p className="panel-title">No leads yet</p>
          <p>Select Add Lead to create your first one.</p>
        </div>
      );
  }
}

function describeResults(state: LeadsState): string {
  switch (state.kind) {
    case 'loading':
      return 'Loading leads';
    case 'error':
      // The error message is an alert, so it is already announced.
      return '';
    case 'ready':
      if (state.leads.length === 0) {
        return state.isFiltered ? 'No matching leads' : 'No leads yet';
      }
      return state.leads.length === 1 ? '1 lead shown' : `${state.leads.length} leads shown`;
  }
}
