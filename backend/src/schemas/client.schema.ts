import { z } from 'zod';

export const LEAD_STATUSES = ['NEW', 'ACTIVE', 'VIEWING', 'CLOSED', 'INACTIVE'] as const;
export type ClientLeadStatus = (typeof LEAD_STATUSES)[number];

export const createClientSchema = z.object({
  full_name: z.string().trim().min(1, 'Full name is required.').max(160),
  email: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')).nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  preferred_location: z.string().trim().max(160).optional().nullable(),
  budget: z.string().trim().max(80).optional().nullable(),
  property_id: z.string().trim().max(120).optional().nullable(),
  property_title: z.string().trim().max(240).optional().nullable(),
  lead_status: z.enum(LEAD_STATUSES).optional().default('NEW'),
  assigned_agent_id: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const updateClientSchema = createClientSchema.partial();

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
