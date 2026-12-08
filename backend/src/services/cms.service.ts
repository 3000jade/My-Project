import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import {
  AUTO_SLUG_CONTENT_TYPES,
  type CmsContentType,
  type CmsStatus,
} from '../schemas/cms.schema';

export interface CmsContentRecord {
  id: string;
  content_type: CmsContentType;
  slug: string;
  title: string;
  summary?: string | null;
  body?: string | null;
  media_url?: string | null;
  payload: Record<string, unknown>;
  status: CmsStatus;
  sort_order: number;
  author_id?: string | null;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CmsAdminPreviewRecord extends CmsContentRecord {
  has_draft: boolean;
}

// In-memory store used only when Supabase env vars are not configured (local dev/tests)
const mockContents: CmsContentRecord[] = [
  {
    id: 'cms-banner-1',
    content_type: 'banner',
    slug: 'home-hero-primary',
    title: 'Architectural Homes Across Metro Manila',
    summary: 'Curated residences and investment lots vetted by licensed Philippine brokers.',
    body: null,
    media_url: null,
    payload: { cta_label: 'Explore Listings', cta_url: '/properties' },
    status: 'PUBLISHED',
    sort_order: 1,
    author_id: null,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cms-faq-1',
    content_type: 'faq',
    slug: 'how-to-schedule-viewing',
    title: 'How do I schedule a private property viewing?',
    summary: null,
    body: 'Open any active property listing and click Request Viewing. A licensed agent will confirm your preferred date within 24 hours.',
    media_url: null,
    payload: { category: 'Buyers' },
    status: 'PUBLISHED',
    sort_order: 1,
    author_id: null,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cms-office-1',
    content_type: 'office',
    slug: 'makati-flagship-office',
    title: 'Makati Flagship Office',
    summary: 'Private advisory headquarters serving Metro Manila luxury residences.',
    body: null,
    media_url: null,
    payload: {
      address: '123 Ayala Avenue, Makati City 1226',
      phone: '+63 2 8888 1200',
      email: 'makati@humanshelterrealty.ph',
      hours: 'Mon-Sat, 9:00 AM - 6:00 PM',
    },
    status: 'PUBLISHED',
    sort_order: 1,
    author_id: null,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cms-staff-1',
    content_type: 'staff',
    slug: 'elena-santos-principal-broker',
    title: 'Elena Santos',
    summary: 'Licensed real estate broker specializing in Makati and BGC estates.',
    body: null,
    media_url: null,
    payload: {
      department: 'Executive Advisory',
      role: 'Principal Broker',
      license_no: 'PRC #0012485',
    },
    status: 'PUBLISHED',
    sort_order: 1,
    author_id: null,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cms-partner-1',
    content_type: 'partner',
    slug: 'ayala-land-premier',
    title: 'Ayala Land Premier',
    summary: 'Accredited luxury residential developer partner.',
    body: null,
    media_url: null,
    payload: {
      partner_type: 'developer',
      website_url: 'https://www.ayalalandpremier.com',
    },
    status: 'PUBLISHED',
    sort_order: 1,
    author_id: null,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cms-award-1',
    content_type: 'award',
    slug: 'top-luxury-brokerage-2025',
    title: 'Top Luxury Brokerage Firm',
    summary: 'Recognized for premier residential advisory across Metro Manila.',
    body: null,
    media_url: null,
    payload: {
      year: '2025',
      organization: 'Philippine Property Excellence Awards',
      featured: true,
    },
    status: 'PUBLISHED',
    sort_order: 1,
    author_id: null,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const AUTO_SLUG_SET = new Set<string>(AUTO_SLUG_CONTENT_TYPES);
const DUPLICATE_SLUG_ERROR = 'That web address is already in use. Please choose another.';
let mockIdSequence = 0;

/**
 * Converts a title or raw slug input into a URL-safe slug, with a timestamp fallback for short inputs.
 */
export function slugifyTitle(raw: string): string {
  const normalized = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
    .replace(/-+$/g, '');
  return normalized.length >= 2 ? normalized : `item-${Date.now().toString(36)}`;
}

function randomSlugSuffix(): string {
  return Math.random().toString(36).slice(2, 6).padEnd(4, '0');
}

// Strip PostgREST .or() syntax characters so user search text cannot break filter parsing
function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[,().]/g, ' ').trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function applyDraftToRecord(
  item: CmsContentRecord,
  draft: Record<string, unknown>
): Pick<CmsContentRecord, 'title' | 'summary' | 'body' | 'media_url' | 'payload'> {
  const { draft: _removed, ...basePayload } = item.payload || {};
  const draftPayload = isPlainObject(draft.payload) ? draft.payload : {};

  return {
    title: typeof draft.title === 'string' ? draft.title : item.title,
    summary: draft.summary !== undefined ? (draft.summary as string | null) : item.summary,
    body: draft.body !== undefined ? (draft.body as string | null) : item.body,
    media_url: draft.media_url !== undefined ? (draft.media_url as string | null) : item.media_url,
    payload: {
      ...basePayload,
      ...draftPayload,
    },
  };
}

function isMissingTableError(error: { code?: string; message?: string }): boolean {
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|schema cache/i.test(error.message || '')
  );
}

export class CmsService {
  /**
   * Checks whether a banner is active at the given timestamp based on optional starts_at / ends_at.
   */
  public static isBannerActiveNow(
    item: Pick<CmsContentRecord, 'content_type' | 'payload'>,
    now = new Date()
  ): boolean {
    if (item.content_type !== 'banner') return true;

    const payload = item.payload;
    if (!payload) return true;

    if (typeof payload.starts_at === 'string' && payload.starts_at.trim()) {
      const startsAt = new Date(payload.starts_at);
      if (!Number.isNaN(startsAt.getTime()) && now < startsAt) {
        return false;
      }
    }

    if (typeof payload.ends_at === 'string' && payload.ends_at.trim()) {
      const endsAt = new Date(payload.ends_at);
      if (!Number.isNaN(endsAt.getTime()) && now > endsAt) {
        return false;
      }
    }

    return true;
  }

