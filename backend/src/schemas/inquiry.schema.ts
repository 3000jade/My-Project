import { z } from 'zod';

const qualificationDetailsSchema = z
  .object({
    buyer_class: z.string().optional(),
    financing_mode: z.string().optional(),
    employment_status: z.string().optional(),
    income_bracket: z.string().optional(),
    purchase_timeline: z.string().optional(),
    pagibig_24_months: z.boolean().optional(),
    tenure_met: z.boolean().optional(),
    attendees_count: z.coerce.number().int().min(1).max(20).optional(),
  })
  .optional();

export const createInquirySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  propertyId: z.string().optional(),
  property_id: z.string().optional(),
  propertyTitle: z.string().optional(),
  property_title: z.string().optional(),
  propertyPrice: z.string().optional(),
  property_price: z.string().optional(),
  message: z.string().min(1, 'Message is required'),
  preferredDate: z.string().optional(),
  preferred_date: z.string().optional(),
  preferredReplyChannel: z.enum(['email', 'phone', 'whatsapp', 'chat']).optional(),
  source: z.string().optional(),
  type: z.enum(['general', 'tour', 'offer']).default('general'),
  clientId: z.string().optional(),
  client_id: z.string().optional(),
  agentId: z.string().optional(),
  agent_id: z.string().optional(),
  consentAccepted: z.boolean().optional(),
  qualification_details: qualificationDetailsSchema,
}).refine(
  (data) => data.source !== 'ai_chatbot' || data.consentAccepted === true,
  { message: 'Privacy consent is required for AI chatbot inquiry handoff.', path: ['consentAccepted'] }
);

export const requestAgentChatSchema = z.object({
  propertyId: z.string().min(1, 'propertyId is required'),
  propertyTitle: z.string().optional(),
  propertyPrice: z.string().optional(),
  agentId: z.string().optional(),
  returnTo: z.string().optional(),
  initialMessage: z.string().optional(),
  agentAvailable: z.boolean().optional(),
});

const inquiryInactiveOutcomeEnum = z.enum([
  'purchased',
  'not_interested',
  'unresponsive',
  'duplicate',
  'other',
  'resolved',
  'withdrawn',
  'closed',
  'no_longer_pursued',
  'converted_to_client',
]);

export const updateInquirySchema = z
  .object({
    status: z.enum(['new', 'assigned', 'contacted', 'scheduled', 'reserved', 'closed', 'reopened', 'resolved']).optional(),
    businessStatus: z.enum(['active', 'inactive']).optional(),
    operationalStatus: z.enum(['unassigned', 'awaiting_agent', 'awaiting_client', 'overdue', 'none']).optional(),
    closure_reason: inquiryInactiveOutcomeEnum.optional(),
    closureReason: inquiryInactiveOutcomeEnum.optional(),
    inactiveOutcome: z.string().optional(),
    inactiveReason: z.string().optional(),
    reactivationReason: z.string().optional(),
    agentId: z.string().optional(),
    agentName: z.string().optional(),
    client_name: z.string().optional(),
    client_email: z.string().optional(),
    client_phone: z.string().optional(),
    property_id: z.string().nullable().optional(),
    property_title: z.string().optional(),
    preferredDate: z.string().optional(),
    preferred_date: z.string().optional(),
    message: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'closed' && !data.closure_reason && !data.closureReason && !data.inactiveOutcome) {
        return false;
      }
      return true;
    },
    {
      message: 'closure_reason is mandatory when status is closed',
      path: ['closure_reason'],
    }
  );

export const changeBusinessStatusSchema = z.object({
  businessStatus: z.enum(['active', 'inactive']),
  outcome: inquiryInactiveOutcomeEnum.optional(),
  reason: z.string().min(1, 'Reason is required for status change'),
});

export const assignInquirySchema = z.object({
  agentId: z.string().min(1, 'Valid agent ID is required'),
  notes: z.string().optional(),
});

