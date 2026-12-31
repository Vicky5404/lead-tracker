import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../index.html?raw';
import { App } from '../src/App';
import styles from '../src/index.css?inline';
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

// A response the test sends when it is ready, to look at the screen while a request runs.
function pendingResponse() {
  let respond: (response: Response) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const promise = new Promise<Response>((resolve, reject) => {
    respond = resolve;
    fail = reject;
  });
  return { promise, respond, fail };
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
    expect(request?.[0]).toBe('http://api.test/api/leads/lead-1/status');
    expect(request?.[1]?.body).toBe(JSON.stringify({ status: 'Contacted' }));
  });
});

describe('status select keyboard use', () => {
  // jsdom cannot open a select's list, so the browser features are replaced here.
  function stubPicker({ isOpen }: { isOpen: boolean }) {
    vi.stubGlobal('CSS', { supports: () => true });
    const showPicker = vi.fn();
    const matches = Element.prototype.matches;
    Object.defineProperty(HTMLSelectElement.prototype, 'showPicker', {
      configurable: true,
      value: showPicker,
    });
    vi.spyOn(HTMLSelectElement.prototype, 'matches').mockImplementation(function (
      this: HTMLSelectElement,
      selector: string,
    ) {
      return selector === ':open' ? isOpen : matches.call(this, selector);
    });
    return showPicker;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLSelectElement.prototype, 'showPicker');
  });

  async function pressArrowDown() {
    fetchMock.mockResolvedValue(json([asha]));
    render(<App />);
    const select = await screen.findByRole('combobox', { name: 'Status for Asha Rao' });
    const event = createEvent.keyDown(select, { key: 'ArrowDown' });
    fireEvent(select, event);
    return event;
  }

  it('opens the list on an arrow key instead of changing the status', async () => {
    const showPicker = stubPicker({ isOpen: false });
    const event = await pressArrowDown();

    expect(event.defaultPrevented).toBe(true);
    expect(showPicker).toHaveBeenCalledTimes(1);
    expect(requestsWithMethod('PATCH')).toHaveLength(0);
  });

  it('leaves arrow keys alone while the list is open', async () => {
    const showPicker = stubPicker({ isOpen: true });
    const event = await pressArrowDown();

    expect(event.defaultPrevented).toBe(false);
    expect(showPicker).not.toHaveBeenCalled();
  });
});

