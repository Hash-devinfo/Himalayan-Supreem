// Vercel entry point. Vercel first runs "npm run build" (TypeScript -> dist/),
// then serves every request through this one function (see vercel.json).
// Not used on your laptop: "npm run dev" and "npm start" use src/server.ts as before.
import app from '../dist/app.js';

export default app;
