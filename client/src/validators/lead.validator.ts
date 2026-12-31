import type { CreateLeadInput } from '../types/lead';

export type LeadFieldErrors = Partial<Record<keyof CreateLeadInput, string>>;

// Mirrors server/src/validators/lead.validator.ts so mistakes show without a request.
// The server still has the final say: it checks email format more strictly than this.
export function validateLead(input: CreateLeadInput): LeadFieldErrors {
  const errors: LeadFieldErrors = {};

  const name = input.name.trim();
  if (!name) {
    errors.name = 'Name is required';
  } else if (name.length > 100) {
    errors.name = 'Name must be 100 characters or fewer';
  }

  const email = input.email.trim();
  if (!email) {
    errors.email = 'Email is required';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address';
  }

  const phone = input.phone.trim();
  const phoneDigits = phone.replace(/\D/g, '').length;
  if (!phone) {
    errors.phone = 'Phone is required';
  } else if (!/^\+?[\d\s()-]+$/.test(phone)) {
    errors.phone = 'Phone can contain only digits, spaces, +, -, ( and )';
  } else if (phoneDigits < 7 || phoneDigits > 15) {
    errors.phone = 'Phone must have 7 to 15 digits';
  }

  return errors;
}
