import 'dotenv/config';
import http from 'node:http';
import createApp from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import User from './models/User.js';
import { clearPresenceRegistry, initSocketServer } from './sockets/socket.js';

const PORT = Number(process.env.PORT || 5000);
const HOST = '0.0.0.0';

let httpServer;
let io;
let isShuttingDown = false;

const startServer = async () => {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

    // Reset stale online flags from any prior unclean shutdown
    await User.updateMany({ isOnline: true }, { $set: { isOnline: false } });

    const app = createApp();
    httpServer = http.createServer(app);
    io = initSocketServer(httpServer);
    app.set('io', io);

    httpServer.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Update PORT in backend/.env or stop the conflicting process.`);
      } else {
        console.error('HTTP server error:', err);
      }
      process.exit(1);
    });

    httpServer.listen(PORT, HOST, () => {
      console.log(`PulseChat backend listening on http://${HOST}:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Starting graceful shutdown...`);

  try {
    clearPresenceRegistry();
    await User.updateMany({ isOnline: true }, { $set: { isOnline: false, lastSeen: new Date() } });

    if (io) {
      await new Promise((resolve) => io.close(() => resolve()));
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
    await disconnectDB();
    console.log('Shutdown completed cleanly.');
    process.exit(0);
  } catch (err) {
    console.error('Error during graceful shutdown:', err);
    process.exit(1);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

startServer();
