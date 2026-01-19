import { Hono } from 'hono';
import { register, login, getCurrentUser, createUser, forgotPassword, resetPassword, deleteUser, verifyEmail, getAllUsers } from '../controllers/authController.ts';
import { authMiddleware } from '../middleware/auth.ts';

const authRoutes = new Hono();

authRoutes.post('/register', register);
authRoutes.post('/signin', login);
authRoutes.post('/create', authMiddleware, createUser);
authRoutes.post('/forgot-password', forgotPassword);
authRoutes.post('/reset-password', resetPassword);
authRoutes.post('/verify-email', verifyEmail);
authRoutes.get('/me', authMiddleware, getCurrentUser);
authRoutes.delete('/delete/:userid', authMiddleware, deleteUser);
authRoutes.get('/', authMiddleware, getAllUsers);

export default authRoutes;