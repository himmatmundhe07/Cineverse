import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { handleGetDiscoverHome } from '../controllers/discoverController.js';

const router = express.Router();

// Unified Home Dashboard endpoint with ETag / 304 caching (authenticated users only)
router.get('/home', protect, handleGetDiscoverHome);

export default router;