export const postInquiryMessageSchema = z.object({
  content: z.string().min(1, 'Message content cannot be empty').max(3000),
  requestId: z.string().optional(),
  attachments: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().optional(),
        size: z.string().optional(),
        type: z.string().optional(),
        mimeType: z.enum(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']).optional(),
        sizeBytes: z.number().max(10 * 1024 * 1024).optional(),
        url: z.string().nullable().optional(),
        title: z.string().optional(),
        price: z.string().optional(),
        location: z.string().optional(),
        image: z.string().optional(),
        propertyType: z.string().optional(),
        status: z.string().optional(),
        formId: z.string().optional(),
        formType: z.string().optional(),
        formTitle: z.string().optional(),
        formStatus: z.string().optional(),
        formData: z.record(z.string(), z.any()).optional(),
        invoiceNumber: z.string().optional(),
        amount: z.coerce.number().optional(),
        instructions: z.string().optional(),
        issuedAt: z.string().optional(),
        buyerName: z.string().optional(),
        propertyId: z.string().optional(),
        propertyTitle: z.string().optional(),
        propertyPrice: z.string().optional(),
        propertyLocation: z.string().optional(),
        propertyImage: z.string().optional(),
        paymentReferenceNo: z.string().optional(),
        proofOfPaymentUrl: z.string().optional(),
        proofOfPaymentName: z.string().optional(),
        uploadedAt: z.string().optional(),
        submittedAt: z.string().optional(),
        paymentStage: z.string().optional(),
        stageLabel: z.string().optional(),
        transactionId: z.string().optional(),
        receipts: z
          .array(
            z.object({
              url: z.string(),
              name: z.string().optional(),
              paymentReferenceNo: z.string().optional(),
              amount: z.coerce.number().optional(),
              submittedAt: z.string().optional(),
            })
          )
          .optional(),
        refundReason: z.string().optional(),
        refundAmount: z.coerce.number().optional(),
        payoutMethod: z.string().optional(),
        accountName: z.string().optional(),
        accountNumber: z.string().optional(),
        refundStatus: z.string().optional(),
        decisionNote: z.string().optional(),
        reviewNote: z.string().optional(),
        rejectedBy: z.string().optional(),
        rejectedAt: z.string().optional(),
      })
    )
    .optional(),
});

export const postInquiryNoteSchema = z.object({
  content: z.string().min(1, 'Note content cannot be empty').max(3000),
});

export const scheduleInquiryTourSchema = z.object({
  appointmentTime: z.string().min(1, 'Appointment time is required'),
  notes: z.string().optional(),
});

export const createFollowUpTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required'),
  notes: z.string().optional(),
  dueAt: z.string().min(1, 'Due date is required'),
  assignedTo: z.string().optional(),
});

export const updateFollowUpTaskSchema = z.object({
  status: z.enum(['pending', 'completed', 'cancelled', 'overdue']),
  notes: z.string().optional(),
});

export const queryInquirySchema = z.object({
  status: z.string().optional(),
  businessStatus: z.string().optional(),
  operationalStatus: z.string().optional(),
  agentId: z.string().optional(),
  type: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});

function isAtLeast18(dateStr: string): boolean {
  const dob = new Date(dateStr);
  if (Number.isNaN(dob.getTime())) return false;
  const today = new Date();
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const m = today.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age >= 18;
}

