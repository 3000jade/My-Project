import nodemailer from 'nodemailer';
import { google } from 'googleapis';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { config } from '../config';
import logger from '../utils/logger';
import {
  buildInquiryEmailHtml,
  buildTourConfirmationEmailHtml,
  buildAgentInvitationEmailHtml,
  buildAdminCreatedAccountEmailHtml,
  buildAgentVerificationStatusEmailHtml,
  buildPropertyAssignmentEmailHtml,
  buildAssignmentAcceptedEmailHtml,
  buildAssignmentDeclinedEmailHtml,
  buildShareListingEmailHtml,
  buildPasswordResetEmailHtml,
  InquiryEmailData,
  TourConfirmationEmailData,
  AgentInvitationEmailData,
  AgentVerificationStatusEmailData,
  PropertyAssignmentEmailData,
  AssignmentAcceptedEmailData,
  AssignmentDeclinedEmailData,
  ShareListingEmailData,
} from '../templates/emailTemplates';

export class GmailService {
  /**
   * Returns true if Google Mail API (OAuth2 Refresh Token or Service Account JWT) is configured.
   */
  public static isGoogleApiConfigured(): boolean {
    return Boolean(this.getGmailClient());
  }

  /**
   * Returns true if Google Cloud OAuth2 or App Password email sending is configured.
   */
  public static isConfigured(): boolean {
    const { gmailUserEmail, gmailAppPassword, gmailRefreshToken, googleClientId, googleClientSecret } =
      config.integrations;
    const hasOAuth2 = Boolean(gmailUserEmail && gmailRefreshToken && googleClientId && googleClientSecret);
    const hasAppPassword = Boolean(gmailUserEmail && gmailAppPassword);
    return hasOAuth2 || hasAppPassword || this.isGoogleApiConfigured();
  }

  /**
   * Primary Email Transporter via Nodemailer (Google Cloud OAuth2 or App Password SMTP)
   */
  private static getSmtpTransporter() {
    const { gmailUserEmail, gmailAppPassword, gmailRefreshToken, googleClientId, googleClientSecret } =
      config.integrations;

    if (gmailUserEmail && gmailRefreshToken && googleClientId && googleClientSecret) {
      return nodemailer.createTransport({
        service: 'gmail',
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 8000,
        auth: {
          type: 'OAuth2',
          user: gmailUserEmail,
          clientId: googleClientId,
          clientSecret: googleClientSecret,
          refreshToken: gmailRefreshToken,
        },
      });
    }

    if (gmailUserEmail && gmailAppPassword) {
      return nodemailer.createTransport({
        service: 'gmail',
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 8000,
        auth: {
          user: gmailUserEmail,
          pass: gmailAppPassword,
        },
      });
    }

    return null;
  }

  /**
   * Google API Client (OAuth2 Refresh Token or Service Account JWT)
   */
  private static getGmailClient() {
    // 1. Official Google Mail API via OAuth2 Refresh Token
    if (
      config.integrations.gmailRefreshToken &&
      config.integrations.googleClientId &&
      config.integrations.googleClientSecret
    ) {
      const oauth2Client = new google.auth.OAuth2(
        config.integrations.googleClientId,
        config.integrations.googleClientSecret
      );
      oauth2Client.setCredentials({
        refresh_token: config.integrations.gmailRefreshToken,
      });
      return google.gmail({ version: 'v1', auth: oauth2Client });
    }

    // 2. Google Mail API via Service Account JWT (Domain-Wide Delegation — Workspace domains only)
    const senderEmail = (config.integrations.gmailUserEmail || '').toLowerCase();
    const isPersonalGmail = !senderEmail || senderEmail.endsWith('@gmail.com') || senderEmail.endsWith('@googlemail.com');
    if (
      !isPersonalGmail &&
      config.integrations.googleDriveServiceAccountEmail &&
      config.integrations.googleDrivePrivateKey
    ) {
      const auth = new google.auth.JWT({
        email: config.integrations.googleDriveServiceAccountEmail,
        key: config.integrations.googleDrivePrivateKey,
        scopes: ['https://www.googleapis.com/auth/gmail.send'],
        subject: config.integrations.gmailUserEmail,
      });

      return google.gmail({ version: 'v1', auth });
    }

    return null;
  }

