import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import logger from '../utils/logger';
import { AuditService } from './audit.service';
import { NotificationService } from './notification.service';
import type {
  CreateStageTransactionInput,
  ReviewRefundInput,
  ReviewReservationInput,
  SalesAdminAnalyticsQuery,
  SalesAdminReportQuery,
  SalesAdminTransactionsQuery,
} from '../schemas/salesAdmin.schema';

export type ReviewStatus = 'draft' | 'pending_review' | 'approved' | 'needs_revision' | 'rejected';

export interface ReceiptAttachmentItem {
  url: string;
  name: string;
  paymentReferenceNo?: string;
  amount?: number;
  submittedAt?: string;
}

export interface RefundRequestRecord {
  status: 'pending' | 'approved' | 'declined';
  reason: string;
  amount: number;
  payoutMethod: string;
  accountName: string;
  accountNumber: string;
  requestedAt: string;
  decidedAt?: string | null;
  decidedByName?: string | null;
  decisionNote?: string | null;
}

export interface ReservationTransactionRecord {
  id: string;
  inquiry_id: string;
  sale_id: string | null;
  invoice_number?: string;
  payment_stage?: string;
  stage_label?: string;
  property_id: string;
  property_title: string;
  property_location: string;
  property_type: string;
  property_value: number;
  reservation_fee_amount: number;
  payment_reference_no: string;
  proof_of_payment_url: string | null;
  proof_of_payment_name: string | null;
  receipts?: ReceiptAttachmentItem[];
  refund_request?: RefundRequestRecord | null;
  client_id: string | null;
  client_name: string;
  client_email: string;
  client_phone: string;
  agent_id: string | null;
  agent_name: string;
  broker_name: string;
  review_status: ReviewStatus;
  broker_note: string;
  review_decision_reason: string;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  reviewed_by_name?: string | null;
  // KYC Fields
  legal_first_name: string;
  legal_middle_name: string;
  legal_last_name: string;
  suffix: string;
  date_of_birth: string;
  place_of_birth: string;
  nationality: string;
  civil_status: string;
  spouse_full_name: string;
  tin: string;
  gov_id_type_1: string;
  gov_id_number_1: string;
  gov_id_type_2: string;
  gov_id_number_2: string;
  permanent_address: string;
  present_address: string;
  occupation: string;
  employer_name: string;
  employer_address: string;
  gross_monthly_income: number;
  source_of_funds: string;
  representative_name: string;
  representative_contact: string;
  representative_email: string;
}

const hoursAgoIso = (hours: number) => new Date(Date.now() - hours * 3600 * 1000).toISOString();
const daysAgoIso = (days: number) => new Date(Date.now() - days * 86400 * 1000).toISOString();

