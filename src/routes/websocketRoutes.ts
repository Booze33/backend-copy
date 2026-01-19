import { Hono } from 'hono';
import { WebSocketManager } from '../utils/websocket/WebSocketManager.js';

const websocketRoutes = new Hono();

websocketRoutes.get('/parents/:parentId/status', async (c) => {
  const parentId = c.req.param('parentId');
  const isConnected = WebSocketManager.isConnected(parentId);
  
  return c.json({
    connected: isConnected,
    parentId,
    timestamp: new Date().toISOString()
  });
});

websocketRoutes.post('/parents/:parentId/test', async (c) => {
  const parentId = c.req.param('parentId');
  
  const testNotification = {
    event: 'notification',
    data: {
      type: 'test',
      studentName: 'Test Student',
      message: 'This is a test notification'
    },
    timestamp: new Date().toISOString()
  };

  const sent = WebSocketManager.broadcastToParent(parentId, testNotification);
  
  return c.json({
    message: 'Test notification sent',
    sent,
    timestamp: new Date().toISOString()
  });
});

websocketRoutes.get('/stats', async (c) => {
  const stats = WebSocketManager.getConnectionStats();
  return c.json({
    ...stats,
    timestamp: new Date().toISOString()
  });
});

export default websocketRoutes;