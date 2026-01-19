import { Hono } from 'hono';
import { checkIn, checkOut, getStudentStatistics, getWeeklyAttendanceReport, getLateVsOnTimeAttendance, getClassWiseAttendance, getAttendanceTrend, getMonthlyAttendanceReport, getAverageAttendancePercentage, getClassStatistics, getMostAttendedDays, getAttendanceByStudentId, getAllAttendances } from '../controllers/attendanceController.ts';

export const attendanceRoutes = new Hono();

attendanceRoutes.get('/:studentId', async (c) => {
  const studentId = c.req.param('studentId');

  // Replace with actual DB call or service
  const attendanceRecords = await getAttendanceByStudentId(studentId); // you write this function
  return c.json(attendanceRecords);
});

// Get all attendance records
attendanceRoutes.get('/', async (c) => {
  // Replace with actual DB call or service
  const attendanceRecords = await getAllAttendances(); // you write this function
  return c.json(attendanceRecords);
});

// Get student statistics
attendanceRoutes.get('/student/:studentId/statistics', getStudentStatistics);

// Get class statistics
attendanceRoutes.get('/class/:classId/statistics', getClassStatistics);

// Get most attended days for a class
attendanceRoutes.get('/class/:classId/most-attended-days', getMostAttendedDays);

// Get average attendance percentage for a student
attendanceRoutes.get('/student/:studentId/average-attendance', async (c) => {
  const studentId = c.req.param('studentId');
  const percentage = await getAverageAttendancePercentage(studentId);
  return c.json({ averageAttendancePercentage: percentage });
});

// Get monthly attendance report for a student
attendanceRoutes.get('/student/:studentId/monthly-report/:year/:month', async (c) => {
  const studentId = c.req.param('studentId');
  const month = parseInt(c.req.param('month'));
  const year = parseInt(c.req.param('year'));
  const report = await getMonthlyAttendanceReport(studentId, month, year);
  return c.json(report);
});

// Get attendance trend for a student
attendanceRoutes.get('/student/:studentId/attendance-trend', async (c) => {
  const studentId = c.req.param('studentId');
  const startDate = new Date(c.req.query('startDate') || '');
  const endDate = new Date(c.req.query('endDate') || '');
  const trend = await getAttendanceTrend(studentId, startDate, endDate);
  return c.json(trend);
});

// Get class-wise attendance
attendanceRoutes.get('/class/:classId/attendance', async (c) => {
  const classId = c.req.param('classId');
  const attendance = await getClassWiseAttendance(classId);
  return c.json(attendance);
});

// Get late vs on-time attendance for a student
attendanceRoutes.get('/student/:studentId/late-vs-ontime', async (c) => {
  const studentId = c.req.param('studentId');
  const thresholdTime = c.req.query('thresholdTime') || '00:00:00';
  const result = await getLateVsOnTimeAttendance(studentId, thresholdTime);
  return c.json(result);
});

// Get weekly attendance report for a student
attendanceRoutes.get('/student/:studentId/weekly-report', async (c) => {
  const studentId = c.req.param('studentId');
  const startDate = new Date(c.req.query('startDate') || '1970-01-01');
  const endDate = new Date(c.req.query('endDate') || '1970-01-01');
  const report = await getWeeklyAttendanceReport(studentId, startDate, endDate);
  return c.json(report);
});




// Routes
attendanceRoutes.post('/check-in', checkIn);
attendanceRoutes.post('/check-out', checkOut);


