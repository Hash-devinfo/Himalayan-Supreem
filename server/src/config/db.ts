import mongoose from 'mongoose';
import env from './env.js';

mongoose.set('strictQuery', true);
mongoose.set('sanitizeFilter', true);

let connecting: Promise<void> | null = null;

// Safe to call many times: connects once and reuses the connection.
// On Vercel a failed connection is reported to the request (503) instead of stopping the process.
export async function connectDB(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = (async () => {
      try {
        const conn = await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
        console.log(`MongoDB connected: ${conn.connection.host} / database: ${conn.connection.name}`);
        mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
        mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));
      } catch (error) {
        connecting = null; // the next request tries again
        const message = error instanceof Error ? error.message : String(error);
        console.error(`MongoDB connection failed: ${message}`);
        if (!env.isVercel) process.exit(1);
        throw error;
      }
    })();
  }
  await connecting;
}

export async function disconnectDB(): Promise<void> {
  await mongoose.connection.close();
  console.log('MongoDB connection closed');
}