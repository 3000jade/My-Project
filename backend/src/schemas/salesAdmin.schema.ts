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
    note: z.string().trim().max(1500).nullish().transform((v) => v ?? ''),
    paymentReferenceNo: z.string().trim().max(200).nullish().transform((v) => v ?? undefined),
    reservationFeeAmount: z.coerce.number().min(0).optional(),
    proofOfPaymentUrl: z.string().nullish().transform((v) => v ?? undefined),
    proofOfPaymentName: z.string().trim().max(255).nullish().transform((v) => v ?? undefined),
    receipts: z
      .array(
        z.object({
          url: z.string(),
          name: z.string().nullish().transform((v) => v ?? undefined),
          paymentReferenceNo: z.string().nullish().transform((v) => v ?? undefined),
          amount: z.coerce.number().nullish().transform((v) => (v == null ? undefined : v)),
          submittedAt: z.string().nullish().transform((v) => v ?? undefined),
        })
      )
      .optional(),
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

export const reviewRefundSchema = z
  .object({
    decision: z.enum(['approved', 'declined']),
    note: z.string().trim().max(1500).optional().default(''),
  })
  .refine(
    (data) => data.decision === 'approved' || data.note.trim().length >= 5,
    {
      message: 'Please provide a clear reason (at least 5 characters) when declining a refund request.',
      path: ['note'],
    }
  );

export const createStageTransactionSchema = z.object({
  inquiryId: z.string().trim().min(1, 'Inquiry ID is required'),
  paymentStage: z.enum(['reservation_fee', 'downpayment', 'balance', 'installment']),
  stageLabel: z.string().trim().min(2).max(100).optional(),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  instructions: z.string().trim().max(1500).optional().default(''),
});

export type ReviewReservationInput = z.infer<typeof reviewReservationSchema>;
export type ReviewRefundInput = z.infer<typeof reviewRefundSchema>;
export type CreateStageTransactionInput = z.infer<typeof createStageTransactionSchema>;
export type SalesAdminTransactionsQuery = z.infer<typeof salesAdminTransactionsQuerySchema>;
export type SalesAdminAnalyticsQuery = z.infer<typeof salesAdminAnalyticsQuerySchema>;
export type SalesAdminReportQuery = z.infer<typeof salesAdminReportQuerySchema>;
