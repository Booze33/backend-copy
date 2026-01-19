import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { attendanceRoutes } from './routes/attendanceRoutes.ts';
import studentRoutes from './routes/studentRoutes.ts';
import classRoutes from './routes/classRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import parentRoutes from './routes/parentRoutes.ts';
import qrCodeRoutes from './routes/qrCodeRoutes.ts';
import notificationRoutes from './routes/notificationRoutes.ts';
import schoolRoutes from './routes/schoolRoutes.ts';
import cronRoutes from './routes/cronRoutes.ts';
import websocketRoutes from './routes/websocketRoutes.ts';

const app = new Hono();

app.use('*', cors({
  origin: ['http://localhost:3000', 'http://localhost:8081', '*'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowHeaders: ['Content-Type', 'Authorization', 'Upgrade', 'Connection'],
  credentials: true,
  exposeHeaders: ['Sec-WebSocket-Accept']
}));

app.use('*', async (c, next) => {
  const start = Date.now();
  const method = c.req.method;
  const url = c.req.url;
  await next();
  const ms = Date.now() - start;
  const status = c.res.status;

  let statusColor = '';
  if (status >= 200 && status < 300) statusColor = '\x1b[32m';
  else if (status >= 300 && status < 400) statusColor = '\x1b[33m';
  else if (status >= 400) statusColor = '\x1b[31m';

  console.log(`${method} ${url} - ${statusColor}${status}\x1b[0m (${ms}ms)`);
});

app.route('/attendance', attendanceRoutes);
app.route('/auth', authRoutes);
app.route('/students', studentRoutes);
app.route('/classes', classRoutes);
app.route('/parents', parentRoutes);
app.route('/qrCodes', qrCodeRoutes);
app.route('/cron', cronRoutes);
app.route('/notifications', notificationRoutes);
app.route('/schools', schoolRoutes);
app.route('/ws', websocketRoutes); 

app.get('/', (c) => c.json({ 
  status: 'healthy', 
  message: 'School Management API',
  timestamp: new Date().toISOString()
}));


// In your main app file
app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

export default app;