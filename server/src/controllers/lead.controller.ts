import type { Request, Response } from 'express';
import * as leadService from '../services/lead.service.js';
import { createLeadSchema } from '../validators/lead.validator.js';

export async function createLead(req: Request, res: Response): Promise<void> {
  const input = createLeadSchema.parse(req.body);
  const lead = await leadService.createLead(input);
  res.status(201).json(lead);
}
