import { z } from 'zod';

export const createAdminUserSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters.').max(120).trim(),
    email: z.string().email('Please enter a valid email address.').trim().toLowerCase(),
    phone: z.string().min(7, 'Please enter a valid phone number.').max(30).trim(),
    role: z.enum(['broker', 'agent'], {
      message: 'Role must be broker or agent.',
    }),
    supervising_broker_id: z.string().trim().optional(),
    prc_license_no: z.string().max(60).trim().optional(),
    can_create_listings: z.boolean().optional().default(false),
    permission_grants: z
      .object({
        create_listings: z.boolean().optional(),
        edit_listings: z.boolean().optional(),
      })
      .optional(),
  })
  .refine(
    (data) => data.role !== 'agent' || Boolean(data.supervising_broker_id && data.supervising_broker_id.trim().length > 0),
    {
      message: 'Please assign a supervising broker for this agent.',
      path: ['supervising_broker_id'],
    }
  );

export type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>;