  private static getBrandLogoAttachment(): {
    cid: string;
    filename: string;
    contentType: string;
    content: Buffer;
  } | null {
    // shortcut: reads logo from frontend/public; move to backend/assets if backend is ever deployed standalone
    const logoPath = path.resolve(__dirname, '../../../frontend/public/images/human-shelter-logo.webp');
    try {
      if (!fs.existsSync(logoPath)) return null;
      return {
        cid: 'human-shelter-logo',
        filename: 'human-shelter-logo.webp',
        contentType: 'image/webp',
        content: fs.readFileSync(logoPath),
      };
    } catch {
      return null;
    }
  }

  /**
   * Helper to format an RFC 2822 compliant email and encode it as URL-safe base64
   */
  private static createMimeMessage(
    to: string,
    from: string,
    subject: string,
    html: string,
    inlineAttachment?: { cid: string; filename: string; contentType: string; content: Buffer } | null
  ): string {
    const altBoundary = `__hsr_alt_${Date.now()}__`;
    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf-8').toString('base64')}?=`;
    const base64Html = Buffer.from(html, 'utf-8').toString('base64');
    const base64Text = Buffer.from('Please view this invitation in an HTML-compatible email client.', 'utf-8').toString('base64');

    const safeFrom = String(from || '').replace(/[\r\n]+/g, ' ').trim();
    const safeTo = String(to || '').replace(/[\r\n]+/g, ' ').trim();
    const messageDomain = safeFrom.match(/@([^>\s]+)/)?.[1] || 'gmail.com';
    const messageId = `<${Date.now()}.${crypto.randomBytes(8).toString('hex')}@${messageDomain}>`;

    const altBody = [
      `--${altBoundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      base64Text,
      '',
      `--${altBoundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      base64Html,
      '',
      `--${altBoundary}--`,
    ];

    const headers = [
      `From: ${safeFrom}`,
      `To: ${safeTo}`,
      `Subject: ${encodedSubject}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: ${messageId}`,
      'MIME-Version: 1.0',
    ];

    let messageParts: string[];
    if (inlineAttachment) {
      const relBoundary = `__hsr_rel_${Date.now()}__`;
      messageParts = [
        ...headers,
        `Content-Type: multipart/related; boundary="${relBoundary}"`,
        '',
        `--${relBoundary}`,
        `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
        '',
        ...altBody,
        '',
        `--${relBoundary}`,
        `Content-Type: ${inlineAttachment.contentType}; name="${inlineAttachment.filename}"`,
        'Content-Transfer-Encoding: base64',
        `Content-ID: <${inlineAttachment.cid}>`,
        `Content-Disposition: inline; filename="${inlineAttachment.filename}"`,
        '',
        inlineAttachment.content.toString('base64'),
        '',
        `--${relBoundary}--`,
      ];
    } else {
      messageParts = [
        ...headers,
        `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
        '',
        ...altBody,
      ];
    }

    const message = messageParts.join('\r\n');
    return Buffer.from(message, 'utf-8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  /**
   * Internal dispatcher: sends via Google Mail API first, then SMTP fallback
   */
  private static async dispatchEmail(
    to: string,
    fromEmail: string,
    fromName: string,
    subject: string,
    html: string,
    inlineAttachment?: { cid: string; filename: string; contentType: string; content: Buffer } | null,
    options?: { googleApiOnly?: boolean }
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const fromHeader = fromName ? `"${fromName}" <${fromEmail}>` : fromEmail;
    let lastError: string | undefined;

    // 1. Primary: Google Mail API over HTTPS (fast, never blocked by SMTP port firewalls, uses Google Cloud OAuth2)
    const gmail = this.getGmailClient();
    if (gmail) {
      try {
        const raw = this.createMimeMessage(to, fromHeader, subject, html, inlineAttachment);
        const res = await gmail.users.messages.send({
          userId: 'me',
          requestBody: { raw },
        });
        logger.info(`[GmailService] Email delivered to ${to} via Google Mail API (ID: ${res.data.id})`);
        return { success: true, messageId: res.data.id || undefined };
      } catch (err: any) {
        lastError = err.message;
        logger.error('[GmailService] Google Mail API delivery failed:', err.message);
      }
    }

    if (options?.googleApiOnly) {
      return {
        success: false,
        error: lastError || 'Google Mail API is not configured.',
      };
    }

    // 2. Fallback: Nodemailer SMTP (Google Cloud OAuth2 or App Password, with short timeouts)
    const smtp = this.getSmtpTransporter();
    if (smtp) {
      try {
        const info = await smtp.sendMail({
          from: fromHeader,
          to,
          subject,
          html,
          attachments: inlineAttachment
            ? [
                {
                  filename: inlineAttachment.filename,
                  content: inlineAttachment.content,
                  contentType: inlineAttachment.contentType,
                  cid: inlineAttachment.cid,
                },
              ]
            : undefined,
        });
        logger.info(`[GmailService] Email delivered to ${to} via Nodemailer (ID: ${info.messageId})`);
        return { success: true, messageId: info.messageId };
      } catch (err: any) {
        lastError = err.message;
        logger.error('[GmailService] Nodemailer delivery failed:', err.message);
      }
    }

    logger.warn(
      `[GmailService] Email not delivered to ${to} (GMAIL_REFRESH_TOKEN missing/expired and GMAIL_APP_PASSWORD not set).`
    );

    return { success: false, error: lastError };
  }

  /**
   * Send 6-digit registration verification OTP email via Google Mail API
   */
  public static async sendRegistrationOtpEmail(
    to: string,
    otp: string
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const safeOtp = String(otp).replace(/[^0-9]/g, '');
    const subject = `${safeOtp} is your Human Shelter Realty verification code`;
    const fromName = 'Human Shelter Realty';
    const fromEmail = config.integrations.gmailUserEmail || 'noreply@humanshelterrealty.com';
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; color: #1E293B; background: #FFFFFF;">
        <h2 style="margin: 0 0 12px; font-size: 22px; color: #0F766E;">Verify your email</h2>
        <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.5; color: #475569;">
          Enter this 6-digit code to finish creating your Human Shelter Realty account:
        </p>
        <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; text-align: center; padding: 20px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; color: #0F172A; margin-bottom: 24px;">
          ${safeOtp}
        </div>
        <p style="margin: 0; font-size: 13px; color: #64748B; line-height: 1.5;">
          This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    `;

    return this.dispatchEmail(to, fromEmail, fromName, subject, html, undefined, { googleApiOnly: true });
  }

  /**
   * Send branded password reset email via Google Mail API
   */
  public static async sendPasswordResetEmail(data: {
    to: string;
    recipientName?: string;
    resetUrl: string;
    expiresInMinutes?: number;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const inlineLogo = this.getBrandLogoAttachment();
    const subject = 'Reset your Human Shelter Realty password';
    const fromName = 'Human Shelter Realty';
    const fromEmail = config.integrations.gmailUserEmail || 'noreply@humanshelterrealty.com';
    const html = buildPasswordResetEmailHtml({
      recipientName: data.recipientName,
      resetUrl: data.resetUrl,
      expiresInMinutes: data.expiresInMinutes ?? 60,
      hasInlineLogo: Boolean(inlineLogo),
    });

    return this.dispatchEmail(data.to, fromEmail, fromName, subject, html, inlineLogo, {
      googleApiOnly: true,
    });
  }

  /**
   * Send new inquiry lead notification to agent and platform
   */
  public static async sendInquiryNotification(data: InquiryEmailData): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const subject = `[New Inquiry] ${data.propertyTitle} - ${data.clientName}`;
    const html = buildInquiryEmailHtml(data);
    const fromName = 'Human Shelter Realty Concierge';
    const fromEmail = config.integrations.gmailUserEmail || 'concierge@cpkerby.luxury';

    return this.dispatchEmail(data.agentEmail, fromEmail, fromName, subject, html);
  }

  /**
   * Send private showing confirmation email to client
   */
  public static async sendTourConfirmation(data: TourConfirmationEmailData): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const subject = `Private Tour Confirmed: ${data.propertyTitle}`;
    const html = buildTourConfirmationEmailHtml(data);
    const fromName = 'Human Shelter Realty Concierge';
    const fromEmail = config.integrations.gmailUserEmail || 'concierge@cpkerby.luxury';

    return this.dispatchEmail(data.clientEmail, fromEmail, fromName, subject, html);
  }

  /**
   * Send agent onboarding invitation email
   */
  public static async sendAgentInvitationEmail(data: {
    to: string;
    inviteUrl: string;
    expiresInHours?: number;
    candidateName?: string;
    role?: string;
    brokerAgency?: string;
    customMessage?: string;
    invitedByName?: string;
    isResend?: boolean;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const agency = data.brokerAgency?.trim() || 'Human Shelter Realty';
    const roleLabel =
      data.role === 'admin' ? 'Administrator' : data.role === 'broker' ? 'Broker' : 'Agent';
    const subject = data.isResend
      ? `Reminder: You're Invited to Join ${agency} as ${roleLabel}`
      : `You're Invited to Join ${agency} as ${roleLabel}`;
    const logoAttachment = this.getBrandLogoAttachment();
    const html = buildAgentInvitationEmailHtml({
      agentEmail: data.to,
      inviteUrl: data.inviteUrl,
      expiresInHours: data.expiresInHours,
      candidateName: data.candidateName,
      role: data.role,
      brokerAgency: agency,
      customMessage: data.customMessage,
      invitedByName: data.invitedByName,
      logoUrl: logoAttachment ? `cid:${logoAttachment.cid}` : undefined,
    });
    const fromName = agency;
    const fromEmail = config.integrations.gmailUserEmail || 'compliance@cpkerby.luxury';

    return this.dispatchEmail(data.to, fromEmail, fromName, subject, html, logoAttachment);
  }

  /**
   * Send welcome email with temporary password for admin-created accounts
   */
  public static async sendAdminCreatedAccountEmail(data: {
    to: string;
    fullName: string;
    role: string;
    temporaryPassword: string;
    loginUrl: string;
    credentialsUrl?: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const agency = 'Human Shelter Realty';
    const roleLabelMap: Record<string, string> = {
      admin: 'Administrator',
      sales_admin: 'Sales Admin',
      broker: 'Broker',
      client: 'Client',
      agent: 'Agent',
    };
    const roleLabel = roleLabelMap[data.role] || 'Portal';
    const subject = `Your ${agency} ${roleLabel} Account Is Ready`;
    const logoAttachment = this.getBrandLogoAttachment();
    const html = buildAdminCreatedAccountEmailHtml({
      fullName: data.fullName,
      email: data.to,
      role: data.role,
      temporaryPassword: data.temporaryPassword,
      loginUrl: data.loginUrl,
      credentialsUrl: data.credentialsUrl,
      agencyName: agency,
      logoUrl: logoAttachment ? `cid:${logoAttachment.cid}` : undefined,
    });
    const fromEmail = config.integrations.gmailUserEmail || 'compliance@cpkerby.luxury';

    return this.dispatchEmail(data.to, fromEmail, agency, subject, html, logoAttachment);
  }

  /**
   * Send agent credential verification status email (approval, rejection with remarks, or suspension)
   */
  public static async sendAgentVerificationStatusEmail(
    data: AgentVerificationStatusEmailData
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const agency = data.brokerAgency || 'CP_kerby Luxury Real Estate';
    const subject =
      data.status === 'VERIFIED'
        ? `Accreditation Confirmed: Welcome to ${agency}`
        : data.status === 'REJECTED'
        ? `Action Required: Agent License Credentials Revision Requested (${agency})`
        : `Notice: Agent Account Status Update (${agency})`;

    const html = buildAgentVerificationStatusEmailHtml(data);
    const fromName = `${agency} Brokerage Compliance`;
    const fromEmail = config.integrations.gmailUserEmail || 'compliance@cpkerby.luxury';

    return this.dispatchEmail(data.agentEmail, fromEmail, fromName, subject, html);
  }

  /**
   * Send new property assignment email notification to assigned agent
   */
  public static async sendPropertyAssignmentEmail(
    data: PropertyAssignmentEmailData
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const subject = `Action Required: New Property Listing Assigned - ${data.propertyTitle}`;
    const html = buildPropertyAssignmentEmailHtml(data);
    const fromName = 'Human Shelter Realty Brokerage';
    const fromEmail = config.integrations.gmailUserEmail || 'brokerage@cpkerby.luxury';

    return this.dispatchEmail(data.agentEmail, fromEmail, fromName, subject, html);
  }

  /**
   * Send assignment accepted email notification to broker
   */
  public static async sendAssignmentAcceptedEmail(
    data: AssignmentAcceptedEmailData
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const subject = `Listing Confirmed and Live: ${data.propertyTitle} accepted by ${data.agentName}`;
    const html = buildAssignmentAcceptedEmailHtml(data);
    const fromName = 'Human Shelter Realty System';
    const fromEmail = config.integrations.gmailUserEmail || 'system@cpkerby.luxury';

    return this.dispatchEmail(data.brokerEmail, fromEmail, fromName, subject, html);
  }

  /**
   * Send assignment declined email notification to broker
   */
  public static async sendAssignmentDeclinedEmail(
    data: AssignmentDeclinedEmailData
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const subject = `Action Required: ${data.propertyTitle} declined by ${data.agentName}`;
    const html = buildAssignmentDeclinedEmailHtml(data);
    const fromName = 'Human Shelter Realty System';
    const fromEmail = config.integrations.gmailUserEmail || 'system@cpkerby.luxury';

    return this.dispatchEmail(data.brokerEmail, fromEmail, fromName, subject, html);
  }

  private static shareIdempotencyCache = new Map<string, number>();

  /**
   * Send property listing share email to 1-5 recipients with 24h idempotency deduplication.
   */
  public static async sendShareListingEmail(
    recipients: string[],
    idempotencyKey: string,
    data: ShareListingEmailData
  ): Promise<{ success: boolean; deduplicated?: boolean; sentCount: number }> {
    const now = Date.now();
    // Prune expired idempotency entries (> 24h)
    for (const [k, ts] of this.shareIdempotencyCache.entries()) {
      if (now - ts > 24 * 60 * 60 * 1000) this.shareIdempotencyCache.delete(k);
    }
    if (this.shareIdempotencyCache.has(idempotencyKey)) {
      logger.info(`[GmailService] Deduplicated share email for key ${idempotencyKey}`);
      return { success: true, deduplicated: true, sentCount: 0 };
    }
    this.shareIdempotencyCache.set(idempotencyKey, now);

    const subject = `Check out this property: ${data.propertyTitle.replace(/[\r\n]/g, ' ')}`;
    const html = buildShareListingEmailHtml(data);
    const fromName = 'Human Shelter Realty';
    const fromEmail = config.integrations.gmailUserEmail || 'noreply@cpkerby.luxury';

    let sentCount = 0;
    for (const to of recipients) {
      const res = await this.dispatchEmail(to, fromEmail, fromName, subject, html);
      if (res.success) {
        sentCount++;
      }
    }

    return { success: sentCount > 0, sentCount };
  }

  /**
   * Send a direct message email from a Broker or Admin to an Agent
   */
  public static async sendDirectAgentMessage(data: {
    to: string;
    agentName: string;
    senderName: string;
    senderRole: string;
    subject: string;
    message: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const esc = (v: string) =>
      String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const safeSubject = data.subject.replace(/[\r\n]/g, ' ').trim();
    const safeMessageHtml = esc(data.message).replace(/\r?\n/g, '<br/>');
    const fromName = `${data.senderName || 'Human Shelter Realty'} (Human Shelter Realty)`;
    const fromEmail = config.integrations.gmailUserEmail || 'system@cpkerby.luxury';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #1E293B; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
        <div style="background: #0F766E; color: #FFFFFF; padding: 20px 24px;">
          <h2 style="margin: 0; font-size: 18px; font-weight: 700;">Message from ${esc(data.senderName)}</h2>
          <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Human Shelter Realty · ${esc(data.senderRole.toUpperCase())}</p>
        </div>
        <div style="padding: 24px; background: #FFFFFF;">
          <p style="margin: 0 0 12px; font-size: 14px;">Hi ${esc(data.agentName || 'Agent')},</p>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; font-size: 14px; line-height: 1.6; color: #334155;">
            ${safeMessageHtml}
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; color: #64748B;">Sent via Human Shelter Realty Agent Management Portal.</p>
        </div>
      </div>
    `;

    return this.dispatchEmail(data.to, fromEmail, fromName, safeSubject, html);
  }
}

export default GmailService;
