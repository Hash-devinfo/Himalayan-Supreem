import type { NextFunction, Request, Response } from 'express';
import { connectDB } from '../config/db.js';
import { loadInventoryRules } from '../modules/settings/inventoryRules.js';

// Vercel only: each new server instance connects to the database and loads the inventory
// rules before its first request (on a normal server, server.ts does this at start-up).
let ready: Promise<void> | null = null;

export async function serverlessReady(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    ready ??= (async () => {
      await connectDB();
      await loadInventoryRules();
    })();
    await ready;
    next();
  } catch (error) {
    ready = null; // try again on the next request
    console.error('Server not ready:', error);
    res.status(503).json({ success: false, message: 'The store is starting up. Please try again in a moment.' });
  }
}
