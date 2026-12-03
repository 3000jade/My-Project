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
    temporaryPassword: z
      .string()
      .min(8, 'Temporary password must be at least 8 characters.')
      .max(72)
      .regex(/[A-Z]/, 'Temporary password needs an uppercase letter.')
      .regex(/[a-z]/, 'Temporary password needs a lowercase letter.')
      .regex(/[0-9]/, 'Temporary password needs a number.')
      .regex(/[^A-Za-z0-9]/, 'Temporary password needs a symbol.')
      .optional()
      .or(z.literal('')),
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