  /**
   * Strips private admin-only fields (CRM webhook URLs/secrets, staged drafts) before public responses.
   */
  public static sanitizePublicRecord(record: CmsContentRecord): CmsContentRecord {
    const rawPayload =
      record.payload && typeof record.payload === 'object' ? record.payload : {};
    const {
      crm_webhook_url: _webhookUrl,
      crm_webhook_secret: _webhookSecret,
      draft: _draft,
      ...publicPayload
    } = rawPayload;

    return {
      ...record,
      payload: publicPayload,
    };
  }

  /**
   * Server-side only: reads published lead routing settings for a CMS landing page.
   */
  public static async getPublishedLeadRouting(
    pageKey: string
  ): Promise<{ assignedAgentId?: string; crmWebhookUrl?: string } | null> {
    const normalizedKey = (pageKey || '').trim().toLowerCase();
    if (!normalizedKey) return null;
    const slug = `${normalizedKey}-lead-routing`;

    let record: CmsContentRecord | null = null;
    if (!isSupabaseConfigured) {
      record =
        mockContents.find(
          (item) =>
            item.content_type === 'page' &&
            item.slug === slug &&
            item.status === 'PUBLISHED'
        ) || null;
    } else {
      const { data, error } = await supabaseAdmin
        .from('cms_contents')
        .select('*')
        .eq('content_type', 'page')
        .eq('slug', slug)
        .eq('status', 'PUBLISHED')
        .maybeSingle();

      if (error) {
        if (isMissingTableError(error)) return null;
        throw new Error(error.message);
      }
      record = (data as CmsContentRecord) || null;
    }

    if (!record) return null;
    const payload = record.payload || {};
    const assignedAgentId =
      typeof payload.assigned_agent_id === 'string' && payload.assigned_agent_id.trim()
        ? payload.assigned_agent_id.trim()
        : undefined;
    const crmWebhookUrl =
      typeof payload.crm_webhook_url === 'string' && payload.crm_webhook_url.trim()
        ? payload.crm_webhook_url.trim()
        : undefined;

    return { assignedAgentId, crmWebhookUrl };
  }

  /**
   * Public: list PUBLISHED content items by type
   */
  public static async listPublicContents(type: CmsContentType): Promise<CmsContentRecord[]> {
    let items: CmsContentRecord[];

    if (!isSupabaseConfigured) {
      items = mockContents
        .filter((item) => item.content_type === type && item.status === 'PUBLISHED')
        .sort((a, b) => a.sort_order - b.sort_order);
    } else {
      const { data, error } = await supabaseAdmin
        .from('cms_contents')
        .select('*')
        .eq('content_type', type)
        .eq('status', 'PUBLISHED')
        .order('sort_order', { ascending: true })
        .order('published_at', { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          return [];
        }
        throw new Error(error.message);
      }
      items = (data || []) as CmsContentRecord[];
    }

    const filtered =
      type === 'banner' ? items.filter((item) => CmsService.isBannerActiveNow(item)) : items;
    return filtered.map((item) => CmsService.sanitizePublicRecord(item));
  }

