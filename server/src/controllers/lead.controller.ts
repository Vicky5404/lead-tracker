import type { Request, Response } from 'express';
import * as leadService from '../services/lead.service.js';
import {
  createLeadSchema,
  leadIdParamsSchema,
  listLeadsQuerySchema,
  updateLeadStatusSchema,
} from '../validators/lead.validator.js';

export async function createLead(req: Request, res: Response): Promise<void> {
  const input = createLeadSchema.parse(req.body);
  const lead = await leadService.createLead(input);
  res.status(201).json(lead);
}

export async function listLeads(req: Request, res: Response): Promise<void> {
  const filters = listLeadsQuerySchema.parse(req.query);
  const leads = await leadService.listLeads(filters);
  res.status(200).json(leads);
}

export async function updateLeadStatus(req: Request, res: Response): Promise<void> {
  const { id } = leadIdParamsSchema.parse(req.params);
  const { status } = updateLeadStatusSchema.parse(req.body);
  const lead = await leadService.updateLeadStatus(id, status);
  res.status(200).json(lead);
}