const fallbackTransactions: ReservationTransactionRecord[] = [
  {
    id: 'kyc-101',
    inquiry_id: 'inq-101',
    sale_id: 'sale-301',
    property_id: 'prop-1',
    property_title: 'The Proscenium Penthouse Suite',
    property_location: 'Rockwell Center, Makati City',
    property_type: 'Condominium',
    property_value: 85500000,
    reservation_fee_amount: 500000,
    payment_reference_no: 'BPI-20261205-88412',
    proof_of_payment_url: 'https://placehold.co/800x500/png?text=BPI+Reservation+Receipt+88412',
    proof_of_payment_name: 'BPI_Reservation_Receipt_88412.png',
    client_id: 'client-101',
    client_name: 'Beatrice Ramos-Tan',
    client_email: 'beatrice.ramostan@example.com',
    client_phone: '+63 917 555 0142',
    agent_id: 'agent-1',
    agent_name: 'Elena Rossi',
    broker_name: 'Marco Villanueva',
    review_status: 'pending_review',
    broker_note: '',
    review_decision_reason: '',
    submitted_at: hoursAgoIso(52),
    reviewed_at: null,
    reviewed_by: null,
    legal_first_name: 'Beatrice',
    legal_middle_name: 'Mendoza',
    legal_last_name: 'Ramos-Tan',
    suffix: '',
    date_of_birth: '1984-06-14',
    place_of_birth: 'Makati City',
    nationality: 'Filipino',
    civil_status: 'Married',
    spouse_full_name: 'Arthur Tan',
    tin: '234-891-002-000',
    gov_id_type_1: 'Philippine Passport',
    gov_id_number_1: 'P8923411B',
    gov_id_type_2: 'Driver License',
    gov_id_number_2: 'N02-14-009812',
    permanent_address: '42 Palma St, Dasmariñas Village, Makati City',
    present_address: '42 Palma St, Dasmariñas Village, Makati City',
    occupation: 'Medical Director',
    employer_name: 'St. Luke’s Medical Center BGC',
    employer_address: 'Rizal Drive, Bonifacio Global City',
    gross_monthly_income: 950000,
    source_of_funds: 'Salary',
    representative_name: '',
    representative_contact: '',
    representative_email: '',
  },
  {
    id: 'kyc-102',
    inquiry_id: 'inq-102',
    sale_id: 'sale-302',
    property_id: 'prop-2',
    property_title: 'Ayala Alabang Modern Courtyard Villa',
    property_location: 'Ayala Alabang, Muntinlupa',
    property_type: 'House & Lot',
    property_value: 112000000,
    reservation_fee_amount: 1000000,
    payment_reference_no: 'BDO-20261204-55190',
    proof_of_payment_url: 'https://placehold.co/800x500/png?text=BDO+Wire+Confirmation+55190',
    proof_of_payment_name: 'BDO_Wire_Confirmation_55190.png',
    client_id: 'client-102',
    client_name: 'Fernando Zobel III',
    client_email: 'fzobel@example.com',
    client_phone: '+63 918 555 0199',
    agent_id: 'agent-2',
    agent_name: 'Rafael Mendoza',
    broker_name: 'Marco Villanueva',
    review_status: 'pending_review',
    broker_note: '',
    review_decision_reason: '',
    submitted_at: hoursAgoIso(18),
    reviewed_at: null,
    reviewed_by: null,
    legal_first_name: 'Fernando',
    legal_middle_name: 'Ayala',
    legal_last_name: 'Zobel',
    suffix: 'III',
    date_of_birth: '1979-11-03',
    place_of_birth: 'Manila',
    nationality: 'Filipino',
    civil_status: 'Single',
    spouse_full_name: '',
    tin: '118-452-774-000',
    gov_id_type_1: 'Unified Multi-Purpose ID (UMID)',
    gov_id_number_1: 'CRN-0034-8912301-9',
    gov_id_type_2: 'TIN ID',
    gov_id_number_2: '118-452-774',
    permanent_address: '18 Narra Ave, Ayala Alabang Village, Muntinlupa',
    present_address: '18 Narra Ave, Ayala Alabang Village, Muntinlupa',
    occupation: 'Managing Partner',
    employer_name: 'Zobel & Associates',
    employer_address: 'Ayala Avenue, Makati City',
    gross_monthly_income: 1400000,
    source_of_funds: 'Business Income',
    representative_name: 'Atty. Clara Reyes',
    representative_contact: '+63 917 555 0811',
    representative_email: 'creyes@zobellegal.ph',
  },
  {
    id: 'kyc-103',
    inquiry_id: 'inq-103',
    sale_id: 'sale-303',
    property_id: 'prop-3',
    property_title: 'One Serendra Garden Residence 14B',
    property_location: 'BGC, Taguig City',
    property_type: 'Condominium',
    property_value: 68000000,
    reservation_fee_amount: 350000,
    payment_reference_no: 'UB-20261203-19204',
    proof_of_payment_url: 'https://placehold.co/800x500/png?text=UnionBank+Deposit+Slip+19204',
    proof_of_payment_name: 'UnionBank_Deposit_19204.png',
    client_id: 'client-103',
    client_name: 'Patricia Sy-Cojuangco',
    client_email: 'patricia.sy@example.com',
    client_phone: '+63 917 555 0234',
    agent_id: 'agent-1',
    agent_name: 'Elena Rossi',
    broker_name: 'Marco Villanueva',
    review_status: 'needs_revision',
    broker_note: 'Uploaded government ID image is cropped on the bottom edge; please upload a clear full-frame copy.',
    review_decision_reason: 'Uploaded government ID image is cropped on the bottom edge; please upload a clear full-frame copy.',
    submitted_at: daysAgoIso(3),
    reviewed_at: daysAgoIso(2),
    reviewed_by: 'sales-admin-1',
    legal_first_name: 'Patricia',
    legal_middle_name: 'Lim',
    legal_last_name: 'Sy-Cojuangco',
    suffix: '',
    date_of_birth: '1990-02-22',
    place_of_birth: 'Quezon City',
    nationality: 'Filipino',
    civil_status: 'Married',
    spouse_full_name: 'Miguel Cojuangco',
    tin: '310-778-221-000',
    gov_id_type_1: 'Philippine Passport',
    gov_id_number_1: 'P4491820A',
    gov_id_type_2: '',
    gov_id_number_2: '',
    permanent_address: '88 Corinthian Gardens, Quezon City',
    present_address: '88 Corinthian Gardens, Quezon City',
    occupation: 'Retail Executive',
    employer_name: 'Pacific Prime Holdings',
    employer_address: 'Ortigas Center, Pasig City',
    gross_monthly_income: 620000,
    source_of_funds: 'Investments',
    representative_name: '',
    representative_contact: '',
    representative_email: '',
  },
  {
    id: 'kyc-104',
    inquiry_id: 'inq-104',
    sale_id: 'sale-304',
    property_id: 'prop-4',
    property_title: 'Aurelia Residences Sky Villa',
    property_location: 'BGC, Taguig City',
    property_type: 'Condominium',
    property_value: 145000000,
    reservation_fee_amount: 1500000,
    payment_reference_no: 'MBTC-20261202-99401',
    proof_of_payment_url: 'https://placehold.co/800x500/png?text=Metrobank+Managers+Check+99401',
    proof_of_payment_name: 'Metrobank_Check_99401.png',
    client_id: 'client-104',
    client_name: 'Alexander Sterling',
    client_email: 'asterling@example.com',
    client_phone: '+63 920 555 0771',
    agent_id: 'agent-1',
    agent_name: 'Elena Rossi',
    broker_name: 'Marco Villanueva',
    review_status: 'approved',
    broker_note: 'All KYC documents, TIN, and Metrobank manager check verified.',
    review_decision_reason: 'All KYC documents, TIN, and Metrobank manager check verified.',
    submitted_at: daysAgoIso(4),
    reviewed_at: daysAgoIso(3),
    reviewed_by: 'sales-admin-1',
    legal_first_name: 'Alexander',
    legal_middle_name: 'James',
    legal_last_name: 'Sterling',
    suffix: '',
    date_of_birth: '1975-08-19',
    place_of_birth: 'Singapore',
    nationality: 'Dual (Filipino/British)',
    civil_status: 'Married',
    spouse_full_name: 'Victoria Sterling',
    tin: '402-119-883-000',
    gov_id_type_1: 'Philippine Passport',
    gov_id_number_1: 'P7721094C',
    gov_id_type_2: 'ACR I-Card',
    gov_id_number_2: 'F000182931',
    permanent_address: 'McKinley Parkway, BGC, Taguig City',
    present_address: 'McKinley Parkway, BGC, Taguig City',
    occupation: 'Venture Partner',
    employer_name: 'Sterling Capital Asia',
    employer_address: 'One Bonifacio High Street, BGC',
    gross_monthly_income: 2100000,
    source_of_funds: 'Investments',
    representative_name: '',
    representative_contact: '',
    representative_email: '',
  },
  {
    id: 'kyc-105',
    inquiry_id: 'inq-105',
    sale_id: 'sale-305',
    property_id: 'prop-5',
    property_title: 'Forbes Park South Corner Lot',
    property_location: 'Forbes Park, Makati City',
    property_type: 'Vacant Lot',
    property_value: 210000000,
    reservation_fee_amount: 2000000,
    payment_reference_no: 'RCBC-20261201-60211',
    proof_of_payment_url: 'https://placehold.co/800x500/png?text=RCBC+Receipt+60211',
    proof_of_payment_name: 'RCBC_Receipt_60211.png',
    client_id: 'client-105',
    client_name: 'Mateo Roxas-Lim',
    client_email: 'mateo.roxas@example.com',
    client_phone: '+63 917 555 0388',
    agent_id: 'agent-3',
    agent_name: 'Marcus Aurelius Tan',
    broker_name: 'Sofia Alcantara',
    review_status: 'approved',
    broker_note: 'Verified corporate signatory and reservation fee.',
    review_decision_reason: 'Verified corporate signatory and reservation fee.',
    submitted_at: daysAgoIso(6),
    reviewed_at: daysAgoIso(5),
    reviewed_by: 'sales-admin-1',
    legal_first_name: 'Mateo',
    legal_middle_name: 'Roxas',
    legal_last_name: 'Lim',
    suffix: '',
    date_of_birth: '1981-04-09',
    place_of_birth: 'Cebu City',
    nationality: 'Filipino',
    civil_status: 'Single',
    spouse_full_name: '',
    tin: '209-663-512-000',
    gov_id_type_1: 'Driver License',
    gov_id_number_1: 'G01-08-112940',
    gov_id_type_2: 'Philippine Passport',
    gov_id_number_2: 'P3310942A',
    permanent_address: 'Maria Luisa Estate Park, Cebu City',
    present_address: 'Makati Shangri-La Residences, Makati City',
    occupation: 'Real Estate Developer',
    employer_name: 'Roxas Land Corp.',
    employer_address: 'Cebu Business Park',
    gross_monthly_income: 1850000,
    source_of_funds: 'Business Income',
    representative_name: '',
    representative_contact: '',
    representative_email: '',
  },
  {
    id: 'kyc-106',
    inquiry_id: 'inq-106',
    sale_id: null,
    property_id: 'prop-6',
    property_title: 'Shang Residences Wack-Wack 22A',
    property_location: 'Mandaluyong City',
    property_type: 'Condominium',
    property_value: 42000000,
    reservation_fee_amount: 250000,
    payment_reference_no: 'CHB-20261129-33108',
    proof_of_payment_url: null,
    proof_of_payment_name: null,
    client_id: 'client-106',
    client_name: 'Dennis Uy-Santos',
    client_email: 'dennis.santos@example.com',
    client_phone: '+63 919 555 0901',
    agent_id: 'agent-2',
    agent_name: 'Rafael Mendoza',
    broker_name: 'Marco Villanueva',
    review_status: 'rejected',
    broker_note: 'Payment reference could not be matched with treasury records after 72-hour hold.',
    review_decision_reason: 'Payment reference could not be matched with treasury records after 72-hour hold.',
    submitted_at: daysAgoIso(9),
    reviewed_at: daysAgoIso(7),
    reviewed_by: 'sales-admin-1',
    legal_first_name: 'Dennis',
    legal_middle_name: 'Uy',
    legal_last_name: 'Santos',
    suffix: '',
    date_of_birth: '1988-09-30',
    place_of_birth: 'Pasig City',
    nationality: 'Filipino',
    civil_status: 'Single',
    spouse_full_name: '',
    tin: '511-224-901-000',
    gov_id_type_1: 'PhilSys National ID',
    gov_id_number_1: '9912-4421-8831-0021',
    gov_id_type_2: '',
    gov_id_number_2: '',
    permanent_address: 'Greenhills East, Mandaluyong City',
    present_address: 'Greenhills East, Mandaluyong City',
    occupation: 'Import-Export Manager',
    employer_name: 'Metro Trade Inc.',
    employer_address: 'Port Area, Manila',
    gross_monthly_income: 380000,
    source_of_funds: 'Savings',
    representative_name: '',
    representative_contact: '',
    representative_email: '',
  },
];

function mapDbRowToTransaction(row: any): ReservationTransactionRecord {
  const inquiry = row.inquiries || {};
  const property = inquiry.properties || {};
  const agent = inquiry.agent || {};
  const clientName =
    [row.legal_first_name, row.legal_last_name].filter(Boolean).join(' ').trim() ||
    inquiry.name ||
    inquiry.client_name ||
    'Client';

  return {
    id: String(row.id),
    inquiry_id: String(row.inquiry_id),
    sale_id: row.sale_id ? String(row.sale_id) : null,
    property_id: String(inquiry.property_id || ''),
    property_title: property.title || inquiry.property_title || 'Property Reservation',
    property_location:
      [property.address, property.city || property.location_city, property.location_province]
        .filter(Boolean)
        .join(', ') || 'Metro Manila',
    property_type: property.property_type || 'Residential',
    property_value: Number(property.price || 0),
    reservation_fee_amount: Number(row.reservation_fee_amount || 0),
    payment_reference_no: row.payment_reference_no || '—',
    proof_of_payment_url: row.proof_of_payment_url || null,
    proof_of_payment_name: row.proof_of_payment_name || null,
    client_id: inquiry.client_id ? String(inquiry.client_id) : null,
    client_name: clientName,
    client_email: inquiry.email || inquiry.client_email || '',
    client_phone: inquiry.phone || inquiry.client_phone || '',
    agent_id: inquiry.assigned_agent_id ? String(inquiry.assigned_agent_id) : null,
    agent_name: agent.full_name || 'Assigned Agent',
    broker_name: 'Company Brokerage',
    review_status: (row.review_status || 'pending_review') as ReviewStatus,
    broker_note: row.broker_note || '',
    review_decision_reason: row.review_decision_reason || row.broker_note || '',
    submitted_at: row.submitted_at || row.updated_at || new Date().toISOString(),
    reviewed_at: row.reviewed_at || null,
    reviewed_by: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewed_by_name: row.reviewer?.full_name || null,
    legal_first_name: row.legal_first_name || '',
    legal_middle_name: row.legal_middle_name || '',
    legal_last_name: row.legal_last_name || '',
    suffix: row.suffix || '',
    date_of_birth: row.date_of_birth || '',
    place_of_birth: row.place_of_birth || '',
    nationality: row.nationality || 'Filipino',
    civil_status: row.civil_status || 'Single',
    spouse_full_name: row.spouse_full_name || '',
    tin: row.tin || '',
    gov_id_type_1: row.gov_id_type_1 || '',
    gov_id_number_1: row.gov_id_number_1 || '',
    gov_id_type_2: row.gov_id_type_2 || '',
    gov_id_number_2: row.gov_id_number_2 || '',
    permanent_address: row.permanent_address || '',
    present_address: row.present_address || '',
    occupation: row.occupation || '',
    employer_name: row.employer_name || '',
    employer_address: row.employer_address || '',
    gross_monthly_income: Number(row.gross_monthly_income || 0),
    source_of_funds: row.source_of_funds || 'Salary',
    representative_name: row.representative_name || '',
    representative_contact: row.representative_contact || '',
    representative_email: row.representative_email || '',
  };
}

