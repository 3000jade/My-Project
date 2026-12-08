import logger from '../utils/logger';

export interface CrmLeadPayload {
  id?: string;
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  propertyTitle?: string | null;
  propertyPrice?: string | number | null;
  assignedAgentId?: string | null;
  source?: string | null;
  createdAt?: string;
}

const PRIVATE_IPV4_REGEX =
  /^(127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.)/;

/**
 * Validates that an external CRM webhook URL is empty or a safe public HTTPS endpoint.
 * Blocks http:, localhost, loopback, and private network IP ranges to prevent SSRF.
 */
export function isSafeCrmWebhookUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;

    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !hostname ||
      hostname === 'localhost' ||
      hostname === '::1' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.startsWith('fe80:') ||
      hostname.startsWith('fc') ||
      hostname.startsWith('fd')
    ) {
      return false;
    }

    if (PRIVATE_IPV4_REGEX.test(hostname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export class CrmWebhookService {
  /**
   * Asynchronously forwards a sanitized lead payload to an external CRM webhook.
   * Uses a 5-second timeout and never throws so buyer inquiry submissions are never blocked.
   */
  public static async forwardLead(
    webhookUrl: string,
    lead: CrmLeadPayload
  ): Promise<boolean> {
    const trimmed = (webhookUrl || '').trim();
    if (!trimmed || !isSafeCrmWebhookUrl(trimmed)) {
      logger.warn('[CrmWebhookService] Skipped unsafe or empty CRM webhook URL.');
      return false;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(trimmed, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'HumanShelterRealty-CMS/1.0',
        },
        body: JSON.stringify({
          event: 'lead.created',
          lead: {
            id: lead.id ?? null,
            name: lead.name,
            email: lead.email,
            phone: lead.phone ?? null,
            message: lead.message,
            propertyTitle: lead.propertyTitle ?? null,
            propertyPrice: lead.propertyPrice ?? null,
            assignedAgentId: lead.assignedAgentId ?? null,
            source: lead.source ?? 'cms_landing',
            createdAt: lead.createdAt ?? new Date().toISOString(),
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        logger.warn(`[CrmWebhookService] CRM webhook responded with HTTP ${response.status}`);
        return false;
      }

      return true;
    } catch (err: any) {
      logger.warn('[CrmWebhookService] CRM webhook delivery failed:', err?.message || err);
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }
}
