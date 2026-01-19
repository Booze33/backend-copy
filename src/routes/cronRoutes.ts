// routes/cronRoutes.ts
import { Hono } from 'hono';
import { getAbsenceCheckStatus, triggerDailyAbsenceCheck } from '../controllers/cronControllers.ts';
//import { triggerDailyAbsenceCheck, getAbsenceCheckStatus } from '../controllers/cronController.ts';

const cronRoutes = new Hono();

// Endpoint to trigger daily absence check (would be called by cron job)
cronRoutes.post('/daily-absence-check', triggerDailyAbsenceCheck);

// Endpoint to check status of daily absence notifications
cronRoutes.get('/absence-check-status', getAbsenceCheckStatus);

export default cronRoutes;