export class SalesAdminService {
  private static async fetchAllTransactions(): Promise<ReservationTransactionRecord[]> {
    if (!isSupabaseConfigured) {
      return [...fallbackTransactions];
    }

    try {
      const { data, error } = await supabaseAdmin
        .from('inquiry_reservation_kyc')
        .select(
          `
          *,
          reviewer:reviewed_by (
            full_name
          ),
          inquiries:inquiry_id (
            id,
            property_id,
            client_id,
            name,
            email,
            phone,
            assigned_agent_id,
            properties:property_id (
              id,
              title,
              property_type,
              price,
              city,
              address
            ),
            agent:assigned_agent_id (
              id,
              full_name
            )
          )
        `
        )
        .order('submitted_at', { ascending: false });

      if (error) {
        logger.warn('[SalesAdminService] Supabase inquiry_reservation_kyc query error:', error.message);
      }

      const mappedKyc: ReservationTransactionRecord[] = Array.isArray(data)
        ? data.map(mapDbRowToTransaction)
        : [];
      const seenInquiryIds = new Set(mappedKyc.map((t) => String(t.inquiry_id)));

      // Also surface live chat-submitted reservation forms that do not yet have a KYC row
      const { data: msgRows } = await supabaseAdmin
        .from('inquiry_messages')
        .select('id, inquiry_id, attachments, created_at')
        .not('attachments', 'is', null)
        .order('created_at', { ascending: false })
        .limit(500);

      const chatSubByInquiry = new Map<string, { att: any; created_at: string }>();
      const extraResSubsByInquiry = new Map<string, Array<{ formId: string; att: any; created_at: string }>>();
      const chatInvoiceByInquiry = new Map<string, any>();
      const chatInvoicesByInquiry = new Map<string, any[]>();
      const chatReceiptByInquiry = new Map<string, any>();
      const chatReceiptsByInquiry = new Map<string, Array<{ att: any; created_at: string }>>();
      const chatDecisionByKey = new Map<string, any>();
      const chatRefundReqByKey = new Map<string, { att: any; created_at: string }>();
      const chatRefundDecByKey = new Map<string, { att: any; created_at: string }>();

      const pushUniqueInvoice = (inqId: string, inv: any, createdAt: string) => {
        if (!inv) return;
        const list = chatInvoicesByInquiry.get(inqId) || [];
        const invKey = String(inv.invoiceNumber || inv.id || '').trim();
        if (invKey && list.some((x) => String(x.invoiceNumber || x.id || '').trim() === invKey)) {
          return;
        }
        list.push({ ...inv, _createdAt: createdAt });
        chatInvoicesByInquiry.set(inqId, list);
      };

      if (Array.isArray(msgRows)) {
        for (const m of msgRows as any[]) {
          const inqId = String(m?.inquiry_id || '');
          if (!inqId) continue;
          const atts = Array.isArray(m?.attachments) ? m.attachments : [];
          for (const a of atts) {
            if (a?.type === 'reservation_invoice_receipt') {
              if (!chatReceiptByInquiry.has(inqId)) {
                chatReceiptByInquiry.set(inqId, a);
              }
              const list = chatReceiptsByInquiry.get(inqId) || [];
              list.push({ att: a, created_at: m.created_at });
              chatReceiptsByInquiry.set(inqId, list);
            } else if (a?.type === 'reservation_invoice') {
              if (!chatInvoiceByInquiry.has(inqId)) {
                chatInvoiceByInquiry.set(inqId, a);
              }
              pushUniqueInvoice(inqId, a, m.created_at);
            } else if (
              a?.type === 'inquiry_form_approval' &&
              a?.formType === 'reservation' &&
              a?.formData?.invoice
            ) {
              if (!chatInvoiceByInquiry.has(inqId)) {
                chatInvoiceByInquiry.set(inqId, a.formData.invoice);
              }
              pushUniqueInvoice(inqId, a.formData.invoice, m.created_at);
            } else if (a?.type === 'reservation_decision') {
              const key = `${inqId}::${String(a.transactionId || a.invoiceNumber || 'primary')}`;
              if (!chatDecisionByKey.has(key)) {
                chatDecisionByKey.set(key, { ...a, _createdAt: m.created_at });
              }
            } else if (a?.type === 'reservation_refund_request') {
              const key = `${inqId}::${String(a.transactionId || a.invoiceNumber || 'primary')}`;
              if (!chatRefundReqByKey.has(key)) {
                chatRefundReqByKey.set(key, { att: a, created_at: m.created_at });
              }
            } else if (a?.type === 'reservation_refund_decision') {
              const key = `${inqId}::${String(a.transactionId || a.invoiceNumber || 'primary')}`;
              if (!chatRefundDecByKey.has(key)) {
                chatRefundDecByKey.set(key, { att: a, created_at: m.created_at });
              }
            }
          }
          const sub = atts.find(
            (a: any) =>
              (a?.type === 'inquiry_form_submission' || a?.type === 'inquiry_form_approval') &&
              a?.formType === 'reservation' &&
              a?.formData
          );
          if (sub) {
            const subFormId = String(sub.formId || sub.id || '').trim();
            if (!seenInquiryIds.has(inqId) && !chatSubByInquiry.has(inqId)) {
              chatSubByInquiry.set(inqId, { att: sub, created_at: m.created_at });
            } else if (subFormId) {
              const primaryFormId = String(chatSubByInquiry.get(inqId)?.att?.formId || chatSubByInquiry.get(inqId)?.att?.id || '').trim();
              if (subFormId !== primaryFormId) {
                const list = extraResSubsByInquiry.get(inqId) || [];
                if (!list.some((x) => x.formId === subFormId)) {
                  list.push({ formId: subFormId, att: sub, created_at: m.created_at });
                  extraResSubsByInquiry.set(inqId, list);
                }
              }
            }
          }
        }
      }

      const collectReceiptsForTx = (
        inqId: string,
        txId: string,
        invoiceNo?: string,
        isPrimary = true,
        existingUrl?: string | null,
        existingName?: string | null,
        existingRef?: string
      ): ReceiptAttachmentItem[] => {
        const items: ReceiptAttachmentItem[] = [];
        const seenUrls = new Set<string>();
        const pushItem = (item: ReceiptAttachmentItem) => {
          if (!item.url || seenUrls.has(item.url)) return;
          seenUrls.add(item.url);
          items.push(item);
        };
        const rawList = chatReceiptsByInquiry.get(inqId) || [];
        for (const { att, created_at } of rawList) {
          const attTx = String(att.transactionId || '').trim();
          const attInv = String(att.invoiceNumber || '').trim();
          const matchesTx =
            (attTx && attTx === txId) ||
            (invoiceNo && attInv && attInv === invoiceNo) ||
            (isPrimary && !attTx && (!attInv || !invoiceNo || attInv === invoiceNo));
          if (!matchesTx) continue;
          if (Array.isArray(att.receipts) && att.receipts.length > 0) {
            for (const r of att.receipts) {
              if (r?.url) {
                pushItem({
                  url: String(r.url),
                  name: String(r.name || att.proofOfPaymentName || 'Receipt'),
                  paymentReferenceNo: r.paymentReferenceNo || att.paymentReferenceNo || undefined,
                  amount: Number(r.amount || att.amount || 0) || undefined,
                  submittedAt: r.submittedAt || att.submittedAt || created_at,
                });
              }
            }
          } else if (att.proofOfPaymentUrl) {
            pushItem({
              url: String(att.proofOfPaymentUrl),
              name: String(att.proofOfPaymentName || 'Receipt'),
              paymentReferenceNo: att.paymentReferenceNo || undefined,
              amount: Number(att.amount || 0) || undefined,
              submittedAt: att.submittedAt || created_at,
            });
          }
        }
        if (existingUrl) {
          pushItem({
            url: existingUrl,
            name: existingName || 'Receipt',
            paymentReferenceNo: existingRef && existingRef !== '—' ? existingRef : undefined,
          });
        }
        return items;
      };

      const resolveRefundForTx = (
        inqId: string,
        txId: string,
        invoiceNo?: string,
        isPrimary = true
      ): RefundRequestRecord | null => {
        const keys = [
          `${inqId}::${txId}`,
          ...(invoiceNo ? [`${inqId}::${invoiceNo}`] : []),
          ...(isPrimary ? [`${inqId}::primary`] : []),
        ];
        const reqEntry = keys.map((k) => chatRefundReqByKey.get(k)).find(Boolean);
        if (!reqEntry) return null;
        const decEntry = keys.map((k) => chatRefundDecByKey.get(k)).find(Boolean);
        const a = reqEntry.att || {};
        const d = decEntry?.att || null;
        return {
          status:
            d?.refundStatus === 'approved' || d?.refundStatus === 'declined'
              ? d.refundStatus
              : 'pending',
          reason: String(a.refundReason || a.instructions || ''),
          amount: Number(a.refundAmount || a.amount || 0),
          payoutMethod: String(a.payoutMethod || 'Bank Transfer'),
          accountName: String(a.accountName || ''),
          accountNumber: String(a.accountNumber || ''),
          requestedAt: String(a.submittedAt || reqEntry.created_at || new Date().toISOString()),
          decidedAt: d ? String(d.submittedAt || decEntry?.created_at || '') : null,
          decidedByName: d?.buyerName || d?.name || null,
          decisionNote: d?.decisionNote || null,
        };
      };

      // Ensure any inquiry that uploaded a receipt still surfaces even if its original form submission fell outside the message window
      for (const [inqId, rcpt] of chatReceiptByInquiry.entries()) {
        if (!seenInquiryIds.has(inqId) && !chatSubByInquiry.has(inqId)) {
          chatSubByInquiry.set(inqId, {
            att: { formData: { reservationKyc: {} } },
            created_at: rcpt?.submittedAt || new Date().toISOString(),
          });
        }
      }

      // Enrich existing KYC rows with any newer chat invoice/receipt/refund attachments
      for (const tx of mappedKyc) {
        const inv = chatInvoiceByInquiry.get(tx.inquiry_id);
        const rcpt = chatReceiptByInquiry.get(tx.inquiry_id);
        tx.payment_stage = tx.payment_stage || 'reservation_fee';
        tx.stage_label = tx.stage_label || 'Reservation Fee';
        tx.invoice_number = inv?.invoiceNumber || tx.invoice_number || undefined;
        if (inv && (!tx.reservation_fee_amount || tx.reservation_fee_amount <= 0)) {
          tx.reservation_fee_amount = Number(inv.amount || 0);
        }
        if (rcpt) {
          if (rcpt.paymentReferenceNo) {
            tx.payment_reference_no = rcpt.paymentReferenceNo;
          }
          if (rcpt.proofOfPaymentUrl) {
            tx.proof_of_payment_url = rcpt.proofOfPaymentUrl;
            tx.proof_of_payment_name = rcpt.proofOfPaymentName || tx.proof_of_payment_name || 'Receipt';
          }
        }
        tx.receipts = collectReceiptsForTx(
          tx.inquiry_id,
          tx.id,
          tx.invoice_number,
          true,
          tx.proof_of_payment_url,
          tx.proof_of_payment_name,
          tx.payment_reference_no
        );
        if (tx.receipts.length > 0 && !tx.proof_of_payment_url) {
          tx.proof_of_payment_url = tx.receipts[0].url;
          tx.proof_of_payment_name = tx.receipts[0].name;
        }
        tx.refund_request = resolveRefundForTx(tx.inquiry_id, tx.id, tx.invoice_number, true);
      }

      if (chatSubByInquiry.size > 0) {
        const missingIds = Array.from(chatSubByInquiry.keys());
        const { data: inqRows } = await supabaseAdmin
          .from('inquiries')
          .select(
            `
            id,
            property_id,
            client_id,
            name,
            email,
            phone,
            assigned_agent_id,
            properties:property_id (
              id,
              title,
              property_type,
              price,
              city,
              address
            ),
            agent:assigned_agent_id (
              id,
              full_name
            )
          `
          )
          .in('id', missingIds);

        const inqById = new Map<string, any>();
        for (const row of (inqRows || []) as any[]) {
          inqById.set(String(row.id), row);
        }

        // Batch-fetch properties referenced by targetPropertyId or inquiry.property_id
        // so property_title, property_location, property_type, and property_value are always accurate
        const targetPropIds = new Set<string>();
        for (const [inqId, { att }] of chatSubByInquiry.entries()) {
          const fd = att?.formData || {};
          const inq = inqById.get(inqId) || {};
          const pid = String(fd.targetPropertyId || inq.property_id || '').trim();
          if (pid) targetPropIds.add(pid);
        }
        const propById = new Map<string, any>();
        if (targetPropIds.size > 0) {
          const { data: fetchedProps } = await supabaseAdmin
            .from('properties')
            .select('id, title, property_type, price, city, address')
            .in('id', Array.from(targetPropIds));
          for (const p of (fetchedProps || []) as any[]) {
            propById.set(String(p.id), p);
          }
        }

        const parseNumericAmount = (val: any): number => {
          if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
          if (typeof val === 'string') {
            const cleaned = val.replace(/[^0-9.]/g, '');
            const parsed = Number(cleaned);
            return Number.isFinite(parsed) ? parsed : 0;
          }
          return 0;
        };

        for (const [inqId, { att, created_at }] of chatSubByInquiry.entries()) {
          const fd = att.formData || {};
          const kyc = fd.reservationKyc || {};
          const inv = chatInvoiceByInquiry.get(inqId) || fd.invoice || null;
          const rcpt = chatReceiptByInquiry.get(inqId) || null;
          const inq = inqById.get(inqId) || {};
          const resolvedPropId = String(fd.targetPropertyId || inq.property_id || '').trim();
          const prop = propById.get(resolvedPropId) || inq.properties || {};
          const agent = inq.agent || {};
          const fullName =
            [kyc.legalFirstName, kyc.legalLastName].filter(Boolean).join(' ').trim() ||
            fd.fullName ||
            inq.name ||
            'Client';

          const resolvedPropertyValue =
            [prop.price, inv?.propertyPrice, fd.propertyPrice, fd.budgetRange]
              .map(parseNumericAmount)
              .find((n) => n > 0) || 0;

          const resolvedReservationFee =
            [rcpt?.amount, inv?.amount, kyc.reservationFeeAmount, fd.reservationFeeAmount]
              .map(parseNumericAmount)
              .find((n) => n > 0) || 0;

          const primaryTxId = `inq-res-${inqId}`;
          const primaryInvoiceNo = inv?.invoiceNumber || undefined;
          const primaryReceipts = collectReceiptsForTx(
            inqId,
            primaryTxId,
            primaryInvoiceNo,
            true,
            rcpt?.proofOfPaymentUrl || kyc.proofOfPaymentUrl || null,
            rcpt?.proofOfPaymentName || kyc.proofOfPaymentName || null,
            rcpt?.paymentReferenceNo || inv?.invoiceNumber || kyc.paymentReferenceNo || '—'
          );
          const primaryDecision =
            chatDecisionByKey.get(`${inqId}::${primaryTxId}`) ||
            (primaryInvoiceNo ? chatDecisionByKey.get(`${inqId}::${primaryInvoiceNo}`) : null) ||
            chatDecisionByKey.get(`${inqId}::primary`) ||
            null;

          mappedKyc.push({
            id: primaryTxId,
            inquiry_id: inqId,
            sale_id: null,
            invoice_number: primaryInvoiceNo,
            payment_stage: 'reservation_fee',
            stage_label: 'Reservation Fee',
            property_id: String(resolvedPropId || prop.id || ''),
            property_title:
              prop.title || fd.propertyTitle || inv?.propertyTitle || fd.targetReference || 'Property Listing',
            property_location:
              [prop.address, prop.city].filter(Boolean).join(', ') ||
              fd.propertyLocation ||
              inv?.propertyLocation ||
              fd.location ||
              'Metro Manila',
            property_type: prop.property_type || fd.propertyType || 'Residential',
            property_value: resolvedPropertyValue,
            reservation_fee_amount: resolvedReservationFee,
            payment_reference_no:
              primaryReceipts[0]?.paymentReferenceNo ||
              rcpt?.paymentReferenceNo ||
              inv?.invoiceNumber ||
              kyc.paymentReferenceNo ||
              '—',
            proof_of_payment_url: primaryReceipts[0]?.url || rcpt?.proofOfPaymentUrl || kyc.proofOfPaymentUrl || null,
            proof_of_payment_name: primaryReceipts[0]?.name || rcpt?.proofOfPaymentName || kyc.proofOfPaymentName || null,
            receipts: primaryReceipts,
            refund_request: resolveRefundForTx(inqId, primaryTxId, primaryInvoiceNo, true),
            client_id: inq.client_id ? String(inq.client_id) : null,
            client_name: fullName,
            client_email: fd.email || inq.email || '',
            client_phone: fd.mobile || inq.phone || '',
            agent_id: inq.assigned_agent_id ? String(inq.assigned_agent_id) : null,
            agent_name: fd.agentName || agent.full_name || 'Assigned Agent',
            broker_name: 'Company Brokerage',
            review_status: ((primaryDecision?.status || kyc.reviewStatus || 'pending_review') as ReviewStatus),
            broker_note: primaryDecision?.decisionNote || kyc.brokerNote || '',
            review_decision_reason: primaryDecision?.decisionNote || '',
            submitted_at: created_at || new Date().toISOString(),
            reviewed_at: primaryDecision?._createdAt || kyc.reviewedAt || null,
            reviewed_by: primaryDecision?.buyerName || kyc.reviewedBy || null,
            reviewed_by_name: primaryDecision?.name || kyc.reviewedByName || null,
            legal_first_name: kyc.legalFirstName || '',
            legal_middle_name: kyc.legalMiddleName || '',
            legal_last_name: kyc.legalLastName || '',
            suffix: kyc.suffix || '',
            date_of_birth: kyc.dateOfBirth || '',
            place_of_birth: kyc.placeOfBirth || '',
            nationality: kyc.nationality || 'Filipino',
            civil_status: kyc.civilStatus || 'Single',
            spouse_full_name: kyc.spouseFullName || '',
            tin: kyc.tin || '',
            gov_id_type_1: kyc.govIdType1 || '',
            gov_id_number_1: kyc.govIdNumber1 || '',
            gov_id_type_2: kyc.govIdType2 || '',
            gov_id_number_2: kyc.govIdNumber2 || '',
            permanent_address: kyc.permanentAddress || '',
            present_address: kyc.presentAddress || '',
            occupation: kyc.occupation || '',
            employer_name: kyc.employerName || '',
            employer_address: kyc.employerAddress || '',
            gross_monthly_income: Number(kyc.grossMonthlyIncome || 0),
            source_of_funds: kyc.sourceOfFunds || 'Salary',
            representative_name: kyc.representativeName || '',
            representative_contact: kyc.representativeContact || '',
            representative_email: kyc.representativeEmail || '',
          });
        }
      }

      // Surface additional payment-stage invoices (Downpayment, Balance, Installment) as separate transaction rows
      const primaryByInquiry = new Map<string, ReservationTransactionRecord>();
      for (const tx of mappedKyc) {
        if (!primaryByInquiry.has(tx.inquiry_id)) {
          primaryByInquiry.set(tx.inquiry_id, tx);
        }
      }
      for (const [inqId, invList] of chatInvoicesByInquiry.entries()) {
        const base = primaryByInquiry.get(inqId);
        if (!base) continue;
        for (const stageInv of invList) {
          const isExtraStage =
            Boolean(stageInv?.paymentStage && stageInv.paymentStage !== 'reservation_fee') ||
            String(stageInv?.id || '').startsWith('stage-inv-');
          if (!isExtraStage) continue;
          const stageInvNo = String(stageInv.invoiceNumber || stageInv.id || `STAGE-${Date.now()}`);
          const stageTxId = `inq-tx-${inqId}-${stageInvNo}`;
          if (mappedKyc.some((t) => t.id === stageTxId)) continue;
          const stageReceipts = collectReceiptsForTx(inqId, stageTxId, stageInvNo, false);
          const stageDecision =
            chatDecisionByKey.get(`${inqId}::${stageTxId}`) ||
            chatDecisionByKey.get(`${inqId}::${stageInvNo}`) ||
            null;
          mappedKyc.push({
            ...base,
            id: stageTxId,
            invoice_number: stageInvNo,
            payment_stage: String(stageInv.paymentStage || 'downpayment'),
            stage_label: String(stageInv.stageLabel || 'Downpayment'),
            reservation_fee_amount: Number(stageInv.amount || 0),
            payment_reference_no: stageReceipts[0]?.paymentReferenceNo || stageInvNo,
            proof_of_payment_url: stageReceipts[0]?.url || null,
            proof_of_payment_name: stageReceipts[0]?.name || null,
            receipts: stageReceipts,
            refund_request: resolveRefundForTx(inqId, stageTxId, stageInvNo, false),
            review_status: ((stageDecision?.status || 'pending_review') as ReviewStatus),
            broker_note: stageDecision?.decisionNote || '',
            review_decision_reason: stageDecision?.decisionNote || '',
            submitted_at: String(stageInv.issuedAt || stageInv._createdAt || base.submitted_at),
            reviewed_at: stageDecision?._createdAt || null,
            reviewed_by: stageDecision?.buyerName || null,
            reviewed_by_name: stageDecision?.name || null,
          });
        }
      }

      // Surface additional distinct Reservation forms (multiple reservations in same inquiry)
      for (const [inqId, subList] of extraResSubsByInquiry.entries()) {
        const base = primaryByInquiry.get(inqId);
        if (!base) continue;
        for (const { formId, att, created_at } of subList) {
          const extraTxId = `inq-tx-${inqId}-${formId}`;
          if (mappedKyc.some((t) => t.id === extraTxId)) continue;
          const fd = att?.formData || {};
          const kyc = fd.reservationKyc || {};
          const inv = fd.invoice || null;
          const extraInvNo = String(inv?.invoiceNumber || formId);
          const extraReceipts = collectReceiptsForTx(inqId, extraTxId, extraInvNo, false);
          const extraDecision =
            chatDecisionByKey.get(`${inqId}::${extraTxId}`) ||
            chatDecisionByKey.get(`${inqId}::${extraInvNo}`) ||
            null;
          mappedKyc.push({
            ...base,
            id: extraTxId,
            invoice_number: extraInvNo,
            payment_stage: 'reservation_fee',
            stage_label: 'Reservation Fee',
            property_id: String(fd.targetPropertyId || base.property_id || ''),
            property_title: fd.propertyTitle || inv?.propertyTitle || base.property_title,
            property_location: fd.propertyLocation || inv?.propertyLocation || base.property_location,
            reservation_fee_amount: Number(inv?.amount || kyc.reservationFeeAmount || base.reservation_fee_amount || 0),
            payment_reference_no: extraReceipts[0]?.paymentReferenceNo || extraInvNo,
            proof_of_payment_url: extraReceipts[0]?.url || null,
            proof_of_payment_name: extraReceipts[0]?.name || null,
            receipts: extraReceipts,
            refund_request: resolveRefundForTx(inqId, extraTxId, extraInvNo, false),
            review_status: ((extraDecision?.status || 'pending_review') as ReviewStatus),
            broker_note: extraDecision?.decisionNote || '',
            review_decision_reason: extraDecision?.decisionNote || '',
            submitted_at: String(created_at || base.submitted_at),
            reviewed_at: extraDecision?._createdAt || null,
            reviewed_by: extraDecision?.buyerName || null,
            reviewed_by_name: extraDecision?.name || null,
          });
        }
      }

      return mappedKyc;
    } catch (err: any) {
      logger.warn('[SalesAdminService] fetchAllTransactions error:', err.message);
      return [];
    }
  }

