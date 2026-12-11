import { Request, Response } from 'express';
import { AppointmentService } from '../services/appointment.service';
import { GmailService } from '../services/gmail.service';
import { NotificationService } from '../services/notification.service';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import logger from '../utils/logger';
import type { ApiResponse } from '../types/api';

export class AppointmentController {
  /**
   * GET /api/appointments
   */
  public static async list(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const status = req.query.status as string | undefined;
      const search = req.query.search as string | undefined;
      const propertyId = req.query.propertyId as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      let agentId = req.query.agentId as string | undefined;
      let clientId = req.query.clientId as string | undefined;
      let clientEmail: string | undefined;
      let brokerId: string | undefined;

      const scope = resolveWorkspaceScope((req as any).user);
      const user = (req as any).user;
      if (user) {
        if (scope.isAgent) {
          agentId = scope.userId || agentId;
          if (scope.brokerId) brokerId = scope.brokerId;
        } else if (scope.isBroker) {
          brokerId = scope.brokerId || undefined;
        } else if (scope.isClient) {
          clientId = scope.userId;
          clientEmail = user.email;
        }
      }

      const appointments = await AppointmentService.listAppointments({
        status,
        agentId,
        clientId,
        clientEmail,
        brokerId,
        propertyId,
        startDate,
        endDate,
        search,
      });

      const data =
        user && user.role === 'client'
          ? appointments.map((a) => AppointmentService.sanitizeForClient(a))
          : appointments;

      res.status(200).json({
        success: true,
        data,
        message: 'Appointments retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving appointments.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/appointments/:id
   */
  public static async getById(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const appointment = await AppointmentService.getAppointmentById(id);

      if (!appointment) {
        res.status(404).json({
          success: false,
          error: `Appointment with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const user = (req as any).user;
      if (user) {
        if (user.role === 'client' && appointment.client_id !== user.id && appointment.client_email !== user.email) {
          res.status(403).json({
            success: false,
            error: 'Clients may only view their own appointments.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (user.role === 'agent' && appointment.agent_id !== user.id) {
          res.status(403).json({
            success: false,
            error: 'Agents may only view appointments assigned to them.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (
          (user.role === 'broker' || user.role === 'admin') &&
          user.brokerage_id &&
          appointment.brokerage_id &&
          appointment.brokerage_id !== user.brokerage_id
        ) {
          res.status(403).json({
            success: false,
            error: 'Cross-brokerage appointment access is forbidden.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const data =
        user && user.role === 'client'
          ? AppointmentService.sanitizeForClient(appointment)
          : appointment;

      res.status(200).json({
        success: true,
        data,
        message: 'Appointment retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving appointment.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/appointments
   */
  public static async create(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { client_name, client_phone, property_id, appointment_date, appointment_time } = req.body;

      if (!client_name || !client_phone || !property_id || !appointment_date || !appointment_time) {
        res.status(400).json({
          success: false,
          error: 'client_name, client_phone, property_id, appointment_date, and appointment_time are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const user = (req as any).user;
      const payload = { ...req.body };
      if (user && user.role === 'client') {
        if (!payload.client_id) payload.client_id = user.id;
        if (!payload.client_email && user.email) payload.client_email = user.email;
      }

      const appointment = await AppointmentService.createAppointment(payload, { actor: user });

      // Notify supervising broker when an agent schedules a new appointment (no broker approval required)
      if (user && user.role === 'agent') {
        const scope = resolveWorkspaceScope(user);
        const brokerId = appointment.brokerage_id || scope.brokerId;
        if (brokerId) {
          void NotificationService.createNotification({
            title: 'New Agent Appointment Scheduled',
            message: `${appointment.agent_name || user.full_name || 'An agent'} scheduled a ${appointment.appointment_type || 'viewing'} for ${appointment.client_name} at ${appointment.property_title} on ${appointment.appointment_date} (${appointment.appointment_time}).`,
            type: 'appointment',
            related_record: appointment.id,
            user_id: brokerId,
            role: 'broker',
          }).catch((err: any) =>
            logger.warn('[AppointmentController] Broker notification warning:', err?.message)
          );
        }
      }

      // Asynchronous notification dispatch via Gmail API
      const frontendBaseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
      void GmailService.sendTourConfirmation({
        clientName: appointment.client_name,
        clientEmail: req.body.client_email || 'client@luxuryrealty.test',
        propertyTitle: appointment.property_title || 'Exclusive Residence',
        address: appointment.property_address || 'Metropolitan Luxury Cadastre',
        appointmentTime: `${appointment_date}T${appointment_time}`,
        agentName: appointment.agent_name || 'Estate Concierge',
        approvalUrl: appointment.approval_token
          ? `${frontendBaseUrl}/appointments/approve/${appointment.approval_token}`
          : undefined,
      }).catch((err) => logger.warn('[AppointmentController] Gmail tour confirmation warning:', err.message));

      res.status(201).json({
        success: true,
        data:
          user && user.role === 'client'
            ? AppointmentService.sanitizeForClient(appointment)
            : appointment,
        message: 'Appointment booked successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isConflict = /conflict|overlap|buffer|working hours|blocked|blackout|unavailable/i.test(
        err.message || ''
      );
      res.status(isConflict ? 409 : 500).json({
        success: false,
        error: err.message || 'Error booking appointment.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/appointments/:id
   */
  public static async update(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const existing = await AppointmentService.getAppointmentById(id);

      if (!existing) {
        res.status(404).json({
          success: false,
          error: `Appointment with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const user = (req as any).user;
      if (user) {
        if (user.role === 'agent' && existing.agent_id !== user.id) {
          res.status(403).json({
            success: false,
            error: 'Agents can only modify appointments assigned to them.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (
          user.role === 'client' &&
          existing.client_id !== user.id &&
          (!user.email || existing.client_email.toLowerCase() !== user.email.toLowerCase())
        ) {
          res.status(403).json({
            success: false,
            error: 'Clients can only modify their own appointments.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (
          (user.role === 'broker' || user.role === 'admin') &&
          user.brokerage_id &&
          existing.brokerage_id &&
          existing.brokerage_id !== user.brokerage_id
        ) {
          res.status(403).json({
            success: false,
            error: 'Cross-brokerage appointment modification is forbidden.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const updated = await AppointmentService.updateAppointment(id, req.body, user);

      // Fire non-blocking in-app notifications for cancellations, reschedule requests, and approvals
      if (updated) {
        const hadPendingReschedule = Boolean(existing.pending_reschedule);
        const hasPendingReschedule = Boolean(updated.pending_reschedule);
        const wasRescheduleRequested =
          !hadPendingReschedule && hasPendingReschedule;
        const wasRescheduleUpdated =
          hadPendingReschedule &&
          hasPendingReschedule &&
          (updated.pending_reschedule?.requested_date !== existing.pending_reschedule?.requested_date ||
            updated.pending_reschedule?.requested_time !== existing.pending_reschedule?.requested_time);
        const wasRescheduleApproved =
          hadPendingReschedule &&
          !hasPendingReschedule &&
          updated.status === 'CONFIRMED' &&
          (updated.appointment_date !== existing.appointment_date ||
            updated.appointment_time !== existing.appointment_time ||
            updated.duration_minutes !== existing.duration_minutes);
        const wasRescheduleDeclined =
          hadPendingReschedule &&
          !hasPendingReschedule &&
          !wasRescheduleApproved &&
          updated.status !== 'CANCELLED';
        const wasRescheduled =
          !hasPendingReschedule &&
          !wasRescheduleApproved &&
          (updated.appointment_date !== existing.appointment_date ||
            updated.appointment_time !== existing.appointment_time ||
            updated.duration_minutes !== existing.duration_minutes);
        const wasCancelled =
          existing.status !== 'CANCELLED' && updated.status === 'CANCELLED';
        const actorRole = user?.role || 'agent';
        const brokerId = updated.brokerage_id || existing.brokerage_id || null;

        if (wasCancelled) {
          const reasonSuffix = updated.cancellation_reason
            ? ` Reason: ${updated.cancellation_reason}`
            : '';
          const cancelMsg = `Appointment for ${updated.property_title} (${updated.appointment_date} at ${updated.appointment_time}) was cancelled.${reasonSuffix}`;
          if (actorRole !== 'client' && updated.client_id) {
            void NotificationService.createNotification({
              title: 'Appointment Cancelled',
              message: cancelMsg,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.client_id,
              role: 'client',
            }).catch(() => {});
          }
          if (actorRole !== 'agent' && updated.agent_id) {
            void NotificationService.createNotification({
              title: 'Appointment Cancelled',
              message: `${updated.client_name}'s viewing for ${updated.property_title} (${updated.appointment_date} at ${updated.appointment_time}) was cancelled.${reasonSuffix}`,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.agent_id,
              role: 'agent',
            }).catch(() => {});
          }
          if (actorRole !== 'broker' && brokerId) {
            void NotificationService.createNotification({
              title: 'Appointment Cancelled',
              message: `${updated.client_name}'s viewing for ${updated.property_title} (${updated.appointment_date} at ${updated.appointment_time}) was cancelled.${reasonSuffix}`,
              type: 'appointment',
              related_record: updated.id,
              user_id: brokerId,
              role: 'broker',
            }).catch(() => {});
          }
        } else if ((wasRescheduleRequested || wasRescheduleUpdated) && updated.pending_reschedule) {
          const reqSlot = updated.pending_reschedule;
          const reasonSuffix = reqSlot.reason ? ` Note: ${reqSlot.reason}` : '';
          const reqMsg = `${updated.client_name} requested to reschedule ${updated.property_title} to ${reqSlot.requested_date} at ${reqSlot.requested_time}. Approval required.${reasonSuffix}`;
          if (updated.agent_id) {
            void NotificationService.createNotification({
              title: 'Reschedule Request Pending Approval',
              message: reqMsg,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.agent_id,
              role: 'agent',
            }).catch(() => {});
          }
          if (brokerId) {
            void NotificationService.createNotification({
              title: 'Reschedule Request Pending Approval',
              message: reqMsg,
              type: 'appointment',
              related_record: updated.id,
              user_id: brokerId,
              role: 'broker',
            }).catch(() => {});
          }
        } else if (wasRescheduleApproved) {
          if (updated.client_id) {
            void NotificationService.createNotification({
              title: 'Reschedule Approved',
              message: `Your viewing for ${updated.property_title} is confirmed for ${updated.appointment_date} at ${updated.appointment_time}.`,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.client_id,
              role: 'client',
            }).catch(() => {});
          }
        } else if (wasRescheduleDeclined) {
          const reasonSuffix = updated.rejection_reason
            ? ` Reason: ${updated.rejection_reason}`
            : '';
          if (updated.client_id) {
            void NotificationService.createNotification({
              title: 'Reschedule Request Declined',
              message: `Your reschedule request for ${updated.property_title} was declined. Your original slot (${updated.appointment_date} at ${updated.appointment_time}) remains active.${reasonSuffix}`,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.client_id,
              role: 'client',
            }).catch(() => {});
          }
        } else if (wasRescheduled) {
          const reasonSuffix = updated.reschedule_reason
            ? ` Note: ${updated.reschedule_reason}`
            : '';
          const reschedMsg = `Appointment for ${updated.property_title} moved to ${updated.appointment_date} at ${updated.appointment_time}.${reasonSuffix}`;
          if (actorRole !== 'client' && updated.client_id) {
            void NotificationService.createNotification({
              title: 'Appointment Rescheduled',
              message: reschedMsg,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.client_id,
              role: 'client',
            }).catch(() => {});
          }
          if (actorRole !== 'agent' && updated.agent_id) {
            void NotificationService.createNotification({
              title: 'Appointment Rescheduled',
              message: `${updated.client_name}'s viewing for ${updated.property_title} moved to ${updated.appointment_date} at ${updated.appointment_time}.${reasonSuffix}`,
              type: 'appointment',
              related_record: updated.id,
              user_id: updated.agent_id,
              role: 'agent',
            }).catch(() => {});
          }
          if (actorRole !== 'broker' && brokerId) {
            void NotificationService.createNotification({
              title: 'Appointment Rescheduled',
              message: `${updated.client_name}'s viewing for ${updated.property_title} moved to ${updated.appointment_date} at ${updated.appointment_time}.${reasonSuffix}`,
              type: 'appointment',
              related_record: updated.id,
              user_id: brokerId,
              role: 'broker',
            }).catch(() => {});
          }
        }
      }

      res.status(200).json({
        success: true,
        data:
          user && user.role === 'client' && updated
            ? AppointmentService.sanitizeForClient(updated)
            : updated,
        message: 'Appointment updated successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isConflictOrCutoff = /conflict|overlap|buffer|working hours|blocked|blackout|2 hours|cutoff/i.test(
        err.message || ''
      );
      res.status(isConflictOrCutoff ? 400 : 500).json({
        success: false,
        error: err.message || 'Error updating appointment.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/appointments/:id/reassign
   */
  public static async reassign(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const user = (req as any).user;

      if (user && user.role !== 'broker' && user.role !== 'admin') {
        res.status(403).json({
          success: false,
          error: 'Only Brokers or Admins can reassign appointments.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const existing = await AppointmentService.getAppointmentById(id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: `Appointment with ID "${id}" was not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (
        user?.brokerage_id &&
        existing.brokerage_id &&
        existing.brokerage_id !== user.brokerage_id
      ) {
        res.status(403).json({
          success: false,
          error: 'Cross-brokerage appointment reassignment is forbidden.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await AppointmentService.reassignAppointment(
        id,
        {
          target_agent_id: req.body.target_agent_id ?? null,
          reason: req.body.reason || 'Broker reassignment',
        },
        user
      );

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Appointment reassigned successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Error reassigning appointment.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/appointments/approve/:token
   */
  public static async getByApprovalToken(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const token = String(req.params.token || '');
      const record = await AppointmentService.getAppointmentByApprovalToken(token);
      if (!record) {
        res.status(404).json({
          success: false,
          error: 'Approval link not found or expired.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: record,
        message: 'Appointment approval record retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving approval record.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/appointments/approve
   */
  public static async approve(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const updated = await AppointmentService.approveAppointment(req.body);
      res.status(200).json({
        success: true,
        data: {
          token: updated.approval_token || req.body.token || null,
          approved: true,
          appointment: AppointmentService.sanitizeForClient(updated),
        },
        message: 'Appointment approved and confirmed.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const msg = err.message || 'Unable to approve appointment.';
      const statusCode = msg.includes('not found') ? 404 : 400;
      res.status(statusCode).json({
        success: false,
        error: msg,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/appointments/agent-schedule/:agentId
   * Privacy-safe availability + booked time slots for client date pickers.
   */
  public static async getAgentSchedule(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const agentId = String(req.params.agentId || '').trim();
      if (!agentId) {
        res.status(400).json({
          success: false,
          error: 'Agent ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const from = typeof req.query.from === 'string' ? req.query.from.slice(0, 10) : undefined;
      const to = typeof req.query.to === 'string' ? req.query.to.slice(0, 10) : undefined;
      const schedule = await AppointmentService.getAgentPublicSchedule(agentId, from, to);

      res.status(200).json({
        success: true,
        data: schedule,
        message: 'Agent schedule retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error retrieving agent schedule.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/appointments/:id
   */
  public static async delete(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id);
      const user = (req as any).user;
      const existing = await AppointmentService.getAppointmentById(id);
      if (existing && user?.brokerage_id && existing.brokerage_id && existing.brokerage_id !== user.brokerage_id) {
        res.status(403).json({
          success: false,
          error: 'Cross-brokerage appointment deletion is forbidden.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const success = await AppointmentService.deleteAppointment(id);

      res.status(200).json({
        success,
        message: 'Appointment deleted successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error deleting appointment.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default AppointmentController;
