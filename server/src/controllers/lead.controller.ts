import type { Request, Response } from 'express';
import * as leadService from '../services/lead.service.js';
import { createLeadSchema } from '../validators/lead.validator.js';

export async function createLead(req: Request, res: Response): Promise<void> {
  const input = createLeadSchema.parse(req.body);
  const lead = await leadService.createLead(input);
  res.status(201).json(lead);
}

export async function listLeads(_req: Request, res: Response): Promise<void> {
  const leads = await leadService.listLeads();
  res.status(200).json(leads);
}
