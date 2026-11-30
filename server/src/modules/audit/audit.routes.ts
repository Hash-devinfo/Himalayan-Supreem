import { Router } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import * as auditAdminController from './auditAdmin.controller.js';

// Admin: /api/admin/audit (read only: there are no routes to change or delete records)
export const auditAdminRoutes = Router();

auditAdminRoutes.use(requireAdmin);

auditAdminRoutes.get('/', auditAdminController.list);
auditAdminRoutes.get('/filters', auditAdminController.filters);
auditAdminRoutes.get('/:id', auditAdminController.getOne);
