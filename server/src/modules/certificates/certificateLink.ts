import { createHmac, timingSafeEqual } from 'node:crypto';
import env from '../../config/env.js';
import { CERTIFICATE_VIEW_MINUTES } from '../../constants/certificates.js';

// A view link for one certificate that stops working after a few minutes.
// The code is a signature of the certificate ID and the end time made with the server's secret
// key: it cannot be changed or extended, and nothing is stored in the database.

function signature(certificateId: string, expiresAt: number): string {
  return createHmac('sha256', env.jwtSecret).update(`certificate-view:${certificateId}:${expiresAt}`).digest('base64url');
}

export function certificateViewLink(certificateId: string, now = Date.now()): { viewUrl: string; expiresAt: Date } {
  const expiresAt = now + CERTIFICATE_VIEW_MINUTES * 60_000;
  return {
    // Relative to the API, so it works behind any domain
    viewUrl: `/api/certificates/${certificateId}/view?exp=${expiresAt}&sig=${signature(certificateId, expiresAt)}`,
    expiresAt: new Date(expiresAt),
  };
}

export function isValidViewLink(certificateId: string, exp: unknown, sig: unknown, now = Date.now()): boolean {
  if (typeof exp !== 'string' || typeof sig !== 'string' || !/^\d{10,16}$/.test(exp)) return false;
  const expiresAt = Number(exp);
  if (expiresAt < now || expiresAt > now + CERTIFICATE_VIEW_MINUTES * 60_000 + 60_000) return false;
  const expected = Buffer.from(signature(certificateId, expiresAt));
  const given = Buffer.from(sig);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
