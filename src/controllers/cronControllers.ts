import type { Context } from "hono";
import { NotificationService } from "../utils/notifications/notificationService.ts";

import { prisma } from "../utils/db/prismaUtils.ts";
const notificationService = new NotificationService();

export const triggerDailyAbsenceCheck = async (c: Context) => {
    try {
        const authHeader = c.req.header('Authorization');
        const expectedAuth = `Bearer ${process.env.CRON_SECRET}`;
        
        if (authHeader !== expectedAuth) {
            return c.json({ error: 'Unauthorized' }, 401);
        }

        //await notificationService.sendAttendanceNotification();
        
        return c.json({ 
            message: 'Daily absence check completed successfully',
            timestamp: new Date().toISOString()
        }, 200);
    } catch (error) {
        console.error('Error in daily absence check:', error);
        return c.json({ 
            error: 'Failed to complete daily absence check',
            details: error instanceof Error ? error.message : 'Unknown error'
        }, 500);
    }
};

export const getAbsenceCheckStatus = async (c: Context) => {
    try {
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        
        // Check if absence notifications were already sent today
        const todayNotifications = await prisma.notification.findMany({
            where: {
                type: 'ABSENCE_NOTICE',
                sentAt: {
                    gte: startOfDay
                }
            },
            select: {
                id: true,
                sentAt: true
            }
        });

        return c.json({
            today: today.toDateString(),
            absenceNotificationsSent: todayNotifications.length,
            lastNotification: todayNotifications[0]?.sentAt || null,
            status: todayNotifications.length > 0 ? 'completed' : 'pending'
        }, 200);
    } catch (error) {
        console.error('Error getting absence check status:', error);
        return c.json({ error: 'Failed to get status' }, 500);
    }
};