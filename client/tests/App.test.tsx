import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Lead } from '../src/types/lead';

const asha: Lead = {
  id: 'lead-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  phone: '+91 98765 43210',
  status: 'New',
  createdAt: '2026-12-30T10:15:00.000Z',
};
const ben: Lead = {
  id: 'lead-2',
  name: 'Ben Cole',
  email: 'ben@example.com',
  phone: '020 7946 0958',
  status: 'Won',
  createdAt: '2026-12-29T09:00:00.000Z',
};

// Only the network is replaced, so these tests run the real components, validation
// and API service together.
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function requestsWithMethod(method: string) {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === method);
}

describe('lead list', () => {
  it('shows every lead with its details', async () => {
    fetchMock.mockResolvedValue(json([asha, ben]));
    render(<App />);

    const row = await screen.findByRole('row', { name: /Asha Rao/ });
    expect(within(row).getByText('asha@example.com')).toBeTruthy();
    expect(within(row).getByText('+91 98765 43210')).toBeTruthy();
    expect(within(row).getByRole<HTMLSelectElement>('combobox').value).toBe('New');
    expect(screen.getByRole('row', { name: /Ben Cole/ })).toBeTruthy();
    expect(screen.getByText('2 leads shown')).toBeTruthy();
  });

  it('saves a status change and shows the new status', async () => {
    const user = userEvent.setup();
    let saved = asha;
    fetchMock.mockImplementation(async (_url, init) => {
      if (init?.method === 'PATCH') {
        saved = { ...asha, status: 'Contacted' };
        return json(saved);
      }
      return json([saved]);
    });
    render(<App />);

    const select = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: 'Status for Asha Rao',
    });
    await user.selectOptions(select, 'Contacted');

    expect(await screen.findByText('Asha Rao is now Contacted.')).toBeTruthy();
    expect(select.value).toBe('Contacted');
    const [request] = requestsWithMethod('PATCH');
    expect(request?.[0]).toBe('http://api.test/leads/lead-1/status');
    expect(request?.[1]?.body).toBe(JSON.stringify({ status: 'Contacted' }));
  });
});

describe('add lead form', () => {
  it('shows an error on each empty field and sends nothing', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(json([]));
    render(<App />);
    await screen.findByText('Select Add Lead to create your first one.');

    await user.click(screen.getByRole('button', { name: 'Add Lead' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add Lead' }));
    await user.click(dialog.getByRole('button', { name: 'Add Lead' }));

    expect(dialog.getByText('Name is required')).toBeTruthy();
    expect(dialog.getByText('Email is required')).toBeTruthy();
    expect(dialog.getByText('Phone is required')).toBeTruthy();
    expect(document.activeElement).toBe(dialog.getByLabelText('Name'));
    expect(requestsWithMethod('POST')).toHaveLength(0);
  });

  it('rejects a badly formatted email and phone', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(json([]));
    render(<App />);
    await screen.findByText('Select Add Lead to create your first one.');

    await user.click(screen.getByRole('button', { name: 'Add Lead' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add Lead' }));
    await user.type(dialog.getByLabelText('Name'), 'Asha Rao');
    await user.type(dialog.getByLabelText('Email'), 'asha@');
    await user.type(dialog.getByLabelText('Phone'), '123');
    await user.click(dialog.getByRole('button', { name: 'Add Lead' }));

    expect(dialog.getByText('Enter a valid email address')).toBeTruthy();
    expect(dialog.getByText('Phone must have 7 to 15 digits')).toBeTruthy();
    expect(requestsWithMethod('POST')).toHaveLength(0);
  });
});

describe('interface states', () => {
  it('shows a loading message until the leads arrive', async () => {
    let respond: (response: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise((resolve) => (respond = resolve)));
    render(<App />);

    expect(screen.getByText('Loading leads…')).toBeTruthy();

    respond(json([asha]));
    expect(await screen.findByRole('row', { name: /Asha Rao/ })).toBeTruthy();
    expect(screen.queryByText('Loading leads…')).toBeNull();
  });

  it('shows the empty state when there are no leads', async () => {
    fetchMock.mockResolvedValue(json([]));
    render(<App />);

    expect(await screen.findByText('Select Add Lead to create your first one.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('shows the no-results state and clears the filters', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url) =>
      json(String(url).includes('search=') ? [] : [asha]),
    );
    render(<App />);
    await screen.findByRole('row', { name: /Asha Rao/ });

    const search = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search leads' });
    await user.type(search, 'nobody');
    await user.click(await screen.findByRole('button', { name: 'Clear filters' }));

    expect(await screen.findByRole('row', { name: /Asha Rao/ })).toBeTruthy();
    expect(search.value).toBe('');
    expect(document.activeElement).toBe(search);
  });

  it('shows an error and loads the leads after a retry', async () => {
    const user = userEvent.setup();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockResolvedValue(json([asha]));
    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Could not reach the server');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('row', { name: /Asha Rao/ })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Lead list' }));
  });
});
