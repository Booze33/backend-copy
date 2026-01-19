import prisma from '../../config/prisma.js';
import { WebSocketManager } from '../websocket/WebSocketManager.js';
import { Expo } from 'expo-server-sdk';

const expo = new Expo();

export class NotificationService {
  static async sendAttendanceNotification(
    studentId: string,
    type: 'checkin' | 'checkout' | 'late' | 'absent',
    additionalData?: any
  ) {
    try {
      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: {
          parent: true,
          class: true,
          school: true
        }
      });

      if (!student?.parent) {
        console.log(`No parent found for student ${studentId}`);
        return false;
      }

      const parent = student.parent;

      const shouldSend = this.shouldSendNotification(parent, type);
      if (!shouldSend) {
        console.log(`Notification type ${type} disabled for parent ${parent.id}`);
        return false;
      }

      const { title, message } = this.createNotificationMessage(student.name, type, additionalData);

      const notification = await prisma.notification.create({
        data: {
          parentId: parent.id,
          title,
          message,
          data: JSON.stringify({
            type,
            studentId: student.id,
            studentName: student.name,
            className: student.class.name,
            schoolName: student.school.name,
            ...additionalData
          })
        }
      });

      const wsMessage = {
        event: type,
        data: {
          type,
          studentId: student.id,
          studentName: student.name,
          className: student.class.name,
          timestamp: new Date().toISOString(),
          ...additionalData
        },
        timestamp: new Date().toISOString()
      };

      const wsSent = WebSocketManager.broadcastToParent(parent.id, wsMessage);

      if (parent.deviceToken && Expo.isExpoPushToken(parent.deviceToken)) {
        const pushMessage = {
          to: parent.deviceToken,
          sound: 'default' as const,
          title,
          body: message,
          data: {
            type,
            studentId: student.id,
            studentName: student.name,
            notificationId: notification.id
          }
        };

        try {
          await expo.sendPushNotificationsAsync([pushMessage]);
          console.log(`📱 Push notification sent to ${parent.email}`);
        } catch (pushError) {
          console.error('Push notification error:', pushError);
        }
      }

      console.log(`🔔 Notification sent: ${type} for ${student.name} to ${parent.email}`);
      return true;

    } catch (error) {
      console.error('Notification service error:', error);
      return false;
    }
  }

  private static shouldSendNotification(parent: any, type: string): boolean {
    switch (type) {
      case 'checkin':
        return parent.enableCheckInNotifications;
      case 'checkout':
        return parent.enableCheckOutNotifications;
      case 'late':
        return parent.enableLateArrivalAlerts;
      case 'absent':
        return parent.enableAbsenceAlerts;
      default:
        return true;
    }
  }

  private static createNotificationMessage(studentName: string, type: string, additionalData?: any) {
    switch (type) {
      case 'checkin':
        return {
          title: 'Check-in Alert',
          message: `${studentName} has arrived at school`
        };
      case 'checkout':
        return {
          title: 'Check-out Alert',
          message: `${studentName} has been picked up from school`
        };
      case 'late':
        return {
          title: 'Late Arrival Alert',
          message: `${studentName} arrived late to school`
        };
      case 'absent':
        return {
          title: 'Absence Alert',
          message: `${studentName} is absent today`
        };
      default:
        return {
          title: 'School Alert',
          message: `Update for ${studentName}`
        };
    }
  }
}