import { Router } from 'express';
import healthRoutes from './health.routes';
import authRoutes from './auth.routes';
import adminRoutes from './admin.routes';
import propertyRoutes from './property.routes';
import valuationRoutes from './valuation.routes';
import inquiryRoutes from './inquiry.routes';
import agentRoutes from './agent.routes';
import clientRoutes from './client.routes';
import invitationRoutes from './invitation.routes';
import appointmentRoutes from './appointment.routes';
import chatRoutes from './chat.routes';
import profileRoutes from './profile.routes';
import notificationRoutes from './notification.routes';
import saleRoutes from './sale.routes';
import salesAdminRoutes from './salesAdmin.routes';
import dashboardRoutes from './dashboard.routes';
import driveRoutes from './drive.routes';
import mailRoutes from './mail.routes';
import whatsappRoutes from './whatsapp.routes';
import mapsRoutes from './maps.routes';
import agentCredentialsRoutes from './agentCredentials.routes';
import auditRoutes from './audit.routes';
import cmsRoutes from './cms.routes';
import branchRoutes from './branch.routes';
import dataManagementRoutes from './dataManagement.routes';
import { auditLoggerMiddleware } from '../middleware/auditLogger.middleware';

const router = Router();

// Automatically record mutating API actions across all modules when a route doesn't emit its own detailed audit event
router.use(auditLoggerMiddleware);

// Master API Routes Table
router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/properties', propertyRoutes);
router.use('/cms', cmsRoutes);
router.use('/branches', branchRoutes);
router.use('/data-management', dataManagementRoutes);
router.use('/valuations', valuationRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/audit-events', auditRoutes);
router.use('/agents', agentRoutes);
router.use('/clients', clientRoutes);
router.use('/invitations', invitationRoutes);
router.use('/agent-credentials', agentCredentialsRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/chat', chatRoutes);
router.use('/profile', profileRoutes);
router.use('/notifications', notificationRoutes);
router.use('/sales', saleRoutes);
router.use('/sales-admin', salesAdminRoutes);
router.use('/dashboard', dashboardRoutes);
// External Services Integrations
router.use('/drive', driveRoutes);
router.use('/mail', mailRoutes);
router.use('/whatsapp', whatsappRoutes);
router.use('/maps', mapsRoutes);

export default router;
