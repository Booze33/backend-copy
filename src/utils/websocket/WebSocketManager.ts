import { WebSocket } from 'ws';

interface ParentConnection {
  parentId: string;
  ws: WebSocket;
  connectedAt: Date;
}

export class WebSocketManager {
  private static connections: Map<string, ParentConnection> = new Map();

  static addConnection(parentId: string, ws: WebSocket) {
    this.connections.set(parentId, {
      parentId,
      ws,
      connectedAt: new Date()
    });
    
    console.log(`📡 WebSocket connection added for parent: ${parentId}`);
    console.log(`📊 Total active connections: ${this.connections.size}`);
  }

  static removeConnection(parentId: string) {
    const removed = this.connections.delete(parentId);
    if (removed) {
      console.log(`📡 WebSocket connection removed for parent: ${parentId}`);
      console.log(`📊 Total active connections: ${this.connections.size}`);
    }
  }

  static isConnected(parentId: string): boolean {
    const connection = this.connections.get(parentId);
    return connection?.ws.readyState === WebSocket.OPEN;
  }

  static broadcastToParent(parentId: string, message: any): boolean {
    const connection = this.connections.get(parentId);
    
    if (connection && connection.ws.readyState === WebSocket.OPEN) {
      try {
        connection.ws.send(JSON.stringify(message));
        console.log(`📤 Message sent to parent ${parentId}:`, message.event || message.type);
        return true;
      } catch (error) {
        console.error(`❌ Failed to send message to parent ${parentId}:`, error);
        this.removeConnection(parentId);
        return false;
      }
    }
    
    console.log(`⚠️ No active connection for parent: ${parentId}`);
    return false;
  }

  static broadcastToAll(message: any): number {
    let sentCount = 0;
    
    this.connections.forEach((connection, parentId) => {
      if (this.broadcastToParent(parentId, message)) {
        sentCount++;
      }
    });
    
    console.log(`📢 Broadcast message sent to ${sentCount}/${this.connections.size} connections`);
    return sentCount;
  }

  static getConnectionStats() {
    return {
      totalConnections: this.connections.size,
      connections: Array.from(this.connections.values()).map(conn => ({
        parentId: conn.parentId,
        connectedAt: conn.connectedAt,
        isOpen: conn.ws.readyState === WebSocket.OPEN
      }))
    };
  }
}