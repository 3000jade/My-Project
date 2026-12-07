import { Router } from 'express';
import { PropertyController } from '../controllers/property.controller';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import { shareEmailRateLimiter } from '../middleware/rateLimiter.middleware';
import {
  createPropertySchema,
  updatePropertySchema,
  queryPropertySchema,
  proposePropertyEditSchema,
  approveEditRequestSchema,
  rejectEditRequestSchema,
  queryEditRequestsSchema,
  shareListingEmailSchema,
  markPropertySoldSchema,
} from '../schemas/property.schema';
import multer from 'multer';
import os from 'os';
import path from 'path';
import fs from 'fs';

const uploadDir = path.join(os.tmpdir(), 'cp-uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
]);

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB per file to avoid disk exhaustion
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MEDIA_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

const router = Router();

/**
 * Public & Authenticated Listing Discovery routes (optionalAuth populates user role for brokers/agents)
 */
router.get('/count', optionalAuth, validateQuery(queryPropertySchema), PropertyController.countProperties);
router.get('/', optionalAuth, validateQuery(queryPropertySchema), PropertyController.listProperties);

/**
 * Edit Request & Proposal routes (Must precede /:id)
 */
// List edit requests (Brokers/Admins view all; Agents view their own)
router.get(
  '/edit-requests',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  validateQuery(queryEditRequestsSchema),
  PropertyController.getEditRequests
);

// Get single edit request by ID
router.get(
  '/edit-requests/:requestId',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  PropertyController.getEditRequestById
);

// Approve edit request (Brokers and Admins only)
router.post(
  '/edit-requests/:requestId/approve',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(approveEditRequestSchema),
  PropertyController.approveEditRequest
);

// Reject edit request with required remarks (Brokers and Admins only)
router.post(
  '/edit-requests/:requestId/reject',
  requireAuth,
  requireRole(['broker', 'admin']),
  validateBody(rejectEditRequestSchema),
  PropertyController.rejectEditRequest
);

// Cancel pending edit request (Proposing Agent only)
router.post(
  '/edit-requests/:requestId/cancel',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  PropertyController.cancelEditRequest
);

/**
 * Single Property routes
 */
router.get('/:id', optionalAuth, PropertyController.getProperty);

/**
 * Public Property Share-by-Email route (Rate-limited, honeypot-protected)
 */
router.post(
  '/:id/share-email',
  optionalAuth,
  shareEmailRateLimiter,
  validateBody(shareListingEmailSchema),
  PropertyController.shareListingEmail
);

/**
 * Protected Property Management routes (Requires Bearer Auth Token + RBAC)
 */
// Restricted: Brokers/admins always; verified agents only if granted can_create_listings by their broker
router.post(
  '/',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  validateBody(createPropertySchema),
  PropertyController.createProperty
);

// Brokers/admins can directly mutate any property; agents can only update their own Drafts
router.put(
  '/:id',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  validateBody(updatePropertySchema),
  PropertyController.updateProperty
);

// Propose modifications to an assigned property listing (Agents, Brokers, Admins)
router.post(
  '/:id/propose-edit',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  validateBody(proposePropertyEditSchema),
  PropertyController.proposeEdit
);

// Upload media for a property (Google Drive integration)
router.post(
  '/:id/media',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  upload.array('media', 15),
  PropertyController.uploadMedia
);

// High-privilege: Only brokers and admins can delete property listings
router.delete(
  '/:id',
  requireAuth,
  requireRole(['broker', 'admin']),
  PropertyController.deleteProperty
);

// Agent Assignment Confirmation Lifecycle routes
router.patch(
  '/:id/accept-assignment',
  requireAuth,
  requireRole(['agent', 'admin']),
  PropertyController.acceptAssignment
);

router.patch(
  '/:id/decline-assignment',
  requireAuth,
  requireRole(['agent', 'admin']),
  PropertyController.declineAssignment
);

router.patch(
  '/:id/reassign-agent',
  requireAuth,
  requireRole(['broker', 'admin']),
  PropertyController.reassignAgent
);

router.patch(
  '/:id/reserve',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  PropertyController.reserveProperty
);

router.post(
  '/:id/mark-sold',
  requireAuth,
  requireRole(['agent', 'broker', 'admin']),
  validateBody(markPropertySoldSchema),
  PropertyController.markPropertySold
);

export default router;

