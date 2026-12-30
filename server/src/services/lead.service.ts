import { prisma } from '../db.js';
import { HttpError } from '../errors.js';
import { Prisma, type Lead } from '../generated/prisma/client.js';
import type { CreateLeadInput } from '../validators/lead.validator.js';

const UNIQUE_VIOLATION = 'P2002';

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

export function listLeads(): Promise<Lead[]> {
  return prisma.lead.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}
