// Phase 21: product certificates (lab reports, halal, organic, licences).
// Customers can view them on the product page; there is no download (BR-10).
export const CERTIFICATE_STATUSES = ['active', 'archived'] as const;
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];

// PLACEHOLDERS: change them to what suits the business
export const CERTIFICATE_WATERMARK = 'Himalayan Supreme - view only'; // written across every customer view
export const CERTIFICATE_VIEW_MINUTES = 10; // a view link stops working after this
export const CERTIFICATE_ALERT_DAYS = 30; // warn the admin this many days before a certificate expires

export const CERTIFICATE_MAX_MB = 4; // Vercel accepts at most 4.5 MB per request
export const CERTIFICATE_VIEW_WIDTH = 1400; // px, enough to read small print