  public static async listTransactions(
    filters: Partial<SalesAdminTransactionsQuery> = {}
  ): Promise<ReservationTransactionRecord[]> {
    let items = await this.fetchAllTransactions();

    if (filters.status && filters.status !== 'ALL') {
      items = items.filter((item) => item.review_status === filters.status);
    }
    if (filters.agentId && filters.agentId !== 'ALL') {
      items = items.filter((item) => item.agent_id === filters.agentId);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(
        (item) =>
          item.client_name.toLowerCase().includes(q) ||
          item.property_title.toLowerCase().includes(q) ||
          item.agent_name.toLowerCase().includes(q) ||
          item.payment_reference_no.toLowerCase().includes(q)
      );
    }
    if (filters.dateFrom) {
      const fromTs = new Date(filters.dateFrom).getTime();
      if (!Number.isNaN(fromTs)) {
        items = items.filter((item) => new Date(item.submitted_at).getTime() >= fromTs);
      }
    }
    if (filters.dateTo) {
      const toTs = new Date(filters.dateTo).getTime() + 86400 * 1000;
      if (!Number.isNaN(toTs)) {
        items = items.filter((item) => new Date(item.submitted_at).getTime() <= toTs);
      }
    }

    return items.sort(
      (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
    );
  }

  public static async getTransactionById(id: string): Promise<ReservationTransactionRecord | null> {
    const all = await this.fetchAllTransactions();
    return all.find((item) => item.id === id) || null;
  }

  public static async reviewTransaction(
    id: string,
    reviewer: { id: string; fullName?: string; email?: string },
    payload: ReviewReservationInput
  ): Promise<ReservationTransactionRecord | null> {
    const nowIso = new Date().toISOString();
    const note = (payload.note || '').trim();

    let resolvedRecordId = id;

    if (isSupabaseConfigured) {
      let existing: any = null;
      if (id.startsWith('inq-tx-')) {
        const liveStageTx = await this.getTransactionById(id);
        if (liveStageTx) {
          if (Array.isArray(payload.receipts) && payload.receipts.length > 0) {
            await supabaseAdmin.from('inquiry_messages').insert({
              inquiry_id: liveStageTx.inquiry_id,
              sender_id: reviewer.id,
              sender_role: 'broker',
              sender_name: reviewer.fullName || 'Sales Admin',
              content: `Sales Admin attached ${payload.receipts.length} receipt(s) for ${liveStageTx.stage_label || 'Payment Stage'}.`,
              attachments: [
                {
                  type: 'reservation_invoice_receipt',
                  id: `sa-rcpt-${Date.now()}`,
                  transactionId: id,
                  invoiceNumber: liveStageTx.invoice_number,
                  paymentReferenceNo: payload.paymentReferenceNo || liveStageTx.payment_reference_no,
                  proofOfPaymentUrl: payload.receipts[0].url,
                  proofOfPaymentName: payload.receipts[0].name || 'Receipt',
                  receipts: payload.receipts,
                  amount: Number(payload.reservationFeeAmount ?? liveStageTx.reservation_fee_amount ?? 0),
                  submittedAt: nowIso,
                },
              ],
            });
          }
          await supabaseAdmin.from('inquiry_messages').insert({
            inquiry_id: liveStageTx.inquiry_id,
            sender_id: reviewer.id,
            sender_role: 'broker',
            sender_name: reviewer.fullName || 'Sales Admin',
            content:
              payload.decision === 'approved'
                ? `${liveStageTx.stage_label || 'Payment stage'} verified by Sales Admin.`
                : `${liveStageTx.stage_label || 'Payment stage'} marked ${payload.decision.replace('_', ' ')}: ${note}`,
            attachments: [
              {
                type: 'reservation_decision',
                id: `sa-dec-${Date.now()}`,
                transactionId: id,
                invoiceNumber: liveStageTx.invoice_number,
                status: payload.decision,
                decisionNote: note,
                name: reviewer.fullName || 'Sales Admin',
                buyerName: reviewer.id,
                submittedAt: nowIso,
              },
            ],
          });
        }
      } else if (id.startsWith('inq-res-')) {
        const rawInquiryId = id.slice('inq-res-'.length);
        const liveTx = await this.getTransactionById(id);
        if (liveTx) {
          const allowedCivil = new Set(['Single', 'Married', 'Widowed', 'Separated']);
          const allowedFunds = new Set([
            'Salary',
            'Business Income',
            'Remittance',
            'Savings',
            'Investments',
          ]);
          const safeCivil = allowedCivil.has(String(liveTx.civil_status || ''))
            ? liveTx.civil_status
            : 'Single';
          const safeFunds = allowedFunds.has(String(liveTx.source_of_funds || ''))
            ? liveTx.source_of_funds
            : 'Salary';
          const safeDob = /^\d{4}-\d{2}-\d{2}$/.test(String(liveTx.date_of_birth || ''))
            ? liveTx.date_of_birth
            : '2000-01-01';
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            String(reviewer.id || '')
          );

          const { data: upserted, error: upsertErr } = await supabaseAdmin
            .from('inquiry_reservation_kyc')
            .upsert(
              {
                inquiry_id: rawInquiryId,
                legal_first_name: liveTx.legal_first_name || liveTx.client_name || 'Client',
                legal_middle_name: liveTx.legal_middle_name || null,
                legal_last_name: liveTx.legal_last_name || '-',
                suffix: liveTx.suffix || null,
                date_of_birth: safeDob,
                place_of_birth: liveTx.place_of_birth || 'Philippines',
                nationality: liveTx.nationality || 'Filipino',
                civil_status: safeCivil,
                spouse_full_name: liveTx.spouse_full_name || null,
                tin: liveTx.tin || 'N/A',
                gov_id_type_1: liveTx.gov_id_type_1 || 'Government ID',
                gov_id_number_1: liveTx.gov_id_number_1 || 'N/A',
                gov_id_type_2: liveTx.gov_id_type_2 || null,
                gov_id_number_2: liveTx.gov_id_number_2 || null,
                permanent_address: liveTx.permanent_address || 'Philippines',
                present_address: liveTx.present_address || null,
                occupation: liveTx.occupation || 'N/A',
                employer_name: liveTx.employer_name || null,
                employer_address: liveTx.employer_address || null,
                gross_monthly_income: Number(liveTx.gross_monthly_income || 0),
                source_of_funds: safeFunds,
                representative_name: liveTx.representative_name || null,
                representative_contact: liveTx.representative_contact || null,
                representative_email: liveTx.representative_email || null,
                payment_reference_no:
                  payload.paymentReferenceNo ??
                  (liveTx.payment_reference_no !== '—' ? liveTx.payment_reference_no : null),
                reservation_fee_amount:
                  payload.reservationFeeAmount ?? Number(liveTx.reservation_fee_amount || 0),
                proof_of_payment_url: payload.proofOfPaymentUrl ?? liveTx.proof_of_payment_url ?? null,
                proof_of_payment_name: payload.proofOfPaymentName ?? liveTx.proof_of_payment_name ?? null,
                review_status: payload.decision,
                broker_note: note || null,
                review_decision_reason: note || null,
                reviewed_by: isUuid ? reviewer.id : null,
                reviewed_at: nowIso,
                submitted_at: liveTx.submitted_at || nowIso,
                updated_at: nowIso,
              },
              { onConflict: 'inquiry_id' }
            )
            .select('id, inquiry_id, sale_id, payment_reference_no, reservation_fee_amount, proof_of_payment_url, proof_of_payment_name')
            .single();
          if (upsertErr) {
            logger.warn('[SalesAdminService] inquiry_reservation_kyc upsert fallback:', upsertErr.message);
          }
          if (upserted) {
            existing = upserted;
            resolvedRecordId = String(upserted.id);
          } else {
            // Fallback so decision & receipts still persist to inquiry_messages even if KYC table upsert was rejected
            existing = {
              id: null,
              inquiry_id: rawInquiryId,
              sale_id: null,
              payment_reference_no:
                payload.paymentReferenceNo ??
                (liveTx.payment_reference_no !== '—' ? liveTx.payment_reference_no : null),
              reservation_fee_amount:
                payload.reservationFeeAmount ?? Number(liveTx.reservation_fee_amount || 0),
              proof_of_payment_url: payload.proofOfPaymentUrl ?? liveTx.proof_of_payment_url ?? null,
              proof_of_payment_name: payload.proofOfPaymentName ?? liveTx.proof_of_payment_name ?? null,
            };
          }
        }
      } else {
        const { data: found, error: fetchErr } = await supabaseAdmin
          .from('inquiry_reservation_kyc')
          .select('id, inquiry_id, sale_id, payment_reference_no, reservation_fee_amount, proof_of_payment_url, proof_of_payment_name')
          .eq('id', id)
          .maybeSingle();
        if (!fetchErr && found) {
          existing = found;
        }
      }

      if (existing) {
        const updateFields: Record<string, any> = {
          review_status: payload.decision,
          broker_note: note || null,
          review_decision_reason: note || null,
          reviewed_by: reviewer.id,
          reviewed_at: nowIso,
          updated_at: nowIso,
        };
        if (payload.paymentReferenceNo !== undefined) {
          updateFields.payment_reference_no = payload.paymentReferenceNo || null;
        }
        if (payload.reservationFeeAmount !== undefined) {
          updateFields.reservation_fee_amount = Number(payload.reservationFeeAmount) || 0;
        }
        if (payload.proofOfPaymentUrl !== undefined) {
          updateFields.proof_of_payment_url = payload.proofOfPaymentUrl || null;
        }
        if (payload.proofOfPaymentName !== undefined) {
          updateFields.proof_of_payment_name = payload.proofOfPaymentName || null;
        }

        if (existing.id) {
          await supabaseAdmin
            .from('inquiry_reservation_kyc')
            .update(updateFields)
            .eq('id', resolvedRecordId);
        }

        if (Array.isArray(payload.receipts) && payload.receipts.length > 0 && existing.inquiry_id) {
          await supabaseAdmin.from('inquiry_messages').insert({
            inquiry_id: existing.inquiry_id,
            sender_id: reviewer.id,
            sender_role: 'broker',
            sender_name: reviewer.fullName || 'Sales Admin',
            content: `Sales Admin attached ${payload.receipts.length} payment receipt(s).`,
            attachments: [
              {
                type: 'reservation_invoice_receipt',
                id: `sa-rcpt-${Date.now()}`,
                transactionId: resolvedRecordId,
                paymentReferenceNo: payload.paymentReferenceNo || existing.payment_reference_no || '',
                proofOfPaymentUrl: payload.receipts[0].url,
                proofOfPaymentName: payload.receipts[0].name || 'Receipt',
                receipts: payload.receipts,
                amount: Number(payload.reservationFeeAmount ?? existing.reservation_fee_amount ?? 0),
                submittedAt: nowIso,
              },
            ],
          });
        }

        if (existing.inquiry_id) {
          try {
            await supabaseAdmin.from('inquiry_messages').insert({
              inquiry_id: existing.inquiry_id,
              sender_id: reviewer.id,
              sender_role: 'broker',
              sender_name: reviewer.fullName || 'Sales Admin',
              content:
                payload.decision === 'approved'
                  ? 'Reservation payment verified and approved by Sales Admin.'
                  : payload.decision === 'rejected'
                  ? `Reservation payment rejected by Sales Admin: ${note}`
                  : `Sales Admin requested a revision on reservation payment: ${note}`,
              attachments: [
                {
                  type: 'reservation_decision',
                  id: `sa-dec-${Date.now()}`,
                  transactionId: resolvedRecordId,
                  status: payload.decision,
                  decisionNote: note,
                  name: reviewer.fullName || 'Sales Admin',
                  buyerName: reviewer.id,
                  submittedAt: nowIso,
                },
              ],
            });
          } catch (decErr: any) {
            logger.warn('[SalesAdminService] Could not append decision message:', decErr?.message);
          }
        }

        if (payload.decision === 'approved' && existing.inquiry_id) {
          // Sales Admin confirms the payment receipt; Broker then reserves the property and pulls it off the market.
          // Record verification stamp in inquiry messages so the client and broker views update automatically.
          try {
            const { data: formMsgs } = await supabaseAdmin
              .from('inquiry_messages')
              .select('attachments')
              .eq('inquiry_id', existing.inquiry_id)
              .order('created_at', { ascending: false })
              .limit(20);
            let matchedFormId = `form-reservation-${existing.inquiry_id}`;
            if (Array.isArray(formMsgs)) {
              for (const m of formMsgs) {
                const atts = Array.isArray(m?.attachments) ? m.attachments : [];
                const found = atts.find(
                  (a: any) =>
                    (a?.type === 'inquiry_form' || a?.type === 'inquiry_form_submission') &&
                    a?.formType === 'reservation' &&
                    (a.formId || a.id)
                );
                if (found) {
                  matchedFormId = String(found.formId || found.id);
                  break;
                }
              }
            }
            const verifiedRef =
              payload.paymentReferenceNo !== undefined
                ? payload.paymentReferenceNo
                : existing.payment_reference_no || '';
            const verifiedAmt =
              payload.reservationFeeAmount !== undefined
                ? Number(payload.reservationFeeAmount) || 0
                : Number(existing.reservation_fee_amount || 0);
            const verifiedReceiptUrl =
              payload.proofOfPaymentUrl !== undefined
                ? payload.proofOfPaymentUrl
                : existing.proof_of_payment_url || '';
            const verifiedReceiptName =
              payload.proofOfPaymentName !== undefined
                ? payload.proofOfPaymentName
                : existing.proof_of_payment_name || '';

            await supabaseAdmin.from('inquiry_messages').insert({
              inquiry_id: existing.inquiry_id,
              sender_id: reviewer.id,
              sender_role: 'broker',
              sender_name: reviewer.fullName || 'Sales Admin',
              content: 'Reservation verified and approved by Sales Admin.',
              attachments: [
                {
                  type: 'inquiry_form_approval',
                  id: `sa-app-${matchedFormId}`,
                  formId: matchedFormId,
                  formType: 'reservation',
                  formStatus: 'approved',
                  formData: {
                    reservationKyc: {
                      reviewStatus: 'approved',
                      reviewedBy: reviewer.id,
                      reviewedByName: reviewer.fullName || 'Sales Admin',
                      reviewedAt: nowIso,
                      paymentReferenceNo: verifiedRef,
                      reservationFeeAmount: verifiedAmt,
                      proofOfPaymentUrl: verifiedReceiptUrl,
                      proofOfPaymentName: verifiedReceiptName,
                    },
                  },
                },
              ],
            });
          } catch (msgErr: any) {
            logger.warn('[SalesAdminService] Could not append verification message:', msgErr?.message);
          }
        }

        if (existing.sale_id) {
          const saleStatus =
            payload.decision === 'approved'
              ? 'COMPLETED'
              : payload.decision === 'rejected'
              ? 'CANCELLED'
              : 'PENDING';
          await supabaseAdmin
            .from('sales')
            .update({
              status: saleStatus,
              deal_stage: payload.decision === 'approved' ? 'UNDER_CONTRACT' : 'IN_NEGOTIATION',
            })
            .eq('id', existing.sale_id);
        }
      }
    }

    const fallbackIdx = fallbackTransactions.findIndex((item) => item.id === id);
    if (fallbackIdx >= 0) {
      fallbackTransactions[fallbackIdx] = {
        ...fallbackTransactions[fallbackIdx],
        review_status: payload.decision,
        broker_note: note,
        review_decision_reason: note,
        reviewed_by: reviewer.id,
        reviewed_at: nowIso,
      };
    }

    const updated = await this.getTransactionById(resolvedRecordId);
    if (!updated) return null;

    // Auto-notify assigned agent and client (best-effort)
    const decisionLabel =
      payload.decision === 'approved'
        ? 'Approved'
        : payload.decision === 'needs_revision'
        ? 'Revision Requested'
        : 'Rejected';

    const notificationMessage =
      payload.decision === 'approved'
        ? `Reservation for ${updated.client_name} (${updated.property_title}) has been approved by Sales Admin.`
        : `Reservation for ${updated.client_name} (${updated.property_title}) requires attention (${decisionLabel}): ${note}`;

    try {
      if (updated.agent_id) {
        await NotificationService.createNotification({
          title: `Reservation ${decisionLabel}`,
          message: notificationMessage,
          type: 'sale',
          related_record: updated.id,
          user_id: updated.agent_id,
          role: 'agent',
        });
      }
      if (updated.client_id) {
        await NotificationService.createNotification({
          title: `Reservation ${decisionLabel}`,
          message: notificationMessage,
          type: 'sale',
          related_record: updated.id,
          user_id: updated.client_id,
          role: 'client',
        });
      }
      if (isSupabaseConfigured && updated.inquiry_id) {
        const { data: inqBroker } = await supabaseAdmin
          .from('inquiries')
          .select('broker_id')
          .eq('id', updated.inquiry_id)
          .maybeSingle();
        if (inqBroker?.broker_id) {
          await NotificationService.createNotification({
            title: `Reservation ${decisionLabel}`,
            message: notificationMessage,
            type: 'sale',
            related_record: updated.inquiry_id,
            user_id: String(inqBroker.broker_id),
            role: 'broker',
          });
        }
      }
      await AuditService.recordEvent({
        eventType: `RESERVATION_${payload.decision.toUpperCase()}`,
        actorId: reviewer.id,
        actorName: reviewer.fullName || reviewer.email || 'Sales Admin',
        actorType: 'human',
        actorRole: 'sales_admin',
        inquiryId: updated.inquiry_id,
        targetType: 'reservation_kyc',
        targetId: updated.id,
        outcome: 'success',
        reason: note || `Reservation marked ${decisionLabel}`,
      });
    } catch (notifyErr: any) {
      logger.warn('[SalesAdminService] Notification/Audit side-effect skipped:', notifyErr.message);
    }

    return updated;
  }

