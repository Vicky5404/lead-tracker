import { Router } from 'express';
import { createLead } from '../controllers/lead.controller.js';

export const leadRouter = Router();

leadRouter.post('/', createLead);
