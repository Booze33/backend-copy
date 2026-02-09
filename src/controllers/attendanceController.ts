import type { Context } from "hono";
import prisma from "../config/prisma.ts";

import type { AttendanceByDay } from "../types/attendance/AttendanceByDay.ts";
import { validateQRCode } from '../utils/qrcode/qrCodeUtils.js';
import { AttendanceEventHandler } from "../utils/attendanceEventHandler.ts";

export async function getAllAttendances() {
  return await prisma.attendance.findMany({
    include: {
      student: {
        select: {
          id: true,
          name: true,
        },
      },
      class: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}

export async function getAttendanceByStudentId(studentId: string) {
  return await prisma.attendance.findMany({
    where: {
      studentId: studentId, // keep as string
    },
    orderBy: {
      checkInTime: 'desc', // Order by check-in time instead of date
    },
  });
}




// Function to retrieve detailed attendance stats for a student
export async function getStudentStatistics(c: Context) {
  const studentId = c.req.param("studentId");
  
  // Get total attendance days, absences, and attendance percentage
  const totalAttendance = await prisma.attendance.count({
    where: { studentId },
  });
  
  const totalClasses = await prisma.class.count();  // Count the total number of classes available
  
  const absences = totalClasses - totalAttendance; // Calculate absences
  const attendancePercentage = (totalAttendance / totalClasses) * 100; // Calculate attendance percentage

  return c.json({
    studentId,
    totalAttendance,
    absences,
    attendancePercentage,
  });
}

// Function to retrieve detailed attendance stats for a class
export async function getClassStatistics(c: Context) {
  const classId = c.req.param("classId");

  // Get total students in the class
  const totalStudents = await prisma.class.findUnique({
    where: { id: classId },
    select: { students: { select: { id: true } } },
  }).students.length;

  // Get attendance statistics for the class
  const classAttendanceRecords = await prisma.attendance.groupBy({
    by: ['studentId'],
    _count: {
      studentId: true,
    },
    where: { classId },
  });

  const totalAttendance: number = classAttendanceRecords.reduce((acc: number, record: { _count: { studentId: number } }) => acc + record._count.studentId, 0);
  const attendanceRate = (totalAttendance / (totalStudents * 1)) * 100; // Class-wide attendance percentage

  return c.json({
    classId,
    totalStudents,
    totalAttendance,
    attendanceRate,
  });
}

// Function to get the most attended days in a class (when the most students were present)
export async function getMostAttendedDays(c: Context) {
  const classId = c.req.param("classId");

  const attendanceByDay = await prisma.attendance.groupBy({
    by: ['day', 'year'],
    _count: {
      studentId: true,
    },
    where: { classId },
  });

  const sortedDays: AttendanceByDay[] = attendanceByDay.sort((a: AttendanceByDay, b: AttendanceByDay) => b._count.studentId - a._count.studentId);

  return c.json(sortedDays.slice(0, 5)); // Get the top 5 most attended days
}

export async function getAverageAttendancePercentage(studentId: string): Promise<number> {
  const attendances = await prisma.attendance.findMany({
    where: { studentId },
  });
  const totalClasses = attendances.length;
  const attendedClasses: number = attendances.filter((att: { checkOutTime: Date | null }) => att.checkOutTime !== null).length;
  return (attendedClasses / totalClasses) * 100;
}

export async function getMonthlyAttendanceReport(studentId: string, month: number, year: number) {
  const attendances = await prisma.attendance.findMany({
    where: {
      studentId: studentId.toString(),
      year,
      day: {
        gte: new Date(year, month - 1, 1).getDate(),
        lte: new Date(year, month, 0).getDate(),
      },
    },
  });

  const totalClasses = attendances.length;
  const attendedClasses: number = attendances.filter((att: { checkOutTime: Date | null }) => att.checkOutTime !== null).length;
  const missedClasses = totalClasses - attendedClasses;

  return { totalClasses, attendedClasses, missedClasses };
}

export async function getAttendanceTrend(studentId: string, startDate: Date, endDate: Date) {
  const attendances = await prisma.attendance.findMany({
    where: {
      studentId,
      checkInTime: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const totalClasses = attendances.length;
  const attendedClasses: number = attendances.filter((att: { checkOutTime: Date | null }) => att.checkOutTime !== null).length;
  const attendancePercentage = (attendedClasses / totalClasses) * 100;

  return { totalClasses, attendedClasses, attendancePercentage };
}

export async function getClassWiseAttendance(classId: string): Promise<{ attended: number; missed: number; attendancePercentage: number }> {
  const attendances = await prisma.attendance.findMany({
    where: { classId },
  });

  const totalStudents = attendances.length;
  const attendedStudents: number = attendances.filter((att: { checkOutTime: Date | null }) => att.checkOutTime !== null).length;
  const missedStudents = totalStudents - attendedStudents;
  const attendancePercentage = (attendedStudents / totalStudents) * 100;

  return { attended: attendedStudents, missed: missedStudents, attendancePercentage };
}

export async function getLateVsOnTimeAttendance(studentId: string, thresholdTime: string): Promise<{ late: number; onTime: number }> {
  const attendances = await prisma.attendance.findMany({
    where: { studentId },
  });
  
  // Parse the threshold time (assuming format HH:MM:SS)
  const [hours, minutes, seconds] = thresholdTime.split(':').map(Number);
  
  const lateAttendances = attendances.filter((att: { checkInTime: Date | null }) => {
    // Skip records with null checkInTime
    if (!att.checkInTime) return false;
    
    const checkInTime = new Date(att.checkInTime);
    // Compare only the time part
    return checkInTime.getHours() > hours || 
           (checkInTime.getHours() === hours && checkInTime.getMinutes() > minutes) ||
           (checkInTime.getHours() === hours && checkInTime.getMinutes() === minutes && checkInTime.getSeconds() > seconds);
  }).length;
  
  const onTimeAttendances = attendances.length - lateAttendances;
  
  return { late: lateAttendances, onTime: onTimeAttendances };
}

export async function getWeeklyAttendanceReport(studentId: string, startDate: Date, endDate: Date) {
  const attendances = await prisma.attendance.findMany({
    where: {
      studentId,
      checkInTime: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const totalClasses = attendances.length;
  const attendedClasses: number = attendances.filter((att: { checkOutTime: Date | null }) => att.checkOutTime !== null).length;
  const missedClasses = totalClasses - attendedClasses;

  return { totalClasses, attendedClasses, missedClasses };
}

export const checkIn = async (c: Context) => {
  try {
    const { qrCode } = await c.req.json();

    if (!qrCode) {
      return c.json({ error: 'QR code is required' }, 400);
    }

    // Validate QR code and get student
    const validatedStudent = await validateQRCode(qrCode);

    // Fetch student with class and parent info for the response
    const student = await prisma.student.findUnique({
      where: { id: validatedStudent.id },
      select: {
        id: true,
        name: true,
        picture: true,
        class: { select: { id: true, name: true } },
        parent: { select: { id: true, name: true } },
      },
    });

    // Process check-in
    const attendance = await AttendanceEventHandler.handleCheckIn(
      validatedStudent.id,
      new Date()
    );

    return c.json({
      message: 'Check-in successful',
      attendance: {
        id: attendance.id,
        studentId: attendance.studentId,
        checkInTime: attendance.checkInTime,
        status: attendance.status,
      },
      student,
    }, 201);

  } catch (error) {
    console.error('Check-in error:', error);
    return c.json({ 
      error: error instanceof Error ? error.message : 'Check-in failed' 
    }, 500);
  }
};

export const checkOut = async (c: Context) => {
  try {
    const { qrCode } = await c.req.json();

    if (!qrCode) {
      return c.json({ error: 'QR code is required' }, 400);
    }

    // Validate QR code and get student
    const validatedStudent = await validateQRCode(qrCode);

    // Fetch student with class and parent info for the response
    const student = await prisma.student.findUnique({
      where: { id: validatedStudent.id },
      select: {
        id: true,
        name: true,
        picture: true,
        class: { select: { id: true, name: true } },
        parent: { select: { id: true, name: true } },
      },
    });

    // Process check-out
    const attendance = await AttendanceEventHandler.handleCheckOut(
      validatedStudent.id,
      new Date()
    );

    return c.json({
      message: 'Check-out successful',
      attendance: {
        id: attendance.id,
        studentId: attendance.studentId,
        checkInTime: attendance.checkInTime,
        checkOutTime: attendance.checkOutTime,
        duration: attendance.duration,
      },
      student,
    });

  } catch (error) {
    console.error('Check-out error:', error);
    return c.json({ 
      error: error instanceof Error ? error.message : 'Check-out failed' 
    }, 500);
  }
};