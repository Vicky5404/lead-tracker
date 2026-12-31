// Same values, in the same order, as the LeadStatus enum in server/prisma/schema.prisma.
export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Won', 'Lost'] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

// A lead as the API sends it. JSON has no date type, so createdAt arrives as an
// ISO 8601 string such as "2026-12-30T10:15:00.000Z".
export type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: LeadStatus;
  createdAt: string;
};

export type CreateLeadInput = Pick<Lead, 'name' | 'email' | 'phone'>;

// An empty string means "no filter", matching the value of an empty input or select.
export type LeadFilters = {
  search: string;
  status: LeadStatus | '';
};
