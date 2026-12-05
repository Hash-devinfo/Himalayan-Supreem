import { Router } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { validateBody } from '../../middleware/validate.js';
import * as settingsController from './settings.controller.js';
import { updateSettingsSchema } from './settings.validation.js';
import { imageUpload } from '../../middleware/imageUpload.js';
import * as logoController from './logo.controller.js';
import { MAX_LOGO_MB } from './logo.service.js';
import * as storefrontController from './storefront.controller.js';
import { updateStorefrontSchema } from './storefront.validation.js';
import { MAX_HERO_IMAGE_MB } from '../../constants/storefront.js';
// Admin: /api/admin/settings
export const settingsAdminRoutes = Router();

settingsAdminRoutes.use(requireAdmin);

settingsAdminRoutes.get('/', settingsController.get);
settingsAdminRoutes.patch('/', validateBody(updateSettingsSchema), settingsController.update);


// Store logo (multipart field "image")
settingsAdminRoutes.post('/logo', imageUpload(MAX_LOGO_MB), logoController.upload);
settingsAdminRoutes.delete('/logo', logoController.remove);

// Home page content (storefront) and its banner photo (multipart fields "image" + "alt")
settingsAdminRoutes.get('/storefront', storefrontController.get);
settingsAdminRoutes.patch('/storefront', validateBody(updateStorefrontSchema), storefrontController.update);
settingsAdminRoutes.post('/storefront/hero-image', imageUpload(MAX_HERO_IMAGE_MB), storefrontController.uploadHeroImage);
settingsAdminRoutes.delete('/storefront/hero-image', storefrontController.removeHeroImage);

// Public: /api/store (name, logo, contact details for the website) and /api/store/home (home page content)
export const storePublicRoutes = Router();

storePublicRoutes.get('/', logoController.storeInfo);
storePublicRoutes.get('/home', storefrontController.home);