import { z } from 'zod';

export const ReservationReviewStatusEnum = z.enum([
  'ALL',
  'pending_review',
  'needs_revision',
  'approved',
  'rejected',
  'draft',
]);

export const salesAdminTransactionsQuerySchema = z.object({
  status: ReservationReviewStatusEnum.optional().default('ALL'),
  search: z.string().trim().optional(),
  agentId: z.string().trim().optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});

export const reviewReservationSchema = z
  .object({
    decision: z.enum(['approved', 'needs_revision', 'rejected']),
    note: z.string().trim().max(1500).optional().default(''),
    paymentReferenceNo: z.string().trim().max(200).optional(),
    reservationFeeAmount: z.coerce.number().min(0).optional(),
    proofOfPaymentUrl: z.string().optional(),
    proofOfPaymentName: z.string().trim().max(255).optional(),
  })
  .refine(
    (data) => data.decision === 'approved' || data.note.trim().length >= 5,
    {
      message: 'Please provide a clear reason (at least 5 characters) when requesting a revision or rejecting.',
      path: ['note'],
    }
  );

export const salesAdminAnalyticsQuerySchema = z.object({
  period: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']).optional().default('monthly'),
});

export const salesAdminReportQuerySchema = z.object({
  reportType: z
    .enum(['approval_log', 'monthly_summary', 'agent_performance', 'pending_compliance'])
    .optional()
    .default('approval_log'),
  status: ReservationReviewStatusEnum.optional().default('ALL'),
  agentId: z.string().trim().optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});

export type ReviewReservationInput = z.infer<typeof reviewReservationSchema>;
export type SalesAdminTransactionsQuery = z.infer<typeof salesAdminTransactionsQuerySchema>;
export type SalesAdminAnalyticsQuery = z.infer<typeof salesAdminAnalyticsQuerySchema>;
export type SalesAdminReportQuery = z.infer<typeof salesAdminReportQuerySchema>;
