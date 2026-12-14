import express, { type Express, type Request, type Response } from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import env from "./config/env.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import authRoutes from "./modules/auth/auth.routes.js";
import {
  categoryAdminRoutes,
  categoryPublicRoutes,
} from "./modules/categories/category.routes.js";
import {
  productAdminRoutes,
  productPublicRoutes,
} from "./modules/products/product.routes.js";
import { inventoryAdminRoutes } from "./modules/inventory/inventory.routes.js";
import { settingsAdminRoutes, storePublicRoutes } from './modules/settings/settings.routes.js';import { deliveryAdminRoutes, deliveryPublicRoutes } from './modules/delivery/delivery.routes.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { checkoutRoutes } from './modules/checkout/checkout.routes.js';
import { orderAdminRoutes } from './modules/orders/order.routes.js';
import { orderPublicRoutes } from './modules/orders/orderPublic.routes.js';
import { notificationAdminRoutes } from './modules/notifications/notification.routes.js';
import { reportAdminRoutes } from './modules/reports/report.routes.js';
import { refundAdminRoutes } from './modules/refunds/refund.routes.js';
import { pageAdminRoutes, pagePublicRoutes } from './modules/pages/page.routes.js';
import { customerAdminRoutes } from './modules/customers/customer.routes.js';
import { analyticsPublicRoutes } from './modules/analytics/analytics.routes.js';
import { visitorCookie } from './modules/analytics/visitor.js';
import { reviewAdminRoutes, reviewPublicRoutes } from './modules/reviews/review.routes.js';
import { promotionAdminRoutes } from './modules/promotions/promotion.routes.js';
import { postexAdminRoutes } from './modules/integrations/postex/postex.routes.js';
import { certificateAdminRoutes, certificatePublicRoutes } from './modules/certificates/certificate.routes.js';
import { auditAdminRoutes } from './modules/audit/audit.routes.js';
import { jobRoutes } from './jobs/jobs.routes.js';
import { serverlessReady } from './middleware/serverlessReady.js';







const app: Express = express();

// 0. Server settings
if (env.isProduction) {
  app.set("trust proxy", 1);
}
app.disable("x-powered-by");

// 1. Security and parsing (run on every request)
app.use(helmet());
app.use(cors({ origin: env.clientUrls, credentials: true }));
// On Vercel: connect to the database (once per instance) before handling the request
if (env.isVercel) {
  app.use(serverlessReady);
}
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

if (!env.isProduction) {
  app.use(morgan("dev"));
}

// Scheduled jobs (Vercel Cron Jobs, protected by CRON_SECRET): before the rate limit
app.use('/api/jobs', jobRoutes);

// 2. Rate limit for all API routes
app.use("/api", apiLimiter);

// 3. Routes
app.get("/api/health", (_req: Request, res: Response) => {
  const dbConnected = mongoose.connection.readyState === 1;

  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    status: dbConnected ? "ok" : "degraded",
    database: dbConnected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/admin/auth", authRoutes);
app.use("/api/categories", categoryPublicRoutes);
// Anonymous visitor ID for analytics, on storefront routes only (never on admin routes)
app.use(['/api/products', '/api/cart', '/api/checkout', '/api/analytics'], visitorCookie);
app.use("/api/admin/categories", categoryAdminRoutes);
app.use("/api/products", productPublicRoutes);
app.use("/api/admin/products", productAdminRoutes);
app.use("/api/admin/inventory", inventoryAdminRoutes);
app.use('/api/admin/settings', settingsAdminRoutes);
app.use('/api/store', storePublicRoutes);
app.use('/api/delivery', deliveryPublicRoutes);
app.use('/api/admin/delivery', deliveryAdminRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/admin/orders', orderAdminRoutes);
app.use('/api/orders', orderPublicRoutes);
app.use('/api/admin/notifications', notificationAdminRoutes);
app.use('/api/admin/refunds', refundAdminRoutes);
app.use('/api/admin/reports', reportAdminRoutes);
app.use('/api/pages', pagePublicRoutes);
app.use('/api/admin/pages', pageAdminRoutes);
app.use('/api/admin/customers', customerAdminRoutes);
app.use('/api/analytics', analyticsPublicRoutes);
app.use('/api/reviews', reviewPublicRoutes);
app.use('/api/admin/reviews', reviewAdminRoutes);
app.use('/api/admin/promotions', promotionAdminRoutes);
app.use('/api/admin/integrations/postex', postexAdminRoutes);
app.use('/api/certificates', certificatePublicRoutes);
app.use('/api/admin/certificates', certificateAdminRoutes);
app.use('/api/admin/audit', auditAdminRoutes);
// 4. Error handling (must be last)
app.use(notFound);
app.use(errorHandler);

export default app;
