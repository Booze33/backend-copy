import { Hono } from 'hono';
import { 
    markNotificationAsRead, 
    markAllNotificationsAsRead,  
    getUnreadCount 
} from '../controllers/notificationController.ts';
import { authMiddleware, parentOnlyMiddleware } from '../middleware/auth.ts';
import prisma from '../config/prisma.ts';

const notificationRoutes = new Hono();

notificationRoutes.use('*', authMiddleware);
notificationRoutes.use('*', parentOnlyMiddleware);

notificationRoutes.post('/register-device', async (c) => {
  try {
    const { parentId, deviceToken } = await c.req.json();

    if (!deviceToken || !parentId) {
      return c.json({ error: 'Device token and Parent ID are required' }, 400);
    }

    await prisma.parent.update({
      where: { id: parentId },
      data: { 
        deviceToken: deviceToken,
        updatedAt: new Date()
      }
    });

    return c.json({ 
        message: 'Device registered successfully',
        deviceToken 
    }, 200);
  } catch (error) {
    console.error('Device registration error:', error);
    return c.json({ error: 'Failed to register device' }, 500);
  }
});

notificationRoutes.get('/unread-count', getUnreadCount);

notificationRoutes.patch('/:id/read', markNotificationAsRead);

notificationRoutes.patch('/read-all', markAllNotificationsAsRead);

export default notificationRoutes;