  public static async reviewRefundRequest(
    id: string,
    reviewer: { id: string; fullName?: string; email?: string },
    payload: ReviewRefundInput
  ): Promise<ReservationTransactionRecord | null> {
    const existing = await this.getTransactionById(id);
    if (!existing) return null;
    const nowIso = new Date().toISOString();
    const note = (payload.note || '').trim();

    if (isSupabaseConfigured && existing.inquiry_id) {
      await supabaseAdmin.from('inquiry_messages').insert({
        inquiry_id: existing.inquiry_id,
        sender_id: reviewer.id,
        sender_role: 'broker',
        sender_name: reviewer.fullName || 'Sales Admin',
        content:
          payload.decision === 'approved'
            ? `Refund request approved by Sales Admin${note ? `: ${note}` : '.'}`
            : `Refund request declined by Sales Admin: ${note}`,
        attachments: [
          {
            type: 'reservation_refund_decision',
            id: `sa-refund-dec-${Date.now()}`,
            transactionId: existing.id,
            invoiceNumber: existing.invoice_number,
            refundStatus: payload.decision,
            decisionNote: note,
            name: reviewer.fullName || 'Sales Admin',
            buyerName: reviewer.id,
            submittedAt: nowIso,
          },
        ],
      });

      const decisionLabel = payload.decision === 'approved' ? 'Approved' : 'Declined';
      const msg =
        payload.decision === 'approved'
          ? `Your refund request for ${existing.property_title} has been approved by Sales Admin.`
          : `Your refund request for ${existing.property_title} was declined: ${note}`;

      try {
        if (existing.client_id) {
          await NotificationService.createNotification({
            title: `Refund Request ${decisionLabel}`,
            message: msg,
            type: 'sale',
            related_record: existing.id,
            user_id: existing.client_id,
            role: 'client',
          });
        }
        const { data: inqBroker } = await supabaseAdmin
          .from('inquiries')
          .select('broker_id')
          .eq('id', existing.inquiry_id)
          .maybeSingle();
        if (inqBroker?.broker_id) {
          await NotificationService.createNotification({
            title: `Refund Request ${decisionLabel}`,
            message: `Refund request for ${existing.client_name} (${existing.property_title}) was ${decisionLabel.toLowerCase()}.`,
            type: 'sale',
            related_record: existing.inquiry_id,
            user_id: String(inqBroker.broker_id),
            role: 'broker',
          });
        }
      } catch (err: any) {
        logger.warn('[SalesAdminService] Refund notification skipped:', err?.message);
      }
    }

    return this.getTransactionById(id);
  }

