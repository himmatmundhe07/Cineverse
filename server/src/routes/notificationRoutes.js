import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  registerPushToken,
  getPreferences,
  updatePreferences,
  triggerMovieCheck,
} from '../controllers/notificationController.js';

const router = express.Router();

// All routes are protected by JWT authentication
router.use(protect);

router.get('/', getNotifications);
router.patch('/read-all', markAllAsRead);
router.patch('/:id/read', markAsRead);
router.delete('/:id', deleteNotification);

router.post('/push-token', registerPushToken);
router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);

router.post('/test-movie-check', triggerMovieCheck);

export default router;
