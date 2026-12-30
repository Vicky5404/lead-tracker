import { prisma } from '../db.js';
import { HttpError } from '../errors.js';
import { Prisma, type Lead } from '../generated/prisma/client.js';
import type { CreateLeadInput, ListLeadsQuery } from '../validators/lead.validator.js';

const UNIQUE_VIOLATION = 'P2002';

// Digits, spaces, +, -, ( and ): the characters a typed phone number can contain.
const PHONE_LIKE = /^[\d\s()+-]+$/;

export async function createLead(input: CreateLeadInput): Promise<Lead> {
  try {
    return await prisma.lead.create({ data: input });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION) {
      throw new HttpError(409, 'A lead with this email already exists');
    }
    throw error;
  }
}

export function listLeads({ search, status }: ListLeadsQuery): Promise<Lead[]> {
  return prisma.lead.findMany({
    // Prisma skips a filter whose value is undefined, so each one applies only when given.
    where: {
      status,
      OR: search ? searchConditions(search) : undefined,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}

function searchConditions(search: string): Prisma.LeadWhereInput[] {
  // Prisma turns `contains` into SQL LIKE without escaping it, so a bare % or _
  // would be a wildcard and a search for "%" would return every lead.
  const text = search.replace(/[\\%_]/g, '\\$&');

  const conditions: Prisma.LeadWhereInput[] = [
    { name: { contains: text, mode: 'insensitive' } },
    { email: { contains: text, mode: 'insensitive' } },
  ];

  // Phones are stored without formatting, so a phone-like term is compared by its
  // digits alone: "555-123" and "(555) 123" both find "+15551234567". A term with
  // letters skips this, or "john 2" would match every phone that contains a 2.
  const digits = search.replace(/\D/g, '');
  if (digits && PHONE_LIKE.test(search)) {
    conditions.push({ phone: { contains: digits } });
  }

  return conditions;
}