  public static async createStageTransaction(
    actor: { id: string; fullName?: string; email?: string },
    payload: CreateStageTransactionInput
  ): Promise<ReservationTransactionRecord | null> {
    const nowIso = new Date().toISOString();
    const stageLabels: Record<string, string> = {
      reservation_fee: 'Reservation Fee',
      downpayment: 'Downpayment',
      balance: 'Balance Payment',
      installment: 'Installment Payment',
    };
    const stageLabel = payload.stageLabel?.trim() || stageLabels[payload.paymentStage] || 'Payment Stage';
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    const stageTxId = `inq-tx-${payload.inquiryId}-${invoiceNumber}`;

    if (isSupabaseConfigured) {
      await supabaseAdmin.from('inquiry_messages').insert({
        inquiry_id: payload.inquiryId,
        sender_id: actor.id,
        sender_role: 'broker',
        sender_name: actor.fullName || 'Sales Admin',
        content: `Issued ${stageLabel} invoice (${invoiceNumber}) for ₱${Number(payload.amount).toLocaleString('en-PH')}.`,
        attachments: [
          {
            type: 'reservation_invoice',
            id: `stage-inv-${invoiceNumber}`,
            invoiceNumber,
            paymentStage: payload.paymentStage,
            stageLabel,
            amount: Number(payload.amount),
            instructions: payload.instructions || '',
            issuedAt: nowIso,
          },
        ],
      });
    }

    return this.getTransactionById(stageTxId);
  }

