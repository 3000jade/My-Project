/**
 * Nordic Modern Architectural & Bauhaus Precision Email Templates
 * Base Ground: #FBFBF9 | Surface: #FFFFFF | Primary: #0D4446 | Accent: #E76F51 | Ink: #141717
 */

export interface InquiryEmailData {
  agentName: string;
  agentEmail: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  propertyTitle: string;
  propertyPrice?: string;
  message: string;
}

export interface TourConfirmationEmailData {
  clientName: string;
  clientEmail: string;
  propertyTitle: string;
  address: string;
  appointmentTime: string;
  agentName?: string;
  approvalUrl?: string;
}

export interface BrokerApprovalEmailData {
  brokerEmail: string;
  propertyTitle: string;
  listingId: string;
  price: string;
  agentName: string;
}

export function buildInquiryEmailHtml(data: InquiryEmailData): string {
  const safeAgentName = escapeHtml(data.agentName || 'Listing Consultant');
  const safePropertyTitle = escapeHtml(data.propertyTitle || 'Property');
  const safePropertyPrice = data.propertyPrice ? escapeHtml(data.propertyPrice) : '';
  const safeClientName = escapeHtml(data.clientName || '');
  const safeClientEmail = escapeHtml(data.clientEmail || '');
  const safeClientPhone = data.clientPhone ? escapeHtml(data.clientPhone) : 'Not provided';
  const safeMessage = escapeHtml(data.message || '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>New Property Lead Inquiry</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #FBFBF9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #141717;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #FFFFFF; border: 1px solid #D8DFDF; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 16px rgba(13, 68, 70, 0.04);">
    <!-- Header -->
    <tr>
      <td style="padding: 28px 32px; background-color: #0D4446; text-align: left;">
        <span style="font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #14B8A6; font-weight: 700;">CP_KERBY LUXURY REAL ESTATE</span>
        <h1 style="margin: 6px 0 0 0; color: #FFFFFF; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">New Client Inquiry Received</h1>
      </td>
    </tr>
    <!-- Content Body -->
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; color: #5C6768;">Dear ${safeAgentName},</p>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.5; color: #141717;">
          A prospective client has requested a private dossier and consultation for <strong>${safePropertyTitle}</strong>${safePropertyPrice ? ` (${safePropertyPrice})` : ''}.
        </p>

        <!-- Lead Telemetry Card -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F4F5F4; border-radius: 8px; margin-bottom: 24px;">
          <tr>
            <td style="padding: 16px;">
              <table border="0" cellpadding="6" cellspacing="0" width="100%" style="font-size: 14px;">
                <tr>
                  <td width="35%" style="color: #5C6768; font-weight: 600;">Client Name:</td>
                  <td style="color: #141717; font-weight: 600;">${safeClientName}</td>
                </tr>
                <tr>
                  <td style="color: #5C6768; font-weight: 600;">Email:</td>
                  <td><a href="mailto:${safeClientEmail}" style="color: #0D4446; text-decoration: none;">${safeClientEmail}</a></td>
                </tr>
                <tr>
                  <td style="color: #5C6768; font-weight: 600;">Phone:</td>
                  <td style="color: #141717;">${safeClientPhone}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <!-- Message Box -->
        <div style="border-left: 3px solid #E76F51; padding: 12px 16px; background-color: #FBFBF9; margin-bottom: 28px; font-style: italic; color: #141717;">
          "${safeMessage}"
        </div>

        <!-- Action Button -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td align="center">
              <a href="mailto:${safeClientEmail}?subject=Re: Inquiry on ${encodeURIComponent(data.propertyTitle || '')}" 
                 style="display: inline-block; background-color: #E76F51; color: #FFFFFF; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-size: 14px;">
                Reply Directly to Client
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 20px 32px; background-color: #FBFBF9; border-top: 1px solid #E5EBEB; text-align: center; font-size: 12px; color: #8E9A9B;">
        CP_kerby Luxury Architectural Platform &bull; Automated Telemetry &bull; Confidential
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildTourConfirmationEmailHtml(data: TourConfirmationEmailData): string {
  const safeClientName = escapeHtml(data.clientName || '');
  const safePropertyTitle = escapeHtml(data.propertyTitle || '');
  const safeAddress = escapeHtml(data.address || '');
  const safeAgentName = data.agentName ? escapeHtml(data.agentName) : '';
  const formattedDate = escapeHtml(
    new Date(data.appointmentTime).toLocaleString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Private Showing Confirmed</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #FBFBF9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #141717;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #FFFFFF; border: 1px solid #D8DFDF; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 16px rgba(13, 68, 70, 0.04);">
    <tr>
      <td style="padding: 28px 32px; background-color: #0D4446; text-align: left;">
        <span style="font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #14B8A6; font-weight: 700;">PRIVATE TOUR CONCIERGE</span>
        <h1 style="margin: 6px 0 0 0; color: #FFFFFF; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">Your Inspection is Confirmed</h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; color: #5C6768;">Dear ${safeClientName},</p>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.5; color: #141717;">
          We are pleased to confirm your private showing of <strong>${safePropertyTitle}</strong>.
        </p>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F4F5F4; border-radius: 8px; margin-bottom: 24px;">
          <tr>
            <td style="padding: 16px;">
              <table border="0" cellpadding="6" cellspacing="0" width="100%" style="font-size: 14px;">
                <tr>
                  <td width="35%" style="color: #5C6768; font-weight: 600;">Time & Date:</td>
                  <td style="color: #141717; font-weight: 700;">${formattedDate}</td>
                </tr>
                <tr>
                  <td style="color: #5C6768; font-weight: 600;">Location:</td>
                  <td style="color: #141717;">${safeAddress}</td>
                </tr>
                ${safeAgentName ? `<tr><td style="color: #5C6768; font-weight: 600;">Listing Agent:</td><td style="color: #141717;">${safeAgentName}</td></tr>` : ''}
              </table>
            </td>
          </tr>
        </table>
${
  data.approvalUrl
    ? `
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F0FDFA; border: 1px solid #99F6E4; border-radius: 10px; margin-bottom: 24px;">
          <tr>
            <td style="padding: 18px 20px;">
              <a href="${escapeHtml(data.approvalUrl)}" style="display: inline-block; padding: 10px 18px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; border-radius: 6px; font-size: 13px; font-weight: 600;">Approve Your Viewing</a>
            </td>
          </tr>
        </table>`
    : ''
}
        <p style="margin: 0 0 24px 0; font-size: 14px; color: #5C6768;">
          Your private architectural consultant will welcome you at the estate entrance. Please bring valid identification for building security registration.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px 32px; background-color: #FBFBF9; border-top: 1px solid #E5EBEB; text-align: center; font-size: 12px; color: #8E9A9B;">
        CP_kerby Luxury Architectural Platform &bull; Concierge Service
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface AgentInvitationEmailData {
  agentEmail: string;
  inviteUrl: string;
  expiresInHours?: number;
  candidateName?: string;
  role?: string;
  brokerAgency?: string;
  customMessage?: string;
  invitedByName?: string;
  logoUrl?: string;
}

function getInviteRoleMeta(role?: string): {
  title: string;
  roleLabel: string;
  introPhrase: string;
  noteHeading: string;
  checklistHtml: string;
} {
  const normalized = String(role || 'agent').trim().toLowerCase();
  if (normalized === 'admin') {
    return {
      title: "You're Invited to Join as an Administrator",
      roleLabel: 'Administrator',
      introPhrase: 'as a platform administrator',
      noteHeading: 'Note from the administrator',
      checklistHtml: `
        <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 20px; font-weight: 600; color: #1E293B;">What you'll need to finish signing up:</p>
        <ul style="margin: 0 0 24px 0; padding-left: 16px; font-size: 14px; line-height: 20px; color: #64748B;">
          <li style="margin-bottom: 4px;">Your full name and phone number</li>
          <li>A strong password for your admin account</li>
        </ul>`,
    };
  }
  if (normalized === 'broker') {
    return {
      title: "You're Invited to Join as a Broker",
      roleLabel: 'Real Estate Broker',
      introPhrase: 'as a real estate broker',
      noteHeading: 'Note from the administrator',
      checklistHtml: `
        <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 20px; font-weight: 600; color: #1E293B;">What you'll need to finish signing up:</p>
        <ul style="margin: 0 0 24px 0; padding-left: 16px; font-size: 14px; line-height: 20px; color: #64748B;">
          <li style="margin-bottom: 4px;">Your full name, phone number, and password</li>
          <li>PRC broker license details (optional)</li>
        </ul>`,
    };
  }
  return {
    title: "You're Invited to Join as an Agent",
    roleLabel: 'Real Estate Agent',
    introPhrase: 'as a licensed real estate agent',
    noteHeading: 'Note from your broker',
    checklistHtml: `
        <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 20px; font-weight: 600; color: #1E293B;">What you'll need to finish signing up:</p>
        <ul style="margin: 0 0 24px 0; padding-left: 16px; font-size: 14px; line-height: 20px; color: #64748B;">
          <li style="margin-bottom: 4px;">PRC license details</li>
          <li style="margin-bottom: 4px;">DHSUD accreditation</li>
          <li>Valid ID and verification documents</li>
        </ul>`,
  };
}

export function buildAgentInvitationEmailHtml(data: AgentInvitationEmailData): string {
  const hours = data.expiresInHours || 72;
  const agencyName = data.brokerAgency?.trim() || 'Human Shelter Realty';
  const roleMeta = getInviteRoleMeta(data.role);
  const safeAgency = escapeHtml(agencyName);
  const safeName = data.candidateName?.trim() ? escapeHtml(data.candidateName.trim()) : '';
  const safeEmail = escapeHtml(data.agentEmail);
  const safeUrl = escapeHtml(data.inviteUrl);
  const safeMessage = data.customMessage?.trim() ? escapeHtml(data.customMessage.trim()) : '';
  const safeInvitedBy = data.invitedByName?.trim() ? escapeHtml(data.invitedByName.trim()) : '';
  const safeLogoUrl = data.logoUrl?.trim() ? escapeHtml(data.logoUrl.trim()) : '';

  const greeting = safeName ? `Hi ${safeName},` : 'Hi there,';
  const logoHtml = safeLogoUrl
    ? `<img src="${safeLogoUrl}" alt="${safeAgency}" height="32" style="display: block; height: 32px; width: auto; border: 0;" />`
    : `<span style="font-size: 14px; line-height: 20px; font-weight: 700; color: #0F766E; letter-spacing: 0.02em;">${safeAgency}</span>`;

  const invitedByRow = safeInvitedBy
    ? `<tr>
        <td style="padding: 4px 0; color: #64748B; font-weight: 500; width: 38%;">Invited By</td>
        <td style="padding: 4px 0; color: #1E293B; font-weight: 600;">${safeInvitedBy}</td>
      </tr>`
    : '';

  const customMessageBlock = safeMessage
    ? `<div style="border-left: 3px solid #0F766E; background-color: #F8FAFC; border-radius: 0 8px 8px 0; padding: 16px; margin-bottom: 16px;">
        <p style="margin: 0 0 4px 0; font-size: 12px; line-height: 16px; font-weight: 600; color: #0F766E;">${roleMeta.noteHeading}</p>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #1E293B;">"${safeMessage}"</p>
        ${safeInvitedBy ? `<p style="margin: 8px 0 0 0; font-size: 12px; line-height: 16px; font-weight: 500; color: #64748B;">&mdash; ${safeInvitedBy}</p>` : ''}
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're Invited to Join ${safeAgency}</title>
</head>
<body style="margin: 0; padding: 24px 16px; background-color: #F8FAFC; font-family: 'Figtree', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-top: 3px solid #0F766E; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.08), 0 1px 2px -1px rgba(0, 0, 0, 0.06);">
    <tr>
      <td style="padding: 24px 24px 16px 24px; background-color: #FFFFFF; border-bottom: 1px solid #E2E8F0; text-align: left;">
        ${logoHtml}
        <h1 style="margin: 16px 0 0 0; color: #1E293B; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: -0.015em;">${roleMeta.title}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px;">
        <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 20px; font-weight: 600; color: #1E293B;">${greeting}</p>
        <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 20px; color: #64748B;">
          You have been invited to join <strong style="color: #1E293B;">${safeAgency}</strong> ${roleMeta.introPhrase}.
        </p>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F1F5F9; border: 1px solid #E2E8F0; border-radius: 8px; margin-bottom: 16px;">
          <tr>
            <td style="padding: 16px;">
              <p style="margin: 0 0 8px 0; font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: #64748B;">Invitation Details</p>
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 14px; line-height: 20px;">
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500; width: 38%;">Agency</td>
                  <td style="padding: 4px 0; color: #1E293B; font-weight: 600;">${safeAgency}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500;">Role</td>
                  <td style="padding: 4px 0; color: #1E293B; font-weight: 600;">${roleMeta.roleLabel}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500;">Invited Email</td>
                  <td style="padding: 4px 0; color: #1E293B; word-break: break-all;">${safeEmail}</td>
                </tr>
                ${invitedByRow}
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500;">Expires In</td>
                  <td style="padding: 4px 0; color: #1E293B; font-weight: 600;">${hours} hours</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        ${customMessageBlock}

        ${roleMeta.checklistHtml}

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 24px;">
          <tr>
            <td align="center">
              <a href="${safeUrl}" style="display: inline-block; height: 44px; line-height: 44px; padding: 0 24px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 8px;">
                Accept Invitation
              </a>
            </td>
          </tr>
        </table>

        <p style="margin: 0 0 4px 0; font-size: 12px; line-height: 16px; color: #64748B;">
          If the button doesn't work, copy and paste this link into your browser:
        </p>
        <p style="margin: 0 0 16px 0; font-size: 12px; line-height: 16px; word-break: break-all;">
          <a href="${safeUrl}" style="color: #0F766E; text-decoration: underline;">${safeUrl}</a>
        </p>
        <p style="margin: 0; font-size: 12px; line-height: 16px; color: #64748B;">
          Didn't expect this invitation? You can safely ignore this email.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 24px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; line-height: 16px; color: #64748B;">
        ${safeAgency} &bull; Agent Support
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface AgentVerificationStatusEmailData {
  agentName: string;
  agentEmail: string;
  status: 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  remarks?: string;
  loginUrl?: string;
  resubmitUrl?: string;
  brokerAgency?: string;
}

export function buildAgentVerificationStatusEmailHtml(data: AgentVerificationStatusEmailData): string {
  const isVerified = data.status === 'VERIFIED';
  const isRejected = data.status === 'REJECTED';
  const agency = escapeHtml(data.brokerAgency || 'CP_kerby Luxury Real Estate');
  const safeAgentName = escapeHtml(data.agentName || '');
  const safeRemarks = data.remarks ? escapeHtml(data.remarks) : '';

  const headerBg = isVerified ? '#0F766E' : isRejected ? '#DC2626' : '#D97706';
  const headerSubtitle = isVerified
    ? 'Accreditation Approved & Active'
    : isRejected
    ? 'License Revision Required'
    : 'Account Status Notice';
  const headerTitle = isVerified
    ? 'Credentials Verified'
    : isRejected
    ? 'Application Revision Requested'
    : 'Account Temporarily On Hold';

  const actionUrl = escapeHtml(
    isVerified
      ? (data.loginUrl || 'http://localhost:5173/agent/dashboard')
      : (data.resubmitUrl || 'http://localhost:5173/agent/profile')
  );
  const actionLabel = isVerified
    ? 'Access Agent Portal'
    : isRejected
    ? 'Resubmit License Documents'
    : 'Review Account Status';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${headerTitle} - ${agency}</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.04);">
    <tr>
      <td style="padding: 28px 32px; background-color: ${headerBg}; text-align: left;">
        <span style="font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #FFFFFF; opacity: 0.85; font-weight: 700;">${agency.toUpperCase()} &bull; ${headerSubtitle.toUpperCase()}</span>
        <h1 style="margin: 6px 0 0 0; color: #FFFFFF; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">${headerTitle}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; color: #64748B;">Dear <strong>${safeAgentName}</strong>,</p>

        ${isVerified ? `
        <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #1E293B;">
          We are pleased to inform you that your Professional Regulation Commission (PRC) license and DHSUD accreditation have been verified and approved by your managing broker.
        </p>
        <div style="background-color: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #15803D;">Status: Verified Consultant</p>
          <p style="margin: 0; font-size: 13px; color: #166534; line-height: 1.5;">
            Your profile is now active on the network. You may now receive client inquiries, manage assigned listings, and schedule private showings.
          </p>
        </div>` : ''}

        ${isRejected ? `
        <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #1E293B;">
          Your managing broker has reviewed your submitted license credentials and determined that updates are required before accreditation can be completed.
        </p>
        <div style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #991B1B;">Broker Review Remarks:</p>
          <p style="margin: 0; font-size: 13px; color: #7F1D1D; font-style: italic; line-height: 1.5;">
            "${safeRemarks || 'Credentials require revision. Please verify your PRC ID card expiration date and DHSUD accreditation certificate.'}"
          </p>
        </div>
        <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.5; color: #64748B;">
          Please log into your portal and update your license information or upload clear replacement documents.
        </p>` : ''}

        ${!isVerified && !isRejected ? `
        <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #1E293B;">
          Your consultant account has been placed on temporary hold pending review.
        </p>
        <div style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; color: #92400E;">Reason for Hold:</p>
          <p style="margin: 0; font-size: 13px; color: #78350F; font-style: italic; line-height: 1.5;">
            "${safeRemarks || 'Administrative review in progress.'}"
          </p>
        </div>` : ''}

        <!-- CTA Button -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 24px;">
          <tr>
            <td align="center">
              <a href="${actionUrl}" style="display: inline-block; padding: 14px 32px; background-color: ${headerBg}; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase; border-radius: 8px;">
                ${actionLabel}
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #94A3B8;">
        ${agency} &bull; Compliance & Broker Operations
      </td>
    </tr>
  </table>
</body>
</html>`;
}


// ==============================================================================
// Property Assignment Lifecycle Email Templates
// ==============================================================================

export interface PropertyAssignmentEmailData {
  agentName: string;
  agentEmail: string;
  propertyTitle: string;
  propertyPrice?: number | string;
  propertyAddress?: string;
  propertyId: string;
  brokerName?: string;
  reviewUrl?: string;
}

export function buildPropertyAssignmentEmailHtml(data: PropertyAssignmentEmailData): string {
  const url = escapeHtml(data.reviewUrl || `http://localhost:5173/agent/properties`);
  const safeAgentName = escapeHtml(data.agentName || '');
  const safeBrokerName = escapeHtml(data.brokerName || 'Your Principal Broker');
  const safePropertyTitle = escapeHtml(data.propertyTitle || '');
  const safeAddress = escapeHtml(data.propertyAddress || 'Address on file');
  const formattedPrice = escapeHtml(
    typeof data.propertyPrice === 'number'
      ? `₱${data.propertyPrice.toLocaleString()}`
      : (data.propertyPrice || 'Price on request')
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>New Property Listing Assigned</title>
</head>
<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.04);">
    <tr>
      <td style="padding: 28px 32px; background: #0F766E; text-align: left; color: #FFFFFF;">
        <h1 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.01em;">HUMAN SHELTER REALTY</h1>
        <p style="margin: 4px 0 0 0; font-size: 13px; color: #CCFBF1; letter-spacing: 0.05em; text-transform: uppercase;">New Listing Assigned For Confirmation</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.5;">
          Hello <strong>${safeAgentName}</strong>,
        </p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
          <strong>${safeBrokerName}</strong> has assigned a new property listing to you. In compliance with brokerage governance, this listing will remain in <strong>Pending Confirmation</strong> until you accept it.
        </p>
        
        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
          <h2 style="margin: 0 0 8px 0; font-size: 16px; color: #0F766E;">${safePropertyTitle}</h2>
          <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: 600; color: #1E293B;">Price: ${formattedPrice}</p>
          <p style="margin: 0; font-size: 13px; color: #64748B;">Location: ${safeAddress}</p>
        </div>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 24px;">
          <tr>
            <td align="center">
              <a href="${url}" style="display: inline-block; padding: 14px 28px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase; border-radius: 8px;">
                Review & Confirm Assignment
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #94A3B8;">
        Human Shelter Realty Platform &bull; Broker Operations
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface AssignmentAcceptedEmailData {
  brokerName: string;
  brokerEmail: string;
  propertyTitle: string;
  agentName: string;
  propertyId: string;
  dashboardUrl?: string;
}

export function buildAssignmentAcceptedEmailHtml(data: AssignmentAcceptedEmailData): string {
  const url = escapeHtml(data.dashboardUrl || `http://localhost:5173/broker/properties`);
  const safeBrokerName = escapeHtml(data.brokerName || '');
  const safeAgentName = escapeHtml(data.agentName || '');
  const safePropertyTitle = escapeHtml(data.propertyTitle || '');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Assignment Accepted & Published</title>
</head>
<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.04);">
    <tr>
      <td style="padding: 28px 32px; background: #0F766E; text-align: left; color: #FFFFFF;">
        <h1 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.01em;">HUMAN SHELTER REALTY</h1>
        <p style="margin: 4px 0 0 0; font-size: 13px; color: #CCFBF1; letter-spacing: 0.05em; text-transform: uppercase;">Listing Confirmed & Live</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.5;">
          Hello <strong>${safeBrokerName}</strong>,
        </p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
          Agent <strong>${safeAgentName}</strong> has accepted responsibility for the listing <strong>"${safePropertyTitle}"</strong>.
        </p>

        <div style="background-color: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 4px 0; font-size: 14px; font-weight: 700; color: #15803D;">Status: Active & Published</p>
          <p style="margin: 0; font-size: 13px; color: #166534;">The listing is now live on the public discovery portal. All inquiries will be routed to ${safeAgentName}.</p>
        </div>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
          <tr>
            <td align="center">
              <a href="${url}" style="display: inline-block; padding: 12px 24px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase; border-radius: 8px;">
                View In Dashboard
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #94A3B8;">
        Human Shelter Realty Platform &bull; Broker Operations
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface AssignmentDeclinedEmailData {
  brokerName: string;
  brokerEmail: string;
  propertyTitle: string;
  agentName: string;
  reason?: string;
  propertyId: string;
  reassignUrl?: string;
}

export function buildAssignmentDeclinedEmailHtml(data: AssignmentDeclinedEmailData): string {
  const url = escapeHtml(data.reassignUrl || `http://localhost:5173/broker/properties`);
  const safeBrokerName = escapeHtml(data.brokerName || '');
  const safeAgentName = escapeHtml(data.agentName || '');
  const safePropertyTitle = escapeHtml(data.propertyTitle || '');
  const safeReason = escapeHtml(data.reason || 'No specific reason provided');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Listing Assignment Declined</title>
</head>
<body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.04);">
    <tr>
      <td style="padding: 28px 32px; background: #DC2626; text-align: left; color: #FFFFFF;">
        <h1 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.01em;">HUMAN SHELTER REALTY</h1>
        <p style="margin: 4px 0 0 0; font-size: 13px; color: #FEE2E2; letter-spacing: 0.05em; text-transform: uppercase;">Action Required &bull; Assignment Declined</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.5;">
          Hello <strong>${safeBrokerName}</strong>,
        </p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
          Agent <strong>${safeAgentName}</strong> has declined the assignment for <strong>"${safePropertyTitle}"</strong>.
        </p>

        <div style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 700; color: #991B1B;">Reason provided by agent:</p>
          <p style="margin: 0; font-size: 13px; color: #7F1D1D; font-style: italic;">"${safeReason}"</p>
        </div>

        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #475569;">
          The property is now flagged as <strong>Action Required</strong> and unpublished. Please select another verified consultant to reassign.
        </p>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
          <tr>
            <td align="center">
              <a href="${url}" style="display: inline-block; padding: 12px 24px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase; border-radius: 8px;">
                Reassign Listing In Dashboard
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 32px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #94A3B8;">
        Human Shelter Realty Platform &bull; Broker Operations
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface ShareListingEmailData {
  propertyId: string;
  propertyTitle: string;
  price: string;
  address: string;
  specs: string;
  heroImageUrl?: string;
  listingUrl: string;
  optionalNote?: string;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildShareListingEmailHtml(data: ShareListingEmailData): string {
  const safeTitle = escapeHtml(data.propertyTitle);
  const safePrice = escapeHtml(data.price);
  const safeAddress = escapeHtml(data.address);
  const safeSpecs = escapeHtml(data.specs);
  const safeNote = data.optionalNote ? escapeHtml(data.optionalNote) : '';
  const safeUrl = escapeHtml(data.listingUrl);
  const safeImage = data.heroImageUrl ? escapeHtml(data.heroImageUrl) : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${safeTitle} — Shared Listing</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
    <tr>
      <td style="padding: 20px 28px; background: #0F766E; color: #FFFFFF;">
        <h1 style="margin: 0; font-size: 18px; font-weight: 700; letter-spacing: 0.02em;">HUMAN SHELTER REALTY</h1>
        <p style="margin: 4px 0 0 0; font-size: 12px; color: #CCFBF1;">Someone shared a property listing with you</p>
      </td>
    </tr>
    ${safeImage ? `
    <tr>
      <td>
        <img src="${safeImage}" alt="${safeTitle}" style="width: 100%; max-height: 280px; object-fit: cover; display: block;" />
      </td>
    </tr>` : ''}
    <tr>
      <td style="padding: 28px;">
        <div style="display: inline-block; padding: 4px 10px; background-color: #CCFBF1; color: #0F766E; font-weight: 700; font-size: 13px; border-radius: 6px; margin-bottom: 10px;">
          ${safePrice}
        </div>
        <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #1E293B;">${safeTitle}</h2>
        <p style="margin: 0 0 12px 0; font-size: 13px; color: #64748B;">${safeAddress}</p>
        ${safeSpecs ? `<p style="margin: 0 0 20px 0; font-size: 13px; font-weight: 600; color: #1E293B;">${safeSpecs}</p>` : ''}
        ${safeNote ? `
        <div style="background-color: #F8FAFC; border-left: 3px solid #0F766E; padding: 12px 16px; margin-bottom: 24px; border-radius: 0 6px 6px 0;">
          <p style="margin: 0; font-size: 13px; color: #334155; font-style: italic;">"${safeNote}"</p>
        </div>` : ''}
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td align="center">
              <a href="${safeUrl}" style="display: inline-block; padding: 12px 28px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; border-radius: 8px;">
                View Listing
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 28px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 12px; color: #94A3B8;">
        Human Shelter Realty &bull; Shared Property Recommendation
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface AdminCreatedAccountEmailData {
  fullName: string;
  email: string;
  role: string;
  temporaryPassword?: string;
  loginUrl: string;
  credentialsUrl?: string;
  agencyName?: string;
  logoUrl?: string;
}

function getAccountCreatedRoleLabel(role?: string): string {
  const normalized = String(role || '').trim().toLowerCase();
  if (normalized === 'admin') return 'Super Administrator';
  if (normalized === 'sales_admin') return 'Sales Administrator';
  if (normalized === 'broker') return 'Real Estate Broker';
  if (normalized === 'client') return 'Client';
  return 'Licensed Agent';
}

export function buildAdminCreatedAccountEmailHtml(data: AdminCreatedAccountEmailData): string {
  const agency = data.agencyName?.trim() || 'Human Shelter Realty';
  const safeAgency = escapeHtml(agency);
  const safeName = escapeHtml(data.fullName.trim() || 'there');
  const safeEmail = escapeHtml(data.email.trim());
  const safeActionUrl = escapeHtml((data.credentialsUrl || data.loginUrl).trim());
  const safeLoginUrl = escapeHtml(data.loginUrl.trim());
  const safeLogoUrl = data.logoUrl?.trim() ? escapeHtml(data.logoUrl.trim()) : '';
  const roleLabel = getAccountCreatedRoleLabel(data.role);

  const logoHtml = safeLogoUrl
    ? `<img src="${safeLogoUrl}" alt="${safeAgency}" height="34" style="display: block; height: 34px; width: auto; border: 0;" />`
    : `<span style="font-size: 15px; line-height: 22px; font-weight: 700; color: #0F766E; letter-spacing: 0.02em;">${safeAgency}</span>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your ${safeAgency} ${escapeHtml(roleLabel)} Account Is Ready</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #F8FAFC; font-family: 'Figtree', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 540px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-top: 4px solid #0F766E; border-radius: 12px; overflow: hidden;">
    <tr>
      <td style="padding: 28px 28px 20px 28px; background-color: #FFFFFF; border-bottom: 1px solid #E2E8F0; text-align: left;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td align="left" valign="middle">${logoHtml}</td>
            <td align="right" valign="middle">
              <span style="display: inline-block; padding: 4px 10px; background-color: #CCFBF1; color: #0F766E; border-radius: 9999px; font-size: 11px; line-height: 16px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;">${escapeHtml(roleLabel)}</span>
            </td>
          </tr>
        </table>
        <h1 style="margin: 20px 0 6px 0; color: #1E293B; font-size: 22px; line-height: 30px; font-weight: 700; letter-spacing: -0.02em;">Your Portal Account Is Ready</h1>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #64748B;">Welcome to ${safeAgency}</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 28px;">
        <p style="margin: 0 0 10px 0; font-size: 15px; line-height: 22px; font-weight: 600; color: #1E293B;">Hi ${safeName},</p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #64748B;">
          An administrator has created your <strong style="color: #1E293B;">${escapeHtml(roleLabel)}</strong> account on <strong style="color: #1E293B;">${safeAgency}</strong>. For your security, your temporary password is hidden behind the secure link below.
        </p>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; margin-bottom: 24px;">
          <tr>
            <td style="padding: 18px 20px;">
              <p style="margin: 0 0 10px 0; font-size: 11px; line-height: 16px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #0F766E;">Account Summary</p>
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 14px; line-height: 22px;">
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500; width: 38%;">Portal Role</td>
                  <td style="padding: 4px 0; color: #1E293B; font-weight: 600;">${escapeHtml(roleLabel)}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500;">Sign-In Email</td>
                  <td style="padding: 4px 0; color: #1E293B; font-weight: 500; word-break: break-all;">${safeEmail}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748B; font-weight: 500;">Temp Password</td>
                  <td style="padding: 4px 0; color: #1E293B; font-weight: 600; letter-spacing: 0.08em;">&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
          <tr>
            <td align="center">
              <a href="${safeActionUrl}" style="display: inline-block; height: 46px; line-height: 46px; padding: 0 28px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 8px;">
                View Credentials &amp; Sign In
              </a>
            </td>
          </tr>
        </table>

        <p style="margin: 0 0 12px 0; font-size: 13px; line-height: 20px; color: #64748B; text-align: center;">
          This secure link expires in <strong style="color: #1E293B;">24 hours</strong>. You can reveal and copy your password on that page, then sign in right away.
        </p>

        <p style="margin: 0; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 12px; line-height: 18px; color: #64748B; text-align: center;">
          Already copied your password? <a href="${safeLoginUrl}" style="color: #0F766E; font-weight: 600; text-decoration: none;">Go directly to Sign In</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface PasswordResetEmailData {
  recipientName?: string;
  resetUrl: string;
  expiresInMinutes?: number;
  agencyName?: string;
  hasInlineLogo?: boolean;
}

export function buildPasswordResetEmailHtml(data: PasswordResetEmailData): string {
  const agency = data.agencyName?.trim() || 'Human Shelter Realty';
  const safeAgency = escapeHtml(agency);
  const safeName = escapeHtml(data.recipientName?.trim() || 'there');
  const safeResetUrl = escapeHtml(data.resetUrl);
  const expiresMinutes = Number.isFinite(data.expiresInMinutes) ? Number(data.expiresInMinutes) : 60;
  const expiryLabel = expiresMinutes === 60 ? '1 hour' : `${expiresMinutes} minutes`;

  const logoHtml = data.hasInlineLogo
    ? `<img src="cid:human-shelter-logo" alt="${safeAgency}" height="36" style="display: block; height: 36px; width: auto; border: 0;" />`
    : `<span style="font-size: 15px; line-height: 22px; font-weight: 700; color: #0F766E; letter-spacing: 0.02em;">${safeAgency}</span>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your ${safeAgency} Password</title>
</head>
<body style="margin: 0; padding: 24px 16px; background-color: #F8FAFC; font-family: 'Figtree', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-top: 3px solid #0F766E; border-radius: 12px; overflow: hidden;">
    <tr>
      <td style="padding: 24px 24px 16px 24px; background-color: #FFFFFF; border-bottom: 1px solid #E2E8F0; text-align: left;">
        ${logoHtml}
        <h1 style="margin: 16px 0 0 0; color: #1E293B; font-size: 20px; line-height: 28px; font-weight: 700;">Reset Your Password</h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px;">
        <p style="margin: 0 0 8px 0; font-size: 14px; line-height: 20px; font-weight: 600; color: #1E293B;">Hi ${safeName},</p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #475569;">
          We received a request to reset the password for your <strong style="color: #1E293B;">${safeAgency}</strong> account. Click the button below to choose a new password.
        </p>

        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
          <tr>
            <td align="center">
              <a href="${safeResetUrl}" style="display: inline-block; height: 44px; line-height: 44px; padding: 0 28px; background-color: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 8px;">
                Reset Password
              </a>
            </td>
          </tr>
        </table>

        <div style="padding: 12px 14px; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; margin-bottom: 16px;">
          <p style="margin: 0 0 6px 0; font-size: 12px; line-height: 16px; font-weight: 600; color: #64748B;">
            Button not working? Copy and paste this link into your browser:
          </p>
          <p style="margin: 0; font-size: 12px; line-height: 18px; color: #0F766E; word-break: break-all;">
            ${safeResetUrl}
          </p>
        </div>

        <p style="margin: 0; font-size: 12px; line-height: 18px; color: #64748B;">
          This link expires in <strong style="color: #1E293B;">${expiryLabel}</strong> and can only be used once. If you didn&apos;t request a password reset, you can safely ignore this email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
