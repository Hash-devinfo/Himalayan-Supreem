import type { Request, Response } from 'express';
import { parseOrThrow } from '../../middleware/validate.js';
import { sendCsv } from '../../utils/csv.js';
import * as auditAdminService from './auditAdmin.service.js';
import { auditQuerySchema } from './auditAdmin.validation.js';

export async function list(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(auditQuerySchema, req.query);
  if (query.format === 'csv') return sendCsv(res, await auditAdminService.auditCsv(query));
  res.json({ success: true, ...(await auditAdminService.listAudit(query)) });
}

export async function filters(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await auditAdminService.auditFilterOptions()) });
}

export async function getOne(req: Request<{ id: string }>, res: Response): Promise<void> {
  res.json({ success: true, ...(await auditAdminService.getAuditEntry(req.params.id)) });
}