describe('keyboard focus when a lead leaves the filtered list', () => {
  async function moveAshaOutOfFilter(others: Lead[]) {
    const user = userEvent.setup();
    let saved = asha;
    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'PATCH') {
        saved = { ...asha, status: 'Contacted' };
        return json(saved);
      }
      const leads = [saved, ...others];
      return json(String(url).includes('status=New') ? leads.filter((l) => l.status === 'New') : leads);
    });
    render(<App />);
    await screen.findByRole('row', { name: /Asha Rao/ });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'New');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Status for Asha Rao' }),
      'Contacted',
    );
    await waitFor(() => expect(screen.queryByRole('row', { name: /Asha Rao/ })).toBeNull());
  }

  it('moves to the lead that took its place', async () => {
    await moveAshaOutOfFilter([{ ...ben, status: 'New' }]);

    expect(document.activeElement).toBe(
      screen.getByRole('combobox', { name: 'Status for Ben Cole' }),
    );
  });

  it('moves to the panel when no leads are left', async () => {
    await moveAshaOutOfFilter([]);

    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Lead list' }));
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

describe('saving a new lead', () => {
  async function submitAsha(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Add Lead' }));
    const modal = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Add Lead' });
    const dialog = within(modal);
    await user.type(dialog.getByLabelText('Name'), asha.name);
    await user.type(dialog.getByLabelText('Email'), asha.email);
    await user.type(dialog.getByLabelText('Phone'), asha.phone);
    await user.click(dialog.getByRole('button', { name: 'Add Lead' }));
    return modal;
  }

  it('cannot be closed until the save finishes, and then shows a failure', async () => {
    const user = userEvent.setup();
    const save = pendingResponse();
    fetchMock.mockImplementation((_url, init) =>
      init?.method === 'POST' ? save.promise : Promise.resolve(json([])),
    );
    render(<App />);
    await screen.findByText('Select Add Lead to create your first one.');
    const modal = await submitAsha(user);

    // closedby="none" is what stops every Escape in the browser. The cancel event is
    // the fallback for browsers without it.
    expect(modal.getAttribute('closedby')).toBe('none');
    expect(fireEvent(modal, new Event('cancel', { cancelable: true }))).toBe(false);
    expect(within(modal).getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(
      true,
    );

    save.fail(new TypeError('Failed to fetch'));
    expect((await within(modal).findByRole('alert')).textContent).toContain('Could not add the lead');
    expect(within(modal).getByLabelText<HTMLInputElement>('Name').value).toBe(asha.name);
    expect(modal.getAttribute('closedby')).toBe('closerequest');
  });

  it('says so when the active filter hides the new lead', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'POST') {
        return json(asha, 201);
      }
      return json(String(url).includes('status=Won') ? [ben] : [asha, ben]);
    });
    render(<App />);
    await screen.findByRole('row', { name: /Ben Cole/ });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'Won');
    await submitAsha(user);

    expect(
      await screen.findByText('Asha Rao was added, but your search or filter is hiding it.'),
    ).toBeTruthy();
  });

  it('shows the plain message when the new lead matches the filter', async () => {
    const user = userEvent.setup();
    let leads: Lead[] = [];
    fetchMock.mockImplementation(async (_url, init) => {
      if (init?.method === 'POST') {
        leads = [asha];
        return json(asha, 201);
      }
      return json(leads);
    });
    render(<App />);
    await screen.findByText('Select Add Lead to create your first one.');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'New');
    await submitAsha(user);

    expect(await screen.findByRole('row', { name: /Asha Rao/ })).toBeTruthy();
    expect(screen.getByText('Asha Rao was added.')).toBeTruthy();
  });
});

describe('page files', () => {
  it('links a favicon that exists', () => {
    const icons = import.meta.glob('../public/*.svg', { query: '?url' });
    const href = new DOMParser()
      .parseFromString(indexHtml, 'text/html')
      .querySelector('link[rel="icon"]')
      ?.getAttribute('href');

    expect(Object.keys(icons)).toContain(`../public${href}`);
  });

  it('never scrolls the table vertically, so animated rows show no second scrollbar', () => {
    const style = document.createElement('style');
    style.textContent = styles;
    document.head.append(style);
    const scroller = document.createElement('div');
    scroller.className = 'table-scroll';
    document.body.append(scroller);

    expect(getComputedStyle(scroller).overflowX).toBe('auto');
    expect(getComputedStyle(scroller).overflowY).toBe('hidden');

    style.remove();
    scroller.remove();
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

  it.each([
    ['a status filter', 'status=Won'],
    ['a search', 'search=ben'],
  ])('shows that the list is updating after %s changes', async (_input, query) => {
    const user = userEvent.setup();
    const update = pendingResponse();
    fetchMock.mockImplementation((url) =>
      String(url).includes(query) ? update.promise : Promise.resolve(json([asha, ben])),
    );
    render(<App />);
    await screen.findByRole('row', { name: /Asha Rao/ });
    expect(screen.queryByText('Updating leads…')).toBeNull();

    if (query.startsWith('status')) {
      await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'Won');
    } else {
      await user.type(screen.getByRole('searchbox', { name: 'Search leads' }), 'ben');
    }

    const panel = screen.getByRole('region', { name: 'Lead list' });
    expect(await screen.findByText('Updating leads…')).toBeTruthy();
    expect(panel.getAttribute('aria-busy')).toBe('true');

    update.respond(json([ben]));
    await waitFor(() => expect(screen.queryByText('Updating leads…')).toBeNull());
    expect(panel.getAttribute('aria-busy')).toBe('false');
    expect(screen.queryByRole('row', { name: /Asha Rao/ })).toBeNull();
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