  public static async getOverviewDashboard() {
    const transactions = await this.fetchAllTransactions();
    const pending = transactions.filter((t) => t.review_status === 'pending_review');
    const approved = transactions.filter((t) => t.review_status === 'approved');
    const needsRevision = transactions.filter((t) => t.review_status === 'needs_revision');
    const rejected = transactions.filter((t) => t.review_status === 'rejected');

    const grossSalesVolume = approved.reduce((sum, t) => sum + Number(t.property_value || 0), 0);
    const monthlyTarget = 450000000;

    // Oldest pending wait time in hours
    const oldestPendingHours = pending.length
      ? Math.max(
          ...pending.map((t) =>
            Math.max(1, Math.round((Date.now() - new Date(t.submitted_at).getTime()) / 3600000))
          )
        )
      : 0;

    const velocitySeries = [
      { label: 'W1', approvedVolume: 68000000, pendingVolume: 42000000, count: 2 },
      { label: 'W2', approvedVolume: 112000000, pendingVolume: 55000000, count: 3 },
      { label: 'W3', approvedVolume: 145000000, pendingVolume: 68000000, count: 4 },
      { label: 'W4', approvedVolume: grossSalesVolume || 210000000, pendingVolume: 85500000, count: approved.length + pending.length },
    ];

    const stageBreakdown = [
      { stage: 'Pending Review', count: pending.length, total: transactions.length, color: 'coral' },
      { stage: 'Needs Revision', count: needsRevision.length, total: transactions.length, color: 'warning' },
      { stage: 'Approved', count: approved.length, total: transactions.length, color: 'success' },
      { stage: 'Rejected', count: rejected.length, total: transactions.length, color: 'neutral' },
    ];

    const recentActivity = transactions.slice(0, 5).map((t) => ({
      id: t.id,
      client_name: t.client_name,
      property_title: t.property_title,
      agent_name: t.agent_name,
      review_status: t.review_status,
      timestamp: t.reviewed_at || t.submitted_at,
      amount: t.reservation_fee_amount,
    }));

    return {
      kpis: {
        pendingReviews: pending.length,
        oldestPendingHours,
        approvedMtd: approved.length,
        approvedTrendPct: 14.2,
        grossSalesVolume,
        monthlyTarget,
        targetProgressPct: Math.min(100, Math.round((grossSalesVolume / monthlyTarget) * 100)),
        revisionAndFlaggedCount: needsRevision.length + rejected.length,
      },
      velocitySeries,
      urgentQueue: pending.slice(0, 5),
      stageBreakdown,
      recentActivity,
    };
  }

