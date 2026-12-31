import type { Lead } from '../types/lead';

// Vite writes this value into the bundle at build time. A trailing slash is
// dropped so "http://localhost:4000/" + "/leads" does not become "//leads".
const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');

// The shape of every error response from the server (see server/src/errors.ts).
type ErrorBody = {
  error?: { message?: string };
};

export function getLeads(signal?: AbortSignal): Promise<Lead[]> {
  return request<Lead[]>('/leads', { signal });
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  if (!apiUrl) {
    throw new Error('VITE_API_URL is not set. Copy client/.env.example to client/.env and fill it in.');
  }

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
    throw new Error(await readErrorMessage(response));
  }

  // Not checked at runtime: the server builds this body from the database through
  // Prisma, so it always has the declared shape, and its tests cover that contract.
  return (await response.json()) as T;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ErrorBody;
    if (body.error?.message) {
      return body.error.message;
    }
  } catch {
    // The body was not JSON (for example, a hosting provider's HTML error page).
  }
  return `Request failed with status ${response.status}. Please try again.`;
}
