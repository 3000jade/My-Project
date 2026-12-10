import { z } from 'zod';

export const createAdminUserSchema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters.').max(120).trim().optional(),
    firstName: z.string().min(1, 'First name is required.').max(60).trim().optional(),
    secondName: z.string().max(60).trim().optional().default(''),
    middleName: z.string().max(60).trim().optional().default(''),
    lastName: z.string().min(1, 'Last name is required.').max(60).trim().optional(),
    email: z.string().email('Please enter a valid email address.').trim().toLowerCase(),
    phone: z.string().min(7, 'Please enter a valid phone number.').max(30).trim(),
    role: z.enum(['broker', 'agent', 'client', 'sales_admin', 'admin'], {
      message: 'Role must be broker, agent, client, sales_admin, or admin.',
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
    branch_name: z.string().max(120).trim().optional(),
    verification_status: z.enum(['VERIFIED', 'PENDING']).optional(),
    can_create_listings: z.boolean().optional().default(false),
    permission_grants: z
      .object({
        create_listings: z.boolean().optional(),
        edit_listings: z.boolean().optional(),
      })
      .optional(),
  })
  .refine(
    (data) => {
      const hasSplitName = Boolean(data.firstName?.trim() && data.lastName?.trim());
      const hasFullName = Boolean(data.fullName && data.fullName.trim().length >= 2);
      return hasSplitName || hasFullName;
    },
    {
      message: 'Please provide first and last name (or full name).',
      path: ['firstName'],
    }
  )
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

export const updateInactiveUserEmailSchema = z.object({
  email: z.string().email('Please enter a valid email address.').trim().toLowerCase(),
  resendWelcomeEmail: z.boolean().optional().default(true),
});

export type UpdateInactiveUserEmailInput = z.infer<typeof updateInactiveUserEmailSchema>;

export const updateAdminUserRoleSchema = z.object({
  role: z.enum(['client', 'agent', 'broker', 'sales_admin', 'admin'], {
    message: 'Role must be client, agent, broker, sales_admin, or admin.',
  }),
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a brief reason (at least 5 characters) for changing this role.')
    .max(500, 'Reason cannot exceed 500 characters.'),
  transferTargetUserId: z.string().trim().optional().or(z.literal('')),
  supervisingBrokerId: z.string().trim().optional().or(z.literal('')),
});

export type UpdateAdminUserRoleInput = z.infer<typeof updateAdminUserRoleSchema>;

export const transferAdminUserWorkSchema = z
  .object({
    transferTargetUserId: z.string().trim().optional().or(z.literal('')),
    supervisingBrokerId: z.string().trim().optional().or(z.literal('')),
    reason: z
      .string()
      .trim()
      .min(5, 'Please provide a brief reason (at least 5 characters) for this transfer.')
      .max(500, 'Reason cannot exceed 500 characters.'),
  })
  .refine(
    (data) => Boolean(data.transferTargetUserId?.trim() || data.supervisingBrokerId?.trim()),
    {
      message: 'Please select a replacement recipient or a supervising broker.',
      path: ['transferTargetUserId'],
    }
  );

export type TransferAdminUserWorkInput = z.infer<typeof transferAdminUserWorkSchema>;

export const updateUserBranchSchema = z.object({
  branchId: z.string().trim().min(1, 'Please select a target office branch.'),
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a brief reason (at least 5 characters) for moving this branch.')
    .max(500, 'Reason cannot exceed 500 characters.'),
  moveSupervisedAgents: z.boolean().optional().default(false),
});

export type UpdateUserBranchInput = z.infer<typeof updateUserBranchSchema>;
