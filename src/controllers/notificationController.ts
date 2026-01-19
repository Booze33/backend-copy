import type { Context } from "hono";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const getUnreadCount = async (c: Context) => {
    try {
        const parentId = c.get('parentId');

        if (!parentId) {
            return c.json({ error: 'Parent ID not found in context' }, 401);
        }

        const count = await prisma.notification.count({
            where: {
                parentId: parentId,
                read: false
            }
        });

        return c.json({
            unreadCount: count
        }, 200);
    } catch (error) {
        console.error('Error in getUnreadCount:', error);
        return c.json({ error: 'Failed to get unread count' }, 500);
    }
};

export const markNotificationAsRead = async (c: Context) => {
  try {
    const notificationId = c.req.param('id');

    await prisma.notification.update({
      where: { id: notificationId },
      data: {
        read: true,
        readAt: new Date()
      }
    });

    return c.json({ message: 'Notification marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    return c.json({ message: 'Internal server error' }, 500);
  }
};

export const markAllNotificationsAsRead = async (c: Context) => {
    try {
        const parentId = c.get('parentId');

        if (!parentId) {
            return c.json({ error: 'Parent ID not found in context' }, 401);
        }

        const result = await prisma.notification.updateMany({
            where: {
                parentId: parentId,
                read: false
            },
            data: {
                read: true,
                readAt: new Date()
            }
        });

        return c.json({
            message: `${result.count} notifications marked as read successfully`,
            count: result.count
        }, 200);
    } catch (error) {
        console.error('Error in markAllNotificationsAsRead:', error);
        return c.json({ error: 'Failed to mark notifications as read' }, 500);
    }
};