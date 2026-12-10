import { z } from 'zod';

export const createBranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name must be at least 2 characters.').max(120),
  address: z.string().trim().min(5, 'Branch address must be at least 5 characters.').max(300),
  phone: z.string().trim().max(40).optional().default(''),
  email: z.union([z.string().trim().email('Enter a valid email address.'), z.literal('')]).optional().default(''),
  office_hours: z.string().trim().max(120).optional().default('Mon–Fri, 8:30 AM – 5:30 PM'),
  is_active: z.boolean().optional().default(true),
});

export const updateBranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name must be at least 2 characters.').max(120).optional(),
  address: z.string().trim().min(5, 'Branch address must be at least 5 characters.').max(300).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.union([z.string().trim().email('Enter a valid email address.'), z.literal('')]).optional(),
  office_hours: z.string().trim().max(120).optional(),
  is_active: z.boolean().optional(),
});

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
