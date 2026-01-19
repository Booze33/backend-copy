import prisma from '../config/prisma.ts';
import type { AttendanceMetrics } from '../types/attendance/AttendanceByDay.ts';

export class AttendanceCalculator {
  static async getActiveTermForSchool(schoolId: string) {
    return await prisma.schoolTerm.findFirst({
      where: {
        schoolId,
        isActive: true
      },
      include: {
        schoolDays: {
          where: {
            dayType: 'SCHOOL_DAY'
          },
          orderBy: { date: 'asc' }
        }
      }
    });
  }

  static async getTermByDate(schoolId: string, date: Date) {
    return await prisma.schoolTerm.findFirst({
      where: {
        schoolId,
        startDate: { lte: date },
        endDate: { gte: date }
      },
      include: {
        schoolDays: {
          where: {
            dayType: 'SCHOOL_DAY'
          },
          orderBy: { date: 'asc' }
        }
      }
    });
  }

  static async getStudentAttendanceRate(
    studentId: string,
    termId?: string
  ): Promise<AttendanceMetrics> {
    try {
      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: { school: true }
      });

      if (!student) {
        throw new Error('Student not found');
      }

      let term;

      if (termId) {
        term = await prisma.schoolTerm.findUnique({
          where: { id: String(termId) },
          include: {
            schoolDays: {
              where: { dayType: 'SCHOOL_DAY' },
              orderBy: { date: 'asc' }
            }
          }
        });
      } else {
        term = await this.getActiveTermForSchool(student.schoolId);
      }

      if (!term) {
        console.warn(`No active term found for school ${student.schoolId}`);
        return this.getLegacyAttendanceRate(studentId);
      }

      const totalSchoolDays = term.schoolDays.length;

      const attendances = await prisma.attendance.findMany({
        where: {
          studentId,
          createdAt: {
            gte: term.startDate,
            lte: term.endDate
          }
        },
        orderBy: { createdAt: 'asc' }
      });

      const presentDays = attendances.filter(a => 
        a.status === 'present' || a.status === 'late'
      ).length;
      
      const lateDays = attendances.filter(a => a.status === 'late').length;
      const absentDays = this.calculateAbsentDays(term.schoolDays, attendances);

      const attendanceRate = totalSchoolDays > 0 
        ? (presentDays / totalSchoolDays) * 100 
        : 0;

      return {
        attendanceRate: Math.round(attendanceRate * 100) / 100,
        totalSchoolDays,
        presentDays,
        lateDays,
        absentDays,
        termInfo: {
          id: term.id,
          name: term.name,
          startDate: term.startDate,
          endDate: term.endDate
        }
      };

    } catch (error) {
      console.error('Attendance calculation error:', error);
      return {
        attendanceRate: 0,
        totalSchoolDays: 0,
        presentDays: 0,
        lateDays: 0,
        absentDays: 0
      };
    }
  }

  private static calculateAbsentDays(schoolDays: any[], attendances: any[]): number {
    const attendanceDates = new Set(
      attendances.map(a => a.createdAt.toISOString().split('T')[0])
    );

    let absentCount = 0;
    const today = new Date();

    for (const schoolDay of schoolDays) {
      const dayDate = new Date(schoolDay.date);

      if (dayDate <= today) {
        const dateStr = dayDate.toISOString().split('T')[0];
        if (!attendanceDates.has(dateStr)) {
          absentCount++;
        }
      }
    }

    return absentCount;
  }

  private static async getLegacyAttendanceRate(studentId: string): Promise<AttendanceMetrics> {
    const currentDate = new Date();
    const startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const endDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

    const attendances = await prisma.attendance.findMany({
      where: {
        studentId,
        createdAt: {
          gte: startDate,
          lte: endDate
        }
      }
    });

    const totalDays = attendances.length;
    const presentDays = attendances.filter(a => 
      a.status === 'present' || a.status === 'late'
    ).length;
    const lateDays = attendances.filter(a => a.status === 'late').length;
    const absentDays = totalDays - presentDays;

    const attendanceRate = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;

    return {
      attendanceRate: Math.round(attendanceRate * 100) / 100,
      totalSchoolDays: totalDays,
      presentDays,
      lateDays,
      absentDays
    };
  }

  static async getTodayAttendance(studentId: string) {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    return await prisma.attendance.findFirst({
      where: {
        studentId,
        createdAt: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  static async generateAttendanceReport(studentId: string, termId: string) {
    const metrics = await this.getStudentAttendanceRate(studentId, termId);
    
    if (!metrics.termInfo) {
      throw new Error('Term information not available');
    }

    const report = await prisma.attendanceReport.upsert({
      where: {
        studentId_termId: {
          studentId,
          termId
        }
      },
      create: {
        studentId,
        termId,
        totalSchoolDays: metrics.totalSchoolDays,
        presentDays: metrics.presentDays,
        lateDays: metrics.lateDays,
        absentDays: metrics.absentDays,
        attendanceRate: metrics.attendanceRate
      },
      update: {
        totalSchoolDays: metrics.totalSchoolDays,
        presentDays: metrics.presentDays,
        lateDays: metrics.lateDays,
        absentDays: metrics.absentDays,
        attendanceRate: metrics.attendanceRate,
        generatedAt: new Date()
      }
    });

    return report;
  }

  static async getStudentAttendanceHistory(studentId: string, schoolId: string) {
    const reports = await prisma.attendanceReport.findMany({
      where: { 
        studentId,
        term: { schoolId }
      },
      include: {
        term: {
          select: {
            id: true,
            name: true,
            startDate: true,
            endDate: true,
            isActive: true
          }
        }
      },
      orderBy: {
        term: {
          startDate: 'desc'
        }
      }
    });

    return reports.map(report => ({
      termId: report.termId,
      termName: report.term.name,
      termStartDate: report.term.startDate,
      termEndDate: report.term.endDate,
      isActiveTerm: report.term.isActive,
      totalSchoolDays: report.totalSchoolDays,
      presentDays: report.presentDays,
      lateDays: report.lateDays,
      absentDays: report.absentDays,
      attendanceRate: report.attendanceRate,
      generatedAt: report.generatedAt
    }));
  }
}