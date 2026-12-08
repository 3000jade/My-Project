import { z } from 'zod';
import { isSafeCrmWebhookUrl } from '../services/crmWebhook.service';

export const cmsContentTypeEnum = z.enum([
  'banner',
  'page',
  'office',
  'staff',
  'partner',
  'award',
  'article',
  'faq',
]);

export const AUTO_SLUG_CONTENT_TYPES = [
  'banner',
  'office',
  'staff',
  'partner',
  'award',
  'faq',
] as const;

export const cmsStatusEnum = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_REQUIRED_TYPES = new Set<string>(['page', 'article']);

/**
 * Validates that a CMS media URL is empty, a trusted internal path, or an http(s) URL.
 */
export function isSafeMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/api/drive/media/') || trimmed.startsWith('/images/')) {
    return !/\s/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function hasNonEmptyString(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasNonEmptyYear(value: unknown): boolean {
  if (hasNonEmptyString(value)) return true;
  return typeof value === 'number' && Number.isFinite(value);
}

const BANNER_PLACEMENTS = new Set(['top_bar', 'hero', 'mid_page']);
const BANNER_THEMES = new Set(['teal', 'slate', 'coral']);
const BANNER_TARGET_PAGES = new Set(['all', 'home', 'properties', 'about', 'contact', 'guides']);

function parseValidIsoDate(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function validatePayloadEnums(
  payload: Record<string, unknown> | undefined,
  ctx: z.RefinementCtx
): void {
  if (!payload) return;

  if (
    payload.partner_type !== undefined &&
    payload.partner_type !== 'developer' &&
    payload.partner_type !== 'bank'
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'partner_type'],
      message: "Partner type must be 'developer' or 'bank'.",
    });
  }

  if (
    payload.media_type !== undefined &&
    payload.media_type !== 'image' &&
    payload.media_type !== 'video'
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'media_type'],
      message: "Media type must be 'image' or 'video'.",
    });
  }

  if (
    payload.placement !== undefined &&
    (typeof payload.placement !== 'string' || !BANNER_PLACEMENTS.has(payload.placement))
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'placement'],
      message: "Banner placement must be 'top_bar', 'hero', or 'mid_page'.",
    });
  }

  if (
    payload.theme !== undefined &&
    (typeof payload.theme !== 'string' || !BANNER_THEMES.has(payload.theme))
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'theme'],
      message: "Banner theme must be 'teal', 'slate', or 'coral'.",
    });
  }

  if (payload.target_pages !== undefined) {
    const isValidTargetPages =
      Array.isArray(payload.target_pages) &&
      payload.target_pages.every(
        (page) => typeof page === 'string' && BANNER_TARGET_PAGES.has(page)
      );
    if (!isValidTargetPages) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'target_pages'],
        message:
          "Target pages must be an array of 'all', 'home', 'properties', 'about', 'contact', or 'guides'.",
      });
    }
  }

  const hasStartsAt = payload.starts_at !== undefined && payload.starts_at !== null && payload.starts_at !== '';
  const hasEndsAt = payload.ends_at !== undefined && payload.ends_at !== null && payload.ends_at !== '';
  const startsAtMs = hasStartsAt ? parseValidIsoDate(payload.starts_at) : null;
  const endsAtMs = hasEndsAt ? parseValidIsoDate(payload.ends_at) : null;

  if (hasStartsAt && startsAtMs === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'starts_at'],
      message: 'Start date must be a valid ISO date.',
    });
  }

  if (hasEndsAt && endsAtMs === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'ends_at'],
      message: 'End date must be a valid ISO date.',
    });
  }

  if (startsAtMs !== null && endsAtMs !== null && endsAtMs <= startsAtMs) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'ends_at'],
      message: 'End date must be strictly later than start date.',
    });
  }

  if (payload.crm_webhook_url !== undefined && payload.crm_webhook_url !== null) {
    if (
      typeof payload.crm_webhook_url !== 'string' ||
      !isSafeCrmWebhookUrl(payload.crm_webhook_url)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'crm_webhook_url'],
        message: 'CRM webhook URL must be a valid public https:// URL.',
      });
    }
  }

  const numericBounds: Array<[string, number, number, string]> = [
    ['downpayment_percent', 0, 100, 'Downpayment percentage must be between 0 and 100.'],
    ['dp_months', 0, 120, 'Downpayment stretch months must be between 0 and 120.'],
    ['loan_years', 1, 30, 'Loan term years must be between 1 and 30.'],
    ['interest_rate', 0, 30, 'Interest rate must be between 0 and 30.'],
    ['reservation_fee', 0, 100_000_000, 'Reservation fee must be 0 or greater.'],
  ];

  for (const [key, min, max, message] of numericBounds) {
    const raw = payload[key];
    if (raw !== undefined && raw !== null && raw !== '') {
      const num = Number(raw);
      if (!Number.isFinite(num) || num < min || num > max) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', key],
          message,
        });
      }
    }
  }

  // Also validate staged draft payloads so unsafe webhook URLs cannot bypass validation via draft saves
  const stagedDraft = payload.draft as Record<string, unknown> | undefined;
  if (stagedDraft && typeof stagedDraft === 'object' && stagedDraft.payload && typeof stagedDraft.payload === 'object') {
    validatePayloadEnums(stagedDraft.payload as Record<string, unknown>, ctx);
  }
}

