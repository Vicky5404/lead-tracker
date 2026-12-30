import { Router } from 'express';
import { createLead, listLeads } from '../controllers/lead.controller.js';

export const leadRouter = Router();

leadRouter.get('/', listLeads);
leadRouter.post('/', createLead);
