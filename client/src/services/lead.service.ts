import type { CreateLeadInput, Lead, LeadFilters, LeadStatus } from '../types/lead';

// Empty by default, so requests go to the site's own address: Vercel routes /api to the
// server, and vite.config.ts does the same locally. VITE_API_URL is only for an API on
// another address. Vite writes it into the bundle at build time. A trailing slash is
// dropped so "http://localhost:4000/" + "/api/leads" does not become "//api/leads".
const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

// The shape of every error response from the server (see server/src/errors.ts).
type ErrorBody = {
  error?: { message?: string; fields?: Record<string, string> };
};

// Keeps the status and per-field messages, so a form can show them beside its inputs.
export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function getLeads({ search, status }: LeadFilters, signal?: AbortSignal): Promise<Lead[]> {
  const params = new URLSearchParams();
  if (search) {
    params.set('search', search);
  }
  if (status) {
    params.set('status', status);
  }
  const query = params.toString();
  return request<Lead[]>(query ? `/api/leads?${query}` : '/api/leads', { signal });
}

export function createLead(input: CreateLeadInput): Promise<Lead> {
  return request<Lead>('/api/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateLeadStatus(id: string, status: LeadStatus): Promise<Lead> {
  return request<Lead>(`/api/leads/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, init);
  } catch (error) {
    // A cancelled request is not a connection problem, so it is passed on as it is.
    if (init.signal?.aborted) {
      throw error;
    }
    // fetch rejects only when no response arrived: server down, offline, or blocked by CORS.
    throw new Error('Could not reach the server. Please try again.');
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  // Not checked at runtime: the server builds this body from the database through
  // Prisma, so it always has the declared shape, and its tests cover that contract.
  return (await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as ErrorBody;
    if (body.error?.message) {
      return new ApiError(response.status, body.error.message, body.error.fields);
    }
  } catch {
    // The body was not JSON (for example, a hosting provider's HTML error page).
  }
  return new ApiError(
    response.status,
    `Request failed with status ${response.status}. Please try again.`,
  );
}
