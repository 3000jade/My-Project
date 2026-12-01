export function parseUserAgent(rawUa = '') {
  const ua = String(rawUa || '').trim();
  if (!ua || ua === 'Unknown Device') {
    return { browser: 'Unknown Browser', os: 'Unknown OS', label: 'Unknown Device' };
  }

  let browser = 'Web Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = '';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  const label = os ? `${browser} on ${os}` : browser;
  return { browser, os: os || 'Unknown OS', label };
}

const REASON_LABELS = {
  user_logout: 'Signed out',
  user_manual_revoke: 'Removed by user',
  password_reset: 'Password reset',
  inactivity_timeout: 'Timed out (idle)',
  absolute_timeout: 'Session expired',
  all_device_revocation: 'All devices signed out',
  account_disabled: 'Account suspended',
  admin_action: 'Admin sign-out',
};

export function formatRevokeReason(reason) {
  if (!reason) return 'Ended';
  return REASON_LABELS[reason] || String(reason).replace(/_/g, ' ');
}
