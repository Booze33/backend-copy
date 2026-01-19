import prisma from '../config/prisma.js';
import { NotificationService } from './notifications/notificationService.js';

export class AttendanceEventHandler {
  static async handleCheckIn(studentId: string, checkInTime: Date) {
    try {
      const today = new Date();
      const startOfDay = new Date(today.setHours(0, 0, 0, 0));
      const endOfDay = new Date(today.setHours(23, 59, 59, 999));

      let attendance = await prisma.attendance.findFirst({
        where: {
          studentId,
          createdAt: {
            gte: startOfDay,
            lte: endOfDay
          }
        }
      });

      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: { class: true }
      });

      if (!student) {
        throw new Error('Student not found');
      }

      const schoolStartTime = new Date(checkInTime);
      schoolStartTime.setHours(8, 0, 0, 0);
      const isLate = checkInTime > schoolStartTime;

      if (attendance) {
        attendance = await prisma.attendance.update({
          where: { id: attendance.id },
          data: {
            checkInTime,
            status: isLate ? 'late' : 'present'
          }
        });
      } else {
        attendance = await prisma.attendance.create({
          data: {
            studentId,
            classId: student.classId,
            checkInTime,
            status: isLate ? 'late' : 'present',
            year: checkInTime.getFullYear(),
            day: checkInTime.getDate()
          }
        });
      }

      const notificationType = isLate ? 'late' : 'checkin';
      await NotificationService.sendAttendanceNotification(
        studentId,
        notificationType,
        {
          checkInTime: checkInTime.toISOString(),
          isLate
        }
      );

      console.log(`✅ Check-in processed for student ${studentId}: ${isLate ? 'LATE' : 'ON TIME'}`);
      return attendance;

    } catch (error) {
      console.error('Check-in handler error:', error);
      throw error;
    }
  }

  static async handleCheckOut(studentId: string, checkOutTime: Date) {
    try {
      const today = new Date();
      const startOfDay = new Date(today.setHours(0, 0, 0, 0));
      const endOfDay = new Date(today.setHours(23, 59, 59, 999));

      const attendance = await prisma.attendance.findFirst({
        where: {
          studentId,
          createdAt: {
            gte: startOfDay,
            lte: endOfDay
          }
        }
      });

      if (!attendance) {
        throw new Error('No check-in record found for today');
      }

      let duration = null;
      if (attendance.checkInTime) {
        duration = Math.round((checkOutTime.getTime() - attendance.checkInTime.getTime()) / (1000 * 60)); // minutes
      }

      const updatedAttendance = await prisma.attendance.update({
        where: { id: attendance.id },
        data: {
          checkOutTime,
          duration
        }
      });

      await NotificationService.sendAttendanceNotification(
        studentId,
        'checkout',
        {
          checkOutTime: checkOutTime.toISOString(),
          duration
        }
      );

      console.log(`✅ Check-out processed for student ${studentId}, duration: ${duration} minutes`);
      return updatedAttendance;

    } catch (error) {
      console.error('Check-out handler error:', error);
      throw error;
    }
  }
}