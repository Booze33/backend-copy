import cron from 'node-cron';
import prisma from '../../config/prisma.js';
import { NotificationService } from './notificationService.js';

export function startScheduledTasks() {
  console.log('🕐 Starting scheduled notification tasks...');

  cron.schedule('0 10 * * 1-5', async () => {
    console.log('⏰ Running daily absence check...');
    await checkAbsentStudents();
  });

  cron.schedule('0 15 * * 5', async () => {
    console.log('⏰ Sending weekly attendance summaries...');
    await sendWeeklyAttendanceSummary();
  });

  console.log('✅ Scheduled tasks initialized');
}

async function checkAbsentStudents() {
  try {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const students = await prisma.student.findMany({
      include: {
        attendances: {
          where: {
            createdAt: {
              gte: startOfDay,
              lte: endOfDay
            }
          }
        },
        parent: true
      }
    });

    const absentStudents = students.filter(student => 
      student.attendances.length === 0 && student.parent
    );

    console.log(`📊 Found ${absentStudents.length} absent students`);

    for (const student of absentStudents) {
      await NotificationService.sendAttendanceNotification(
        student.id,
        'absent',
        { date: today.toISOString().split('T')[0] }
      );
    }

  } catch (error) {
    console.error('Absent student check error:', error);
  }
}

async function sendWeeklyAttendanceSummary() {
  try {
    const parents = await prisma.parent.findMany({
      include: {
        students: {
          include: {
            attendances: {
              where: {
                createdAt: {
                  gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                }
              }
            }
          }
        }
      }
    });

    for (const parent of parents) {
      const summary = parent.students.map(student => {
        const weeklyAttendances = student.attendances;
        const presentDays = weeklyAttendances.filter(a => 
          a.status === 'present' || a.status === 'late'
        ).length;
        const lateDays = weeklyAttendances.filter(a => a.status === 'late').length;
        
        return {
          studentName: student.name,
          presentDays,
          lateDays,
          totalDays: weeklyAttendances.length
        };
      });

      await prisma.notification.create({
        data: {
          parentId: parent.id,
          title: 'Weekly Attendance Summary',
          message: 'Your weekly attendance report is ready',
          data: JSON.stringify({ type: 'weekly_summary', summary })
        }
      });
    }

    console.log(`📈 Weekly summaries sent to ${parents.length} parents`);

  } catch (error) {
    console.error('Weekly summary error:', error);
  }
}