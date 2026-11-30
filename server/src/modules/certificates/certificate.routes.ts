import { Router } from 'express';
import { CERTIFICATE_MAX_MB } from '../../constants/certificates.js';
import { imageUpload } from '../../middleware/imageUpload.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { validateBody } from '../../middleware/validate.js';
import * as certificateController from './certificate.controller.js';
import { certificateLinksSchema, certificateStatusSchema, createCertificateSchema, updateCertificateSchema } from './certificate.validation.js';

// Public: /api/certificates (view only; there is no download route)
export const certificatePublicRoutes = Router();

certificatePublicRoutes.get('/:id/link', certificateController.viewLink);
certificatePublicRoutes.get('/:id/view', certificateController.view);

// Admin: /api/admin/certificates
export const certificateAdminRoutes = Router();

certificateAdminRoutes.use(requireAdmin);

certificateAdminRoutes.get('/', certificateController.list);
certificateAdminRoutes.get('/alerts', certificateController.alerts);
certificateAdminRoutes.post('/', validateBody(createCertificateSchema), certificateController.create);
certificateAdminRoutes.get('/:id', certificateController.getOne);
certificateAdminRoutes.patch('/:id', validateBody(updateCertificateSchema), certificateController.update);
certificateAdminRoutes.patch('/:id/status', validateBody(certificateStatusSchema), certificateController.changeStatus);
certificateAdminRoutes.post('/:id/image', imageUpload(CERTIFICATE_MAX_MB), certificateController.setImage);
certificateAdminRoutes.put('/:id/links', validateBody(certificateLinksSchema), certificateController.setLinks);
certificateAdminRoutes.get('/:id/preview', certificateController.preview);
