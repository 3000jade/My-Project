import { z } from 'zod';

export const queryNotificationSchema = z.object({
  status: z.enum(['ALL', 'UNREAD', 'READ']).optional().default('ALL'),
  type: z.enum(['inquiry', 'verification', 'appointment', 'sale', 'property']).optional(),
  role: z.enum(['broker', 'agent', 'admin', 'client', 'sales_admin']).optional(),
  user_id: z.string().optional(),
  limit: z.coerce.number().int().positive().optional(),
});

export const updateNotificationReadSchema = z.object({
  is_read: z.boolean(),
});

export const createNotificationSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters.'),
  message: z.string().min(5, 'Message must be at least 5 characters.'),
  type: z.enum(['inquiry', 'verification', 'appointment', 'sale', 'property']).default('inquiry'),
  related_record: z.string().optional(),
  user_id: z.string().optional(),
  role: z.enum(['broker', 'agent', 'admin', 'client', 'sales_admin']).optional().default('broker'),
});

export const updateNotificationPreferencesSchema = z.object({
  emailEnabled: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format').optional(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format').optional(),
  timezone: z.string().min(1).max(64).optional(),
}).strict();

export type QueryNotificationInput = z.infer<typeof queryNotificationSchema>;
export type UpdateNotificationReadInput = z.infer<typeof updateNotificationReadSchema>;
export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type UpdateNotificationPreferencesInput = z.infer<typeof updateNotificationPreferencesSchema>;
