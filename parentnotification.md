# 📚 Parent & Attendance API Documentation

This document explains **all available endpoints** for the **Parent Management & Attendance System**,  
including **every metric** the frontend can receive from the backend.  

It is designed to be **super easy to read** and **developer-friendly**, with **clear structure**, **emojis**, and **examples**.

---

## 🗂 Table of Contents
1. [👨‍👩‍👦 Parent Management](#-parent-management)
2. [🔗 Parent-Student Linking](#-parent-student-linking)
3. [🌐 WebSocket Connection](#-websocket-connection)
4. [📊 Parent Dashboard](#-parent-dashboard)
5. [📜 Child Attendance Report](#-child-attendance-report)
6. [🚨 Parent Alerts](#-parent-alerts)
7. [📩 Notification Preferences](#-notification-preferences)
8. [🛠 Routes Overview](#-routes-overview)

---

## 👨‍👩‍👦 Parent Management

### 1️⃣ `GET /parents`
**Description:** Retrieve **all parents** with their associated students and **latest attendance data**.

**Returns:**
- `message`: Status message
- `count`: Total number of parents
- `parents[]`:
  - `id`, `name`, `phone`, `email`, `address`, `picture`
  - `createdAt`, `updatedAt`
  - `students[]`:
    - `id`, `name`, `regNumber`, `picture`
    - `class`: `{ id, name }`
    - `attendances[]`: **latest 5** attendance records

---

### 2️⃣ `GET /parents/:id`
**Description:** Get **full details** of a single parent.

**Returns:**
- All parent fields above
- `students[]`: includes `qrCode` and **latest 10** attendance records
- `smsNotifications[]`: latest 20 SMS logs

---

### 3️⃣ `POST /parents`
**Description:** Create a new parent.

**Returns:**
- `message`
- `parent`: Newly created object

---

### 4️⃣ `PUT /parents/:id` & `PATCH /parents/:id`
**Description:** Update a parent's details.

**Returns:**
- `message`
- `parent`: Updated object

---

### 5️⃣ `DELETE /parents/:id`
**Description:** Delete a parent and reassign students to default parent.

**Returns:**
- `message`

---

### 6️⃣ `GET /parents/:id/students`
**Description:** Get all students linked to a parent.

**Returns:**
- `count`
- `students[]`: All student fields

---

## 🔗 Parent-Student Linking

### 1️⃣ `POST /parents/:id/link-student`
Link a student to a parent.

**Returns:**
- `message`
- `parent` with updated `students[]`

---

### 2️⃣ `DELETE /parents/:id/unlink-student/:studentId`
Unlink a student from a parent.

---

## 🌐 WebSocket Connection

### `POST /parents/:id/connect`
Register a WebSocket connection.

**Returns:**
- `message`
- `parentId`
- `studentsCount`

---

## 📊 Parent Dashboard

### `GET /parents/:id/dashboard`
**Description:** Get **daily & overall stats** for a parent's children.

**Returns:**
- `parent`: `{ id, name, email }`
- `children[]`:
  - `student`: `{ id, name, regNumber, picture, class }`
  - `today`: `{ isPresent, checkInTime, checkOutTime, isLate, duration }`
  - `metrics`:
    - `overall`: `{ totalDays, presentDays, lateDays, attendanceRate, punctualityRate }`
    - `streak`: `{ current, longest }`
    - `behaviorInsights`: custom analysis
  - `trends`: `{ weekly[], monthly[] }`
  - `recentAttendance[]`
- `summary`: `{ totalChildren, presentToday, averageAttendanceRate }`

---

## 📜 Child Attendance Report

### `GET /parents/:id/students/:studentId/report`
**Description:** Get detailed attendance report for a specific student.

**Returns:**
- `student`: `{ id, name, class, regNumber }`
- `period`: `{ startDate, endDate, totalDays }`
- `records[]`: Attendance records
- `metrics`:
  - `overall`: `{ totalDays, presentDays, lateDays, attendanceRate, punctualityRate }`
  - `punctuality`: `{ totalPresent, lateArrivals, punctualArrivals, punctualityRate }`
  - `streak`: `{ current, longest }`
- `trends`: `{ weekly[], monthly[] }`
- `patterns[]`: `{ date, isPresent, checkInTime, checkOutTime, isLate }`
- `classComparison`: Compare with peers

---

## 🚨 Parent Alerts

### `GET /parents/:id/alerts`
**Returns:**
- `alerts[]`:
  - `id`, `type` (`checkin` | `checkout`)
  - `studentId`, `studentName`, `studentRegNumber`, `className`
  - `timestamp`, `message`
  - `isLate` (checkin only)
  - `duration` (checkout only)
- `count`

---

## 📩 Notification Preferences

### `PATCH /parents/:id/notification-preferences`
Update notification settings.

**Returns:**
- `preferences`:
  - `enableCheckInNotifications`
  - `enableCheckOutNotifications`
  - `enableLateArrivalAlerts`
  - `enableAbsenceAlerts`
  - `pushNotificationToken`
  - `notificationHours`: `{ start, end }`

---

## 🛠 Routes Overview

```ts
// routes/parent.routes.ts
import { Hono } from 'hono';
import * as ParentController from '../controllers/parent.controller.ts';

const parentRouter = new Hono();

// CRUD
parentRouter.get('/', ParentController.getAllParents);
parentRouter.post('/', ParentController.createParent);
parentRouter.get('/:id', ParentController.getParentById);
parentRouter.put('/:id', ParentController.updateParent);
parentRouter.patch('/:id', ParentController.patchParent);
parentRouter.delete('/:id', ParentController.deleteParent);

// Students
parentRouter.get('/:id/students', ParentController.getParentStudents);
parentRouter.post('/:id/link-student', ParentController.linkStudentToParent);
parentRouter.delete('/:id/unlink-student/:studentId', ParentController.unlinkStudentFromParent);

// Dashboard & Reports
parentRouter.get('/:id/dashboard', ParentController.getParentDashboard);
parentRouter.get('/:id/students/:studentId/report', ParentController.getChildAttendanceReport);

// Alerts & Notifications
parentRouter.get('/:id/alerts', ParentController.getParentAlerts);
parentRouter.patch('/:id/notification-preferences', ParentController.updateNotificationPreferences);

// WebSocket
parentRouter.post('/:id/connect', ParentController.connectParentWebSocket);

export default parentRouter;