const slugFieldSchema = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .pipe(
    z
      .string()
      .min(2, 'Slug must be at least 2 characters.')
      .max(120, 'Slug cannot exceed 120 characters.')
      .regex(slugRegex, 'Slug must use lowercase letters, numbers, and hyphens only.')
      .optional()
  )
  .optional()
  .nullable();

const mediaUrlFieldSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(isSafeMediaUrl, {
    message: 'Media URL must be a valid http(s) URL, /api/drive/media/..., or /images/... path.',
  })
  .transform((val) => (val === '' ? null : val))
  .optional()
  .nullable();

const baseCmsContentSchema = z.object({
  content_type: cmsContentTypeEnum,
  slug: slugFieldSchema,
  title: z.string().trim().min(2, 'Title is required.').max(200),
  summary: z.string().trim().max(500).optional().nullable(),
  body: z.string().optional().nullable(),
  media_url: mediaUrlFieldSchema,
  payload: z.record(z.string(), z.unknown()).optional(),
  status: cmsStatusEnum.optional(),
  sort_order: z.coerce.number().int().min(0).max(9999).optional(),
});

export const createCmsContentSchema = baseCmsContentSchema
  .extend({
    payload: z.record(z.string(), z.unknown()).optional().default({}),
    status: cmsStatusEnum.optional().default('DRAFT'),
    sort_order: z.coerce.number().int().min(0).max(9999).optional().default(0),
  })
  .superRefine((data, ctx) => {
    const payload = data.payload ?? {};

    if (SLUG_REQUIRED_TYPES.has(data.content_type) && !hasNonEmptyString(data.slug)) {
      ctx.addIssue({
        code: 'custom',
        path: ['slug'],
        message: 'Slug is required for page and article content.',
      });
    }

    if (data.content_type === 'staff') {
      if (!hasNonEmptyString(payload.department)) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'department'],
          message: 'Department is required for staff profiles.',
        });
      }
      if (!hasNonEmptyString(payload.role)) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'role'],
          message: 'Role is required for staff profiles.',
        });
      }
    }

    if (data.content_type === 'office' && !hasNonEmptyString(payload.address)) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'address'],
        message: 'Address is required for office branches.',
      });
    }

    if (
      data.content_type === 'partner' &&
      payload.partner_type !== 'developer' &&
      payload.partner_type !== 'bank'
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'partner_type'],
        message: "Partner type is required and must be 'developer' or 'bank'.",
      });
    }

    if (data.content_type === 'award') {
      if (!hasNonEmptyYear(payload.year)) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'year'],
          message: 'Year is required for awards.',
        });
      }
      if (!hasNonEmptyString(payload.organization)) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'organization'],
          message: 'Organization is required for awards.',
        });
      }
    }

    validatePayloadEnums(payload, ctx);
  });

export const updateCmsContentSchema = baseCmsContentSchema
  .partial()
  .superRefine((data, ctx) => {
    validatePayloadEnums(data.payload, ctx);
  });

export const queryCmsContentSchema = z.object({
  type: cmsContentTypeEnum.optional(),
  status: cmsStatusEnum.optional(),
  search: z.string().trim().max(100).optional(),
});

export type CmsContentType = z.infer<typeof cmsContentTypeEnum>;
export type CmsStatus = z.infer<typeof cmsStatusEnum>;