  /**
   * Public: fetch one PUBLISHED content item by type + slug
   */
  public static async getPublicContentBySlug(
    type: CmsContentType,
    slug: string
  ): Promise<CmsContentRecord | null> {
    let record: CmsContentRecord | null = null;
    if (!isSupabaseConfigured) {
      record =
        mockContents.find(
          (item) => item.content_type === type && item.slug === slug && item.status === 'PUBLISHED'
        ) || null;
    } else {
      const { data, error } = await supabaseAdmin
        .from('cms_contents')
        .select('*')
        .eq('content_type', type)
        .eq('slug', slug)
        .eq('status', 'PUBLISHED')
        .maybeSingle();

      if (error) throw new Error(error.message);
      record = (data as CmsContentRecord) || null;
    }

    return record ? CmsService.sanitizePublicRecord(record) : null;
  }

  /**
   * Admin: list all contents across statuses
   */
  public static async listAdminContents(filters: {
    type?: CmsContentType;
    status?: CmsStatus;
    search?: string;
  }): Promise<CmsContentRecord[]> {
    if (!isSupabaseConfigured) {
      return mockContents.filter((item) => {
        if (filters.type && item.content_type !== filters.type) return false;
        if (filters.status && item.status !== filters.status) return false;
        if (filters.search) {
          const q = filters.search.toLowerCase();
          return item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q);
        }
        return true;
      });
    }

    let query = supabaseAdmin
      .from('cms_contents')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('updated_at', { ascending: false });

    if (filters.type) query = query.eq('content_type', filters.type);
    if (filters.status) query = query.eq('status', filters.status);
    if (filters.search) {
      const safeSearch = sanitizeSearchTerm(filters.search);
      if (safeSearch) {
        query = query.or(`title.ilike.%${safeSearch}%,slug.ilike.%${safeSearch}%`);
      }
    }

    const { data, error } = await query;
    if (error) {
      if (
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        /does not exist|schema cache/i.test(error.message || '')
      ) {
        return [];
      }
      throw new Error(error.message);
    }
    return (data || []) as CmsContentRecord[];
  }

