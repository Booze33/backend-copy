import { Hono } from 'hono';
import { getStudentQRCode, createQRCodeForStudent } from '../controllers/qrCodeController.ts';
import { authMiddleware } from '../middleware/auth.ts';

const qrCodeRoutes = new Hono();

qrCodeRoutes.get('/students/:studentId/qrcode', authMiddleware, getStudentQRCode);
qrCodeRoutes.post('/students/qrcode', authMiddleware, createQRCodeForStudent);

export default qrCodeRoutes;