import dns from 'node:dns';
import mongoose from 'mongoose';

const isLoopbackOnlyDns = (servers) =>
  Array.isArray(servers) &&
  servers.length > 0 &&
  servers.every((addr) => addr === '127.0.0.1' || addr === '::1');

/**
 * Establishes a resilient MongoDB connection using Mongoose.
 * Uses process.env.MONGODB_URI and handles Windows Node c-ares loopback DNS SRV issues.
 */
export const connectDB = async (uri = process.env.MONGODB_URI) => {
  if (!uri) {
    throw new Error(
      'MONGODB_URI environment variable is not defined. Create backend/.env (copied from backend/.env.example) and set MONGODB_URI.'
    );
  }

  mongoose.set('strictQuery', true);

  if (uri.startsWith('mongodb+srv://') && isLoopbackOnlyDns(dns.getServers())) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  try {
    return await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 20,
    });
  } catch (err) {
    if (
      uri.startsWith('mongodb+srv://') &&
      (err?.code === 'ECONNREFUSED' || err?.message?.includes('querySrv'))
    ) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      return await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: 20,
      });
    }
    throw err;
  }
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