  /**
   * Admin: create content item
   */
  public static async createContent(
    authorId: string,
    input: Partial<CmsContentRecord>
  ): Promise<CmsContentRecord> {
    const now = new Date().toISOString();
    const publishedAt = input.status === 'PUBLISHED' ? now : null;
    const isAutoSlug = AUTO_SLUG_SET.has(String(input.content_type));
    let resolvedSlug = input.slug?.trim()
      ? slugifyTitle(input.slug)
      : slugifyTitle(input.title || 'item');

    if (!isSupabaseConfigured) {
      const hasCollision = (candidateSlug: string) =>
        mockContents.some(
          (item) =>
            item.content_type === input.content_type &&
            item.slug === candidateSlug &&
            item.status !== 'ARCHIVED'
        );

      if (hasCollision(resolvedSlug)) {
        if (!isAutoSlug) {
          throw new Error(DUPLICATE_SLUG_ERROR);
        }
        const baseSlug = resolvedSlug;
        do {
          resolvedSlug = `${baseSlug}-${randomSlugSuffix()}`;
        } while (hasCollision(resolvedSlug));
      }

      mockIdSequence += 1;
      const record: CmsContentRecord = {
        id: `cms-${Date.now()}-${mockIdSequence}`,
        content_type: input.content_type as CmsContentType,
        slug: resolvedSlug,
        title: input.title!,
        summary: input.summary ?? null,
        body: input.body ?? null,
        media_url: input.media_url ?? null,
        payload: input.payload || {},
        status: (input.status as CmsStatus) || 'DRAFT',
        sort_order: input.sort_order ?? 0,
        author_id: authorId,
        published_at: publishedAt,
        created_at: now,
        updated_at: now,
      };
      mockContents.unshift(record);
      return record;
    }

    const insertPayload = {
      ...input,
      slug: resolvedSlug,
      author_id: authorId,
      published_at: publishedAt,
    };

    const { data, error } = await supabaseAdmin
      .from('cms_contents')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        if (isAutoSlug) {
          const retrySlug = `${resolvedSlug}-${randomSlugSuffix()}`;
          const retryResult = await supabaseAdmin
            .from('cms_contents')
            .insert({ ...insertPayload, slug: retrySlug })
            .select('*')
            .single();

          if (!retryResult.error) {
            return retryResult.data as CmsContentRecord;
          }
          if (retryResult.error.code === '23505') {
            throw new Error(DUPLICATE_SLUG_ERROR);
          }
          throw new Error(retryResult.error.message);
        }
        throw new Error(DUPLICATE_SLUG_ERROR);
      }
      throw new Error(error.message);
    }
    return data as CmsContentRecord;
  }

  /**
   * Admin: update content item
   */
  public static async updateContent(
    id: string,
    input: Partial<CmsContentRecord>
  ): Promise<CmsContentRecord> {
    const updates: Record<string, unknown> = { ...input };
    if (input.status === 'PUBLISHED') {
      updates.published_at = new Date().toISOString();
    }

    if (!isSupabaseConfigured) {
      const idx = mockContents.findIndex((item) => item.id === id);
      if (idx === -1) throw new Error('Content item not found.');

      const existing = mockContents[idx];
      const nextSlug =
        typeof input.slug === 'string' && input.slug.trim() ? input.slug.trim() : existing.slug;
      const nextType = (input.content_type as CmsContentType | undefined) || existing.content_type;
      const nextStatus = (input.status as CmsStatus | undefined) || existing.status;

      if (
        nextStatus !== 'ARCHIVED' &&
        (input.slug !== undefined || input.status !== undefined || input.content_type !== undefined) &&
        mockContents.some(
          (item) =>
            item.id !== id &&
            item.content_type === nextType &&
            item.slug === nextSlug &&
            item.status !== 'ARCHIVED'
        )
      ) {
        throw new Error(DUPLICATE_SLUG_ERROR);
      }

      mockContents[idx] = {
        ...existing,
        ...updates,
        updated_at: new Date().toISOString(),
      } as CmsContentRecord;
      return mockContents[idx];
    }

    const { data, error } = await supabaseAdmin
      .from('cms_contents')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error(DUPLICATE_SLUG_ERROR);
      }
      throw new Error(error.message);
    }
    return data as CmsContentRecord;
  }

  private static async getContentById(id: string): Promise<CmsContentRecord> {
    if (!isSupabaseConfigured) {
      const existing = mockContents.find((item) => item.id === id);
      if (!existing) throw new Error('Content item not found.');
      return existing;
    }

    const { data, error } = await supabaseAdmin
      .from('cms_contents')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) throw new Error('Content item not found.');
    return data as CmsContentRecord;
  }

  /**
   * Admin: list non-archived items by type with any payload.draft overlaid for live preview
   */
  public static async listAdminPreviewContents(
    type: CmsContentType
  ): Promise<CmsAdminPreviewRecord[]> {
    let items: CmsContentRecord[];

    if (!isSupabaseConfigured) {
      items = mockContents
        .filter((item) => item.content_type === type && item.status !== 'ARCHIVED')
        .sort((a, b) => a.sort_order - b.sort_order);
    } else {
      const { data, error } = await supabaseAdmin
        .from('cms_contents')
        .select('*')
        .eq('content_type', type)
        .neq('status', 'ARCHIVED')
        .order('sort_order', { ascending: true })
        .order('updated_at', { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          return [];
        }
        throw new Error(error.message);
      }
      items = (data || []) as CmsContentRecord[];
    }

    return items.map((item) => {
      const rawDraft = item.payload?.draft;
      if (isPlainObject(rawDraft)) {
        const overlaid = applyDraftToRecord(item, rawDraft);
        return {
          ...item,
          ...overlaid,
          has_draft: true,
        };
      }

      return {
        ...item,
        has_draft: false,
      };
    });
  }

  /**
   * Admin: promote any staged payload.draft to live fields and publish the content item
   */
  public static async publishContent(id: string): Promise<CmsContentRecord> {
    const existing = await CmsService.getContentById(id);
    const rawDraft = existing.payload?.draft;

    if (isPlainObject(rawDraft)) {
      const overlaid = applyDraftToRecord(existing, rawDraft);
      return CmsService.updateContent(id, {
        ...overlaid,
        status: 'PUBLISHED',
      });
    }

    return CmsService.updateContent(id, {
      status: 'PUBLISHED',
    });
  }

  /**
   * Admin: remove staged payload.draft without altering published fields or status
   */
  public static async discardDraft(id: string): Promise<CmsContentRecord> {
    const existing = await CmsService.getContentById(id);
    const { draft: _removed, ...cleanPayload } = existing.payload || {};

    return CmsService.updateContent(id, {
      payload: cleanPayload,
    });
  }

  /**
   * Admin: delete content item
   */
  public static async deleteContent(id: string): Promise<void> {
    if (!isSupabaseConfigured) {
      const idx = mockContents.findIndex((item) => item.id === id);
      if (idx !== -1) mockContents.splice(idx, 1);
      return;
    }

    const { error } = await supabaseAdmin.from('cms_contents').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}
