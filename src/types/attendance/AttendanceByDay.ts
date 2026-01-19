export interface AttendanceByDay {
    day: number;
    year: number;
    _count: {
        studentId: number;
    };
}

export interface AttendanceMetrics {
  attendanceRate: number;
  totalSchoolDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  termInfo?: {
    id: string;
    name: string;
    startDate: Date;
    endDate: Date;
  };
}