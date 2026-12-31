import { z } from 'zod';
import { LeadStatus } from '../generated/prisma/enums.js';

const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;
const MAX_EMAIL_LENGTH = 254;

export const createLeadSchema = z.object(
  {
    name: z
      .string({ error: 'Name is required' })
      .trim()
      .min(1, 'Name is required')
      .max(100, 'Name must be 100 characters or fewer')
      // PostgreSQL text cannot hold a null character, so the insert would fail.
      .refine((name) => !name.includes('\0'), 'Name contains an invalid character'),

    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .pipe(z.email('Enter a valid email address').max(MAX_EMAIL_LENGTH, 'Email is too long')),

    phone: z
      .string({ error: 'Phone is required' })
      .trim()
      .min(1, 'Phone is required')
      .regex(/^\+?[\d\s()-]+$/, 'Phone can contain only digits, spaces, +, -, ( and )')
      .refine((phone) => {
        const digits = phone.replace(/\D/g, '').length;
        return digits >= MIN_PHONE_DIGITS && digits <= MAX_PHONE_DIGITS;
      }, `Phone must have ${MIN_PHONE_DIGITS} to ${MAX_PHONE_DIGITS} digits`)
      // Stored as digits with an optional leading +, so "+1 (555) 123-4567" and
      // "+1 555 123 4567" are the same value and a phone search can ignore formatting.
      .transform((phone) => phone.replace(/[\s()-]/g, '')),
  },
  { error: 'Request body must be a JSON object' },
);

const leadStatusSchema = z.enum(LeadStatus, {
  error: `Status must be one of: ${Object.values(LeadStatus).join(', ')}`,
});

export const listLeadsQuerySchema = z.object({
  search: z
    .string({ error: 'Search must be a single text value' })
    .trim()
    // No field is longer than an email, so a longer term could never match.
    .max(MAX_EMAIL_LENGTH, `Search must be ${MAX_EMAIL_LENGTH} characters or fewer`)
    // PostgreSQL text cannot hold a null character (%00), so the query would fail.
    .refine((search) => !search.includes('\0'), 'Search contains an invalid character')
    // A blank search (?search= or only spaces) means "no search".
    .transform((search) => search || undefined)
    .optional(),
  // An empty value (?status=) means "no filter", the same as leaving it out.
  status: z.preprocess((value) => (value === '' ? undefined : value), leadStatusSchema.optional()),
});

export const leadIdParamsSchema = z.object({
  id: z.uuid('Lead id must be a valid UUID'),
});

export const updateLeadStatusSchema = z.object(
  { status: leadStatusSchema },
  { error: 'Request body must be a JSON object' },
);

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;
