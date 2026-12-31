import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import type { Lead, Prisma } from '../src/generated/prisma/client.js';

const STATUS_ERROR = 'Status must be one of: New, Contacted, Qualified, Won, Lost';

const validInput = { name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1 (555) 123-4567' };

// Saved straight to the database in the form the API stores (lowercase email,
// phone as digits). Fixed createdAt values make the newest-first order known in
// advance: grace, then ada, then alan.
const testLeads = {
  ada: {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+15551234567',
    createdAt: new Date('2026-01-02T09:00:00.000Z'),
  },
  grace: {
    name: 'Grace Hopper',
    email: 'grace@example.com',
    phone: '+15559876543',
    createdAt: new Date('2026-01-03T09:00:00.000Z'),
  },
  alan: {
    name: 'Alan Turing',
    email: 'alan@example.org',
    phone: '+447700900123',
    createdAt: new Date('2026-01-01T09:00:00.000Z'),
  },
} satisfies Record<string, Prisma.LeadCreateInput>;

// vitest.config.ts points the app's DATABASE_URL at TEST_DATABASE_URL, so this only
// ever empties the test database. Every test starts from an empty table, which is
// also what lets the suite run again and again with the same results.
beforeEach(async () => {
  await prisma.lead.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

function seedLead(data: Prisma.LeadCreateInput): Promise<Lead> {
  return prisma.lead.create({ data });
}

async function seedTestLeads(): Promise<Record<keyof typeof testLeads, Lead>> {
  return {
    ada: await seedLead(testLeads.ada),
    grace: await seedLead(testLeads.grace),
    alan: await seedLead(testLeads.alan),
  };
}

// The response body is parsed JSON, where dates are ISO strings. Converting a
// stored lead the same way lets a test compare every field the API returned.
function asJson(lead: Lead) {
  return { ...lead, createdAt: lead.createdAt.toISOString() };
}

function findLead(id: string): Promise<Lead> {
  return prisma.lead.findUniqueOrThrow({ where: { id } });
}

describe('POST /api/leads', () => {
  it('creates a lead with status New and stores cleaned-up values', async () => {
    const res = await request(app)
      .post('/api/leads')
      .send({ name: '  Ada Lovelace ', email: ' Ada@Example.COM ', phone: '+1 (555) 123-4567' });

    expect(res.status).toBe(201);

    const saved = await prisma.lead.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(saved).toMatchObject({ name: 'Ada Lovelace', phone: '+15551234567', status: 'New' });
    expect(res.body).toEqual(asJson(saved));
  });

  it('rejects missing fields with a message for each one', async () => {
    const res = await request(app).post('/api/leads').send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        message: 'Invalid input',
        fields: { name: 'Name is required', email: 'Email is required', phone: 'Phone is required' },
      },
    });
    expect(await prisma.lead.count()).toBe(0);
  });

  it.each([
    ['a blank name', { name: '   ' }, 'name', 'Name is required'],
    ['an invalid email', { email: 'ada@' }, 'email', 'Enter a valid email address'],
    ['a phone with letters', { phone: '555-CALL-NOW' }, 'phone', 'Phone can contain only digits, spaces, +, -, ( and )'],
    ['a phone with too few digits', { phone: '555-12' }, 'phone', 'Phone must have 7 to 15 digits'],
  ])('rejects %s and saves nothing', async (_case, invalidField, field, message) => {
    const res = await request(app)
      .post('/api/leads')
      .send({ ...validInput, ...invalidField });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: 'Invalid input', fields: { [field]: message } } });
    expect(await prisma.lead.count()).toBe(0);
  });

  // PostgreSQL cannot store this character, so without the check the insert fails with a 500.
  it('rejects a name that contains a null character', async () => {
    const res = await request(app)
      .post('/api/leads')
      .send({ ...validInput, name: 'Ada\0Lovelace' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        message: 'Invalid input',
        fields: { name: 'Name contains an invalid character' },
      },
    });
    expect(await prisma.lead.count()).toBe(0);
  });

  it('rejects a body that is not valid JSON', async () => {
    const res = await request(app)
      .post('/api/leads')
      .set('Content-Type', 'application/json')
      .send('{"name": "Ada"');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
  });

  it('rejects a second lead with the same email, whatever its case or spacing', async () => {
    const first = await request(app).post('/api/leads').send(validInput);
    expect(first.status).toBe(201);

    const res = await request(app)
      .post('/api/leads')
      .send({ name: 'Another Ada', email: '  ADA@example.com ', phone: '555 000 1111' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { message: 'A lead with this email already exists' } });
    expect(await prisma.lead.count()).toBe(1);
  });
});

