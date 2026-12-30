import { z } from 'zod';

const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

export const createLeadSchema = z.object(
  {
    name: z
      .string({ error: 'Name is required' })
      .trim()
      .min(1, 'Name is required')
      .max(100, 'Name must be 100 characters or fewer'),

    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .pipe(z.email('Enter a valid email address').max(254, 'Email is too long')),

    phone: z
      .string({ error: 'Phone is required' })
      .trim()
      .min(1, 'Phone is required')
      .regex(/^\+?[\d\s()-]+$/, 'Phone can contain only digits, spaces, +, -, ( and )')
      .refine((phone) => {
        const digits = phone.replace(/\D/g, '').length;
        return digits >= MIN_PHONE_DIGITS && digits <= MAX_PHONE_DIGITS;
      }, `Phone must have ${MIN_PHONE_DIGITS} to ${MAX_PHONE_DIGITS} digits`),
  },
  { error: 'Request body must be a JSON object' },
);

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
