import { Router } from 'express';
import { createLead, listLeads, updateLeadStatus } from '../controllers/lead.controller.js';

export const leadRouter = Router();

leadRouter.get('/', listLeads);
leadRouter.post('/', createLead);
leadRouter.patch('/:id/status', updateLeadStatus);
