import { z } from 'zod';

export const createAdminUserSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters.').max(120).trim(),
    email: z.string().email('Please enter a valid email address.').trim().toLowerCase(),
    phone: z.string().min(7, 'Please enter a valid phone number.').max(30).trim(),
    role: z.enum(['broker', 'agent', 'client', 'sales_admin'], {
      message: 'Role must be broker, agent, client, or sales_admin.',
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

export const deleteAdminUserSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a brief reason (at least 5 characters) for deleting this account.')
    .max(500, 'Reason cannot exceed 500 characters.'),
});

export type DeleteAdminUserInput = z.infer<typeof deleteAdminUserSchema>;

export const updateSalesAdminCredentialsSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters.').max(120).trim(),
  email: z.string().email('Please enter a valid email address.').trim().toLowerCase(),
  phone: z.string().max(30).trim().optional().default(''),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72)
    .regex(/[A-Z]/, 'Password needs an uppercase letter.')
    .regex(/[a-z]/, 'Password needs a lowercase letter.')
    .regex(/[0-9]/, 'Password needs a number.')
    .regex(/[^A-Za-z0-9]/, 'Password needs a symbol.')
    .optional()
    .or(z.literal('')),
});

export type UpdateSalesAdminCredentialsInput = z.infer<typeof updateSalesAdminCredentialsSchema>;