describe('GET /api/leads', () => {
  it('lists every lead, newest first', async () => {
    // Inserted in neither date order nor its reverse, so the result order can
    // only come from sorting by createdAt.
    const { ada, grace, alan } = await seedTestLeads();

    const res = await request(app).get('/api/leads');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([asJson(grace), asJson(ada), asJson(alan)]);
  });

  it.each([
    ['part of a name, in any letter case', 'LOVE', 'ada'],
    ['part of an email', 'example.org', 'alan'],
    ['a phone number typed with formatting', '(555) 987-6543', 'grace'],
  ] as const)('finds a lead by %s', async (_case, search, expected) => {
    const seeded = await seedTestLeads();

    const res = await request(app).get('/api/leads').query({ search });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([asJson(seeded[expected])]);
  });

  it.each(['%', '_'])('treats %s in a search as a plain character, not a wildcard', async (search) => {
    await seedTestLeads();

    const res = await request(app).get('/api/leads').query({ search });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns only leads with the requested status', async () => {
    const ada = await seedLead({ ...testLeads.ada, status: 'Qualified' });
    await seedLead(testLeads.grace);
    const alan = await seedLead({ ...testLeads.alan, status: 'Qualified' });

    const res = await request(app).get('/api/leads').query({ status: 'Qualified' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([asJson(ada), asJson(alan)]);
  });

  it('returns only leads that match both the search and the status', async () => {
    await seedLead(testLeads.ada); // matches the search only
    const grace = await seedLead({ ...testLeads.grace, status: 'Won' }); // matches both
    await seedLead({ ...testLeads.alan, status: 'Won' }); // matches the status only

    const res = await request(app).get('/api/leads').query({ search: 'example.com', status: 'Won' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([asJson(grace)]);
  });

  it('rejects a status filter that is not in the list', async () => {
    const res = await request(app).get('/api/leads').query({ status: 'Pending' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: 'Invalid input', fields: { status: STATUS_ERROR } } });
  });

  // PostgreSQL cannot store this character, so without the check the query fails with a 500.
  it('rejects a search that contains a null character', async () => {
    for (const search of ['%00', 'ada%00lovelace']) {
      const res = await request(app).get(`/api/leads?search=${search}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: {
          message: 'Invalid input',
          fields: { search: 'Search contains an invalid character' },
        },
      });
    }
  });
});

describe('PATCH /api/leads/:id/status', () => {
  // Browsers send this OPTIONS request before a cross-origin PATCH and block the PATCH
  // unless the answer allows it. The other tests call the API directly, so they would
  // still pass if CORS were broken.
  it('allows the preflight request that the browser sends from the client', async () => {
    // CLIENT_URL can list several websites; cors.test.ts covers the rest of them.
    const [clientUrl = ''] = (process.env.CLIENT_URL ?? '').split(',');
    const clientOrigin = new URL(clientUrl).origin;

    const res = await request(app)
      .options(`/api/leads/${randomUUID()}/status`)
      .set('Origin', clientOrigin)
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(clientOrigin);
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
    expect(res.headers['access-control-allow-headers']).toContain('content-type');
  });

  it('updates the status and leaves the other fields unchanged', async () => {
    const lead = await seedLead(testLeads.ada);
    const expected: Lead = { ...lead, status: 'Contacted' };

    const res = await request(app).patch(`/api/leads/${lead.id}/status`).send({ status: 'Contacted' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(asJson(expected));
    expect(await findLead(lead.id)).toEqual(expected);
  });

  it.each([
    ['a status that is not in the list', { status: 'Pending' }],
    ['a status in the wrong letter case', { status: 'contacted' }],
    ['a missing status', {}],
  ])('rejects %s and leaves the lead unchanged', async (_case, body) => {
    const lead = await seedLead(testLeads.ada);

    const res = await request(app).patch(`/api/leads/${lead.id}/status`).send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: 'Invalid input', fields: { status: STATUS_ERROR } } });
    expect(await findLead(lead.id)).toEqual(lead);
  });

  it('returns 404 for a lead that does not exist and changes no other lead', async () => {
    const existing = await seedLead(testLeads.ada);

    const res = await request(app).patch(`/api/leads/${randomUUID()}/status`).send({ status: 'Won' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Lead not found' } });
    expect(await findLead(existing.id)).toEqual(existing);
  });

  it('rejects an id that is not a UUID', async () => {
    const res = await request(app).patch('/api/leads/123/status').send({ status: 'Won' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { message: 'Invalid input', fields: { id: 'Lead id must be a valid UUID' } },
    });
  });
});
