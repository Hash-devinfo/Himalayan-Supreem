import dotenv from "dotenv";

dotenv.config({ quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    console.error("Check your .env file (copy it from .env.example).");
    process.exit(1);
  }
  return value;
}

const jwtSecret = required("JWT_SECRET");
if (jwtSecret.length < 32) {
  console.error("JWT_SECRET must be at least 32 characters long.");
  process.exit(1);
}

// Email (optional until the business has an email account). All four must be set, or email is off.
function smtpSettings() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM;
  if (!host || !user || !pass || !from) return null;
  const port = Number(process.env.SMTP_PORT) || 587;
  return {
    host,
    port,
    // Port 465 uses TLS from the start; 587 upgrades with STARTTLS
    secure: process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === "true"
      : port === 465,
    user,
    pass,
    from,
  };
}
// Photo storage (Cloudinary). Optional until the business has an account. All three must be set.
function cloudinarySettings() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;
  // Folder inside the Cloudinary account, so test and live photos can be kept apart
  const folder = process.env.CLOUDINARY_FOLDER?.trim() || "himalayan-supreme";
  return { cloudName, apiKey, apiSecret, folder };
}
function postexSettings() {
  const token = process.env.POSTEX_TOKEN?.trim();
  if (!token) return null;
  const mode = process.env.POSTEX_ENV?.trim().toLowerCase() === 'live' ? 'live' : 'uat';
  const baseUrl = mode === 'live' ? 'https://api.postex.pk' : 'https://stg-api.postex.pk';
  return { token, mode, baseUrl } as const;
}
const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT) || 5000,
  clientUrls: required("CLIENT_URL")
    .split(",")
    .map((url) => url.trim()),
    postex: postexSettings(),
  mongoUri: required("MONGO_URI"),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
  smtp: smtpSettings(),
  cloudinary: cloudinarySettings(),
  // Running on Vercel (set by Vercel itself): no app.listen, no in-process timers
  isVercel: process.env.VERCEL === "1",
  // Scheduled jobs on Vercel call /api/jobs/... with "Authorization: Bearer <CRON_SECRET>"
  cronSecret: process.env.CRON_SECRET?.trim() || null,
} as const;

export default env;
