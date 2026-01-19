import { Hono } from 'hono';
import { 
  getAllParents, 
  getParentById, 
  createParent, 
  updateParent, 
  deleteParent, 
  getParentStudents, 
  linkStudentToParent, 
  unlinkStudentFromParent, 
  patchParent,
  getCurrentParent,
  forgotParentPassword,
  resetParentPassword,
  getParentDashboard,
  getChildAttendanceReport,
  getNotificationPreferences,
  updateNotificationPreferences,
  getNotificationAlerts,
  jwtMiddleware,
} from '../controllers/parentController.ts';
import { authMiddleware } from '../middleware/auth.ts';
import { logInParent } from '../controllers/parentController.ts';

const parentRoutes = new Hono();

// Get all parents
parentRoutes.get('/', getAllParents);

// Logged in user
parentRoutes.get('/me', authMiddleware, getCurrentParent);

// SignIn parent
parentRoutes.post('/signin', logInParent)

parentRoutes.post('/forgot-password', forgotParentPassword);
parentRoutes.post('/reset-password', resetParentPassword);

parentRoutes.use('/:id/*', jwtMiddleware);

// Get a single parent by ID
parentRoutes.get('/:id', getParentById);

// Create a new parent
parentRoutes.post('/', createParent);

// Update a parent
parentRoutes.put('/:id', authMiddleware, updateParent);

// Partially update a parent
parentRoutes.patch('/:id', patchParent);

// Delete a parent
parentRoutes.delete('/:id', deleteParent);

// Get all students for a parent
parentRoutes.get('/:id/students', authMiddleware, getParentStudents);

// Link a student to a parent
parentRoutes.post('/:id/students', authMiddleware, linkStudentToParent);

// Unlink a student from a parent
parentRoutes.delete('/:id/students/:studentId', authMiddleware, unlinkStudentFromParent);

parentRoutes.get('/:id/dashboard', authMiddleware, getParentDashboard);
parentRoutes.get('/:id/children/:studentId/report', authMiddleware, getChildAttendanceReport);
parentRoutes.get('/:id/fetch/preferences', authMiddleware, getNotificationPreferences);
parentRoutes.patch('/:id/preferences', authMiddleware, updateNotificationPreferences);
parentRoutes.get('/:id/alerts', authMiddleware, getNotificationAlerts);

export default parentRoutes;
