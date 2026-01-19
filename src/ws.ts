import { Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import { WebSocketManager } from './utils/websocket/WebSocketManager.js';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key';

export class WebSocketService {
  private wss: WebSocketServer;

  constructor(server: Server) {
    this.wss = new WebSocketServer({ 
      noServer: true,
      clientTracking: true,
      perMessageDeflate: false,
    });

    this.setupServerUpgrade(server);
    this.setupWebSocket();
    console.log('✅ WebSocket server initialized');
  }

  private setupServerUpgrade(server: Server) {
    server.on('upgrade', (request, socket, head) => {
      try {
        const url = new URL(request.url!, `http://${request.headers.host}`);
        console.log('⬆️ Upgrade request for:', url.pathname);

        if (url.pathname.startsWith('/ws/parents/')) {
          console.log('✅ Accepting WebSocket upgrade');
          
          this.wss.handleUpgrade(request, socket, head, (ws) => {
            this.wss.emit('connection', ws, request);
          });
        } else {
          console.log('❌ Rejecting upgrade for path:', url.pathname);
          socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
          socket.destroy();
        }
      } catch (error) {
        console.error('❌ Upgrade error:', error);
        socket.write('HTTP/1.1 500 Internal Server Error\r\n\r\n');
        socket.destroy();
      }
    });
  }

  private setupWebSocket() {
    this.wss.on('connection', (ws: WebSocket, request) => {
      try {
        console.log('📡 New WebSocket connection');
        console.log('Request URL:', request.url);

        const url = new URL(request.url!, `http://${request.headers.host}`);
        console.log('Full pathname:', url.pathname);
        
        const pathParts = url.pathname.split('/').filter(p => p);
        console.log('Path parts:', pathParts);

        if (pathParts.length !== 3 || pathParts[0] !== 'ws' || pathParts[1] !== 'parents') {
          console.error('❌ Invalid path format');
          ws.close(1008, 'Invalid path. Expected: /ws/parents/{parentId}');
          return;
        }

        const parentId = pathParts[2];
        const token = url.searchParams.get('token');

        console.log('Parent ID:', parentId);
        console.log('Token present:', !!token);

        if (!token) {
          console.error('❌ No token provided');
          ws.close(1008, 'Token required');
          return;
        }

        let decoded: any;
        try {
          decoded = jwt.verify(token, JWT_SECRET);
          console.log('✅ Token verified');
        } catch (error) {
          console.error('❌ Token verification failed:', error);
          ws.close(1008, 'Invalid token');
          return;
        }

        if (decoded.parentId !== parentId) {
          console.error('❌ Token mismatch');
          ws.close(1008, 'Token mismatch');
          return;
        }

        console.log(`✅ WebSocket authenticated for parent: ${parentId}`);

        WebSocketManager.addConnection(parentId, ws);

        ws.send(JSON.stringify({
          event: 'connected',
          data: { 
            parentId, 
            message: 'Connected successfully',
            timestamp: new Date().toISOString()
          },
          timestamp: new Date().toISOString()
        }));

        ws.on('message', (data) => {
          this.handleMessage(parentId, ws, data);
        });

        ws.on('close', (code, reason) => {
          console.log(`🔌 WebSocket closed for ${parentId}:`, code, reason.toString());
          WebSocketManager.removeConnection(parentId);
        });

        ws.on('error', (error) => {
          console.error(`❌ WebSocket error for ${parentId}:`, error);
          WebSocketManager.removeConnection(parentId);
        });

      } catch (error) {
        console.error('❌ Connection setup error:', error);
        ws.close(1011, 'Internal error');
      }
    });

    const interval = setInterval(() => {
      this.wss.clients.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        }
      });
    }, 30000);

    this.wss.on('close', () => {
      clearInterval(interval);
    });
  }

  private handleMessage(parentId: string, ws: WebSocket, data: any) {
    try {
      const message = JSON.parse(data.toString());
      console.log('📨 Message from', parentId, ':', message);

      switch (message.type) {
        case 'ping':
          ws.send(JSON.stringify({
            event: 'pong',
            data: { message: 'pong' },
            timestamp: new Date().toISOString()
          }));
          break;

        case 'preferences':
          WebSocketManager.broadcastToParent(parentId, {
            event: 'preferences_updated',
            data: { preferences: message.data },
            timestamp: new Date().toISOString()
          });
          break;

        default:
          ws.send(JSON.stringify({
            event: 'error',
            data: { message: 'Unknown message type' },
            timestamp: new Date().toISOString()
          }));
      }
    } catch (error) {
      console.error('❌ Message handling error:', error);
    }
  }

  public broadcastToParent(parentId: string, message: any): boolean {
    return WebSocketManager.broadcastToParent(parentId, message);
  }

  public getConnectionStats() {
    return WebSocketManager.getConnectionStats();
  }
}

export function injectWebSocket(server: Server): WebSocketService {
  return new WebSocketService(server);
}