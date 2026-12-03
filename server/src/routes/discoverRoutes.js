import express from 'express';
import { optionalProtect } from '../middleware/authMiddleware.js';
import { handleGetDiscoverHome } from '../controllers/discoverController.js';

const router = express.Router();

// Unified Home Dashboard endpoint with ETag / 304 caching
router.get('/home', optionalProtect, handleGetDiscoverHome);

export default router;