  public static async getAnalyticsScale(period: SalesAdminAnalyticsQuery['period'] = 'monthly') {
    const transactions = await this.fetchAllTransactions();
    const totalSubmitted = transactions.length;
    const approved = transactions.filter((t) => t.review_status === 'approved');
    const approvedCount = approved.length;

    const periodMultiplier =
      period === 'weekly' ? 0.35 : period === 'quarterly' ? 2.8 : period === 'yearly' ? 9.5 : 1;

    const inquiriesCount = Math.round(64 * periodMultiplier);
    const appointmentsCount = Math.round(38 * periodMultiplier);
    const reservationsSubmitted = Math.max(totalSubmitted, Math.round(totalSubmitted * periodMultiplier));
    const reservationsApproved = Math.max(approvedCount, Math.round(approvedCount * periodMultiplier));
    const completedSales = Math.max(1, Math.round(reservationsApproved * 0.78));

    const funnel = [
      { step: 'Inquiries', count: inquiriesCount, conversionPct: 100 },
      {
        step: 'Appointments',
        count: appointmentsCount,
        conversionPct: Math.round((appointmentsCount / Math.max(1, inquiriesCount)) * 100),
      },
      {
        step: 'Reservations Submitted',
        count: reservationsSubmitted,
        conversionPct: Math.round((reservationsSubmitted / Math.max(1, appointmentsCount)) * 100),
      },
      {
        step: 'Sales Admin Approved',
        count: reservationsApproved,
        conversionPct: Math.round((reservationsApproved / Math.max(1, reservationsSubmitted)) * 100),
      },
      {
        step: 'Completed Sales',
        count: completedSales,
        conversionPct: Math.round((completedSales / Math.max(1, reservationsApproved)) * 100),
      },
    ];

    // Group velocity by agent
    const byAgent = new Map<
      string,
      { agent_id: string; agent_name: string; submitted: number; approved: number; revision: number; volume: number }
    >();

    for (const t of transactions) {
      const key = t.agent_id || t.agent_name;
      const entry = byAgent.get(key) || {
        agent_id: key,
        agent_name: t.agent_name,
        submitted: 0,
        approved: 0,
        revision: 0,
        volume: 0,
      };
      entry.submitted += 1;
      if (t.review_status === 'approved') {
        entry.approved += 1;
        entry.volume += t.property_value;
      }
      if (t.review_status === 'needs_revision' || t.review_status === 'rejected') {
        entry.revision += 1;
      }
      byAgent.set(key, entry);
    }

    const agentScorecard = Array.from(byAgent.values()).map((a, idx) => ({
      ...a,
      passRatePct: a.submitted > 0 ? Math.round((a.approved / a.submitted) * 100) : 0,
      avgTurnaroundHours: 14 + idx * 6,
    }));

    const currentVolume = approved.reduce((s, t) => s + t.property_value, 0);
    const avgDealValue = approved.length > 0 ? Math.round(currentVolume / approved.length) : 85000000;
    const targetVolume = Math.round(450000000 * periodMultiplier);

    return {
      period,
      funnel,
      agentScorecard,
      defaults: {
        monthlyReservations: Math.max(4, totalSubmitted),
        approvalRatePct: totalSubmitted > 0 ? Math.round((approvedCount / totalSubmitted) * 100) : 70,
        avgDealValueMillions: Math.round(avgDealValue / 1000000),
        targetVolume,
        currentVolume,
      },
    };
  }

  public static async getReportData(filters: Partial<SalesAdminReportQuery> = {}) {
    const transactions = await this.listTransactions({
      status: filters.status,
      agentId: filters.agentId,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    });

    const reportType = filters.reportType || 'approval_log';

    if (reportType === 'pending_compliance') {
      const pending = transactions.filter(
        (t) => t.review_status === 'pending_review' || t.review_status === 'needs_revision'
      );
      return {
        reportType,
        generatedAt: new Date().toISOString(),
        summary: {
          totalRecords: pending.length,
          totalVolume: pending.reduce((s, t) => s + t.property_value, 0),
        },
        rows: pending.map((t) => ({
          id: t.id,
          client: t.client_name,
          property: t.property_title,
          agent: t.agent_name,
          status: t.review_status,
          reference: t.payment_reference_no,
          submittedAt: t.submitted_at,
          note: t.review_decision_reason || 'Awaiting Sales Admin review',
        })),
      };
    }

    if (reportType === 'agent_performance') {
      const analytics = await this.getAnalyticsScale('monthly');
      return {
        reportType,
        generatedAt: new Date().toISOString(),
        summary: {
          totalRecords: analytics.agentScorecard.length,
          totalVolume: analytics.agentScorecard.reduce((s, a) => s + a.volume, 0),
        },
        rows: analytics.agentScorecard.map((a) => ({
          agent: a.agent_name,
          submitted: a.submitted,
          approved: a.approved,
          revisionOrRejected: a.revision,
          passRatePct: `${a.passRatePct}%`,
          avgTurnaroundHours: `${a.avgTurnaroundHours}h`,
          approvedVolume: a.volume,
        })),
      };
    }

    if (reportType === 'monthly_summary') {
      const byType = new Map<string, { propertyType: string; count: number; volume: number; fees: number }>();
      for (const t of transactions) {
        const key = t.property_type || 'Residential';
        const cur = byType.get(key) || { propertyType: key, count: 0, volume: 0, fees: 0 };
        cur.count += 1;
        cur.volume += t.property_value;
        cur.fees += t.reservation_fee_amount;
        byType.set(key, cur);
      }
      const rows = Array.from(byType.values());
      return {
        reportType,
        generatedAt: new Date().toISOString(),
        summary: {
          totalRecords: transactions.length,
          totalVolume: transactions.reduce((s, t) => s + t.property_value, 0),
        },
        rows,
      };
    }

    // Default: approval_log
    return {
      reportType: 'approval_log',
      generatedAt: new Date().toISOString(),
      summary: {
        totalRecords: transactions.length,
        totalVolume: transactions.reduce((s, t) => s + t.property_value, 0),
      },
      rows: transactions.map((t) => ({
        id: t.id,
        client: t.client_name,
        property: t.property_title,
        agent: t.agent_name,
        reservationFee: t.reservation_fee_amount,
        propertyValue: t.property_value,
        status: t.review_status,
        submittedAt: t.submitted_at,
        reviewedAt: t.reviewed_at || '—',
      })),
    };
  }
}
