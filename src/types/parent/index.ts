export interface Parent {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

export interface Student {
  id: string;
  name: string;
  picture?: string;
  class: {
    id: string;
    name: string;
  };
  school: {
    id: string;
    name: string;
  };
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  status: 'present' | 'late' | 'absent';
  duration?: number;
}

export interface NotificationPreferences {
  enableCheckInNotifications: boolean;
  enableCheckOutNotifications: boolean;
  enableLateArrivalAlerts: boolean;
  enableAbsenceAlerts: boolean;
  deviceToken?: string;
}

export interface AttendanceMetrics {
  attendanceRate: number;
  totalDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
}