export const upsertReservationKycSchema = z
  .object({
    legalFirstName: z.string().trim().min(1, 'Legal first name is required'),
    legalMiddleName: z.string().trim().optional().default(''),
    legalLastName: z.string().trim().min(1, 'Legal last name is required'),
    suffix: z.string().trim().optional().default(''),
    dateOfBirth: z.string().trim().min(1, 'Date of birth is required'),
    placeOfBirth: z.string().trim().min(1, 'Place of birth is required'),
    nationality: z.string().trim().min(1, 'Nationality is required').default('Filipino'),
    civilStatus: z.enum(['Single', 'Married', 'Widowed', 'Separated']),
    spouseFullName: z.string().trim().optional().default(''),

    tin: z.string().trim().min(1, 'Tax Identification Number (TIN) is required'),
    govIdType1: z.string().trim().min(1, 'Government ID Type 1 is required'),
    govIdNumber1: z.string().trim().min(1, 'Government ID Number 1 is required'),
    govIdType2: z.string().trim().optional().default(''),
    govIdNumber2: z.string().trim().optional().default(''),

    permanentAddress: z.string().trim().min(1, 'Permanent residential address is required'),
    presentAddress: z.string().trim().optional().default(''),
    occupation: z.string().trim().min(1, 'Occupation or job title is required'),
    employerName: z.string().trim().optional().default(''),
    employerAddress: z.string().trim().optional().default(''),
    grossMonthlyIncome: z.coerce.number().min(0, 'Gross monthly income must be 0 or greater'),
    sourceOfFunds: z.enum(['Salary', 'Business Income', 'Remittance', 'Savings', 'Investments']),

    representativeName: z.string().trim().optional().default(''),
    representativeContact: z.string().trim().optional().default(''),
    representativeEmail: z.string().trim().optional().default(''),
    verifiedIdFileName: z.string().trim().optional().default(''),
    verifiedIdMimeType: z.string().trim().optional().default(''),
    verifiedIdDataUrl: z.string().optional().default(''),
    paymentReferenceNo: z.string().trim().optional().default(''),
    reservationFeeAmount: z.coerce.number().min(0).optional().default(0),
    proofOfPaymentUrl: z.string().optional().default(''),
    proofOfPaymentName: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (!isAtLeast18(data.dateOfBirth)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateOfBirth'],
        message: 'Buyer must be at least 18 years old.',
      });
    }

    if (data.civilStatus === 'Married' && !data.spouseFullName.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['spouseFullName'],
        message: "Spouse's full legal name is required when civil status is Married.",
      });
    }

    const tinDigits = data.tin.replace(/[\s-]/g, '');
    if (!/^\d{9,12}$/.test(tinDigits)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tin'],
        message: 'TIN must contain 9 to 12 digits.',
      });
    }

    const hasType2 = Boolean(data.govIdType2.trim());
    const hasNum2 = Boolean(data.govIdNumber2.trim());
    if (hasType2 !== hasNum2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasType2 ? 'govIdNumber2' : 'govIdType2'],
        message: 'Both Government ID Type 2 and Number 2 are required when adding a second ID.',
      });
    }
    if (
      hasType2 &&
      hasNum2 &&
      data.govIdType1.trim().toLowerCase() === data.govIdType2.trim().toLowerCase() &&
      data.govIdNumber1.trim().toLowerCase() === data.govIdNumber2.trim().toLowerCase()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['govIdNumber2'],
        message: 'Second government ID must differ from the first government ID.',
      });
    }

    if (data.representativeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.representativeEmail)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['representativeEmail'],
        message: 'Representative email address is invalid.',
      });
    }

    if (
      data.representativeName.trim() &&
      !data.representativeContact.trim() &&
      !data.representativeEmail.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['representativeContact'],
        message: 'Provide at least a contact number or email for the authorized representative.',
      });
    }
  });

export const reviewReservationKycSchema = z
  .object({
    status: z.enum(['approved', 'needs_revision']),
    brokerNote: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'needs_revision' && !data.brokerNote.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['brokerNote'],
        message: 'A broker note is required when requesting revisions.',
      });
    }
  });

export type CreateInquiryInput = z.infer<typeof createInquirySchema>;
export type UpdateInquiryInput = z.infer<typeof updateInquirySchema>;
export type AssignInquiryInput = z.infer<typeof assignInquirySchema>;
export type PostInquiryMessageInput = z.infer<typeof postInquiryMessageSchema>;
export type PostInquiryNoteInput = z.infer<typeof postInquiryNoteSchema>;
export type ScheduleInquiryTourInput = z.infer<typeof scheduleInquiryTourSchema>;
export type QueryInquiryInput = z.infer<typeof queryInquirySchema>;
export type UpsertReservationKycInput = z.infer<typeof upsertReservationKycSchema>;
export type ReviewReservationKycInput = z.infer<typeof reviewReservationKycSchema>;
