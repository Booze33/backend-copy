import { serve } from '@hono/node-server';
import app from './app.js';
import { Server } from 'http';
import { startScheduledTasks } from './utils/notifications/scheduler.js';
import { injectWebSocket } from './ws.js';

startScheduledTasks();

const port = process.env.PORT ? parseInt(process.env.PORT) : 3008;

const server = serve(
  { fetch: app.fetch, port },
  (info) => {
    console.log(`🚀 Server running on http://localhost:${info.port}`);
    console.log(`📡 WebSocket available at ws://localhost:${info.port}/ws/parents/:parentId`);
  }
) as Server;

const wsService = injectWebSocket(server);

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close();
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close();
});