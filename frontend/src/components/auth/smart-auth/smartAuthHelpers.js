const REMEMBERED_EMAIL_KEY = 'hs_last_auth_email';

const COMMON_DOMAIN_TYPOS = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
};

/**
 * Returns true if the given pathname belongs to an authentication/standalone flow
 * (case-insensitive to match React Router's default route matching).
 */
export function isAuthPathname(pathname = '') {
  const path = String(pathname || '').toLowerCase();
  return (
    path === '/login' ||
    path === '/registration-form' ||
    path.startsWith('/register') ||
    path === '/forgot-password' ||
    path === '/reset-password' ||
    path === '/verify-email' ||
    path.startsWith('/appointments/approve/')
  );
}

/**
 * Safely decodes and validates a returnUrl query parameter without throwing on malformed percent-encoding.
 */
export function safeDecodeReturnUrl(rawUrl, validateReturnTo) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let decoded = rawUrl;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    return null;
  }
  const validated = validateReturnTo ? validateReturnTo(decoded) : decoded;
  const normalizedPath = validated ? validated.split('?')[0].toLowerCase() : '';
  if (
    !validated ||
    normalizedPath === '/' ||
    normalizedPath === '/login' ||
    normalizedPath === '/register'
  ) {
    return null;
  }
  return validated;
}

/**
 * Resolves the safe post-authentication redirect path for a user role.
 */
export function resolveAuthRedirect(role, validReturn) {
  const userRole = String(role || 'client').toLowerCase();

  if (validReturn) {
    const lowerReturn = validReturn.toLowerCase();
    const isRoleAllowed =
      userRole === 'admin' ||
      (userRole === 'sales_admin' && lowerReturn.startsWith('/sales-admin')) ||
      (userRole === 'agent' && lowerReturn.startsWith('/agent')) ||
      (userRole === 'broker' && lowerReturn.startsWith('/broker')) ||
      (userRole === 'client' && lowerReturn.startsWith('/client'));

    if (isRoleAllowed) {
      return validReturn;
    }
  }

  if (userRole === 'admin') return '/admin/cms';
  if (userRole === 'sales_admin') return '/sales-admin/dashboard';
  if (userRole === 'agent') return '/agent/dashboard';
  if (userRole === 'broker') return '/broker/dashboard';
  return '/client/inquiries';
}

/**
 * Suggests a corrected email address if the user typed a common domain typo.
 */
export function suggestEmailCorrection(rawEmail) {
  const cleaned = String(rawEmail || '').trim().toLowerCase();
  const atIndex = cleaned.indexOf('@');
  if (atIndex <= 0 || atIndex === cleaned.length - 1) return null;

  const localPart = cleaned.slice(0, atIndex);
  const domainPart = cleaned.slice(atIndex + 1);
  const correctedDomain = COMMON_DOMAIN_TYPOS[domainPart];

  if (!correctedDomain) return null;
  return `${localPart}@${correctedDomain}`;
}

/**
 * Evaluates password rules aligned with backend Zod validation and returns a strength summary.
 */
export function evaluatePasswordStrength(password = '') {
  const rules = [
    { id: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { id: 'upper', label: '1 uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'number', label: '1 number', met: /\d/.test(password) },
    { id: 'symbol', label: '1 special symbol', met: /[^A-Za-z0-9]/.test(password) },
  ];

  const metCount = rules.filter((rule) => rule.met).length;
  const score = Math.round((metCount / rules.length) * 100);

  let label = 'Weak';
  let tone = 'text-red-600';

  if (metCount === 4) {
    label = 'Strong';
    tone = 'text-emerald-700';
  } else if (metCount === 3) {
    label = 'Good';
    tone = 'text-primary';
  } else if (metCount === 2) {
    label = 'Fair';
    tone = 'text-amber-700';
  }

  return {
    rules,
    metCount,
    score,
    label,
    tone,
    allMet: metCount === rules.length,
  };
}

/**
 * Safely reads the last remembered email from localStorage.
 */
export function getRememberedEmail() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * Safely saves the user's email for one-tap return on the same device.
 */
export function saveRememberedEmail(email) {
  if (typeof window === 'undefined') return;
  const cleaned = String(email || '').trim();
  if (!cleaned) return;
  try {
    window.localStorage.setItem(REMEMBERED_EMAIL_KEY, cleaned);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/**
 * Clears the remembered email from localStorage.
 */
export function clearRememberedEmail() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Strips raw Zod field prefixes (e.g. "phone: Please enter...") and translates
 * technical network/timeout/server errors into plain English for end users.
 */
export function formatAuthError(err, fallback = 'Something went wrong. Please try again.') {
  const status = err?.status;
  const rawMessage = String(err?.message || '').trim();
  const lower = rawMessage.toLowerCase();

  if (
    !status &&
    (lower.includes('network') ||
      lower.includes('timeout') ||
      lower.includes('failed to fetch') ||
      lower.includes('econnrefused'))
  ) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return isOffline
      ? 'You appear to be offline. Check your internet connection and try again.'
      : "Our server isn't responding right now. Please try again in a moment.";
  }

  if (status === 429 || lower.includes('too many')) {
    return 'Too many requests right now. Please wait a moment and try again.';
  }

  if (status >= 500) {
    return 'Our server ran into a problem. Please try again in a moment.';
  }

  if (!rawMessage) return fallback;

  // Strip raw Zod "field: message" prefixes and take the first issue cleanly
  const firstPart = rawMessage.split(' | ')[0];
  const cleaned = firstPart.replace(/^[a-zA-Z0-9_.]+\s*:\s*/, '').trim();
  if (!cleaned || /^too (big|small):/i.test(cleaned)) {
    return fallback;
  }
  return cleaned;
}

/**
 * Classifies login errors into plain-English user context and lockout eligibility.
 */
export function classifyLoginError(err) {
  const status = err?.status;
  const rawMessage = String(err?.message || '').toLowerCase();
  const errorData = err?.data?.data || err?.data;

  if (errorData?.code === 'ACCOUNT_LOCKED') {
    const retryAfterSeconds = Math.max(1, Number(errorData.retryAfterSeconds) || 900);
    return {
      kind: 'locked',
      title: 'Account temporarily locked',
      message: 'Too many wrong password attempts. Wait for the timer to finish or reset your password.',
      retryAfterSeconds,
      countsTowardLockout: false,
    };
  }

  if (
    !status &&
    (rawMessage.includes('network') ||
      rawMessage.includes('timeout') ||
      rawMessage.includes('failed to fetch'))
  ) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return {
      kind: 'network',
      title: "Can't reach the server",
      message: isOffline
        ? 'You appear to be offline. Check your internet connection and try again.'
        : "Our server isn't responding right now. Please try again in a moment.",
      countsTowardLockout: false,
    };
  }

  if (status === 429 || rawMessage.includes('too many')) {
    return {
      kind: 'rate_limit',
      title: 'Too many sign-in requests',
      message: 'Please wait a moment before trying again.',
      countsTowardLockout: false,
    };
  }

  if (rawMessage.includes('confirm') || rawMessage.includes('verify')) {
    return {
      kind: 'unverified',
      title: 'Email not verified yet',
      message: 'Check your inbox for a verification link, or contact support.',
      countsTowardLockout: false,
    };
  }

  if (status === 403 || rawMessage.includes('suspended') || rawMessage.includes('disabled')) {
    return {
      kind: 'suspended',
      title: 'Account suspended',
      message: formatAuthError(err, 'Your account has been suspended. Please contact support.'),
      countsTowardLockout: false,
    };
  }

  if (status === 400 && err?.message) {
    return {
      kind: 'validation',
      title: 'Check your details',
      message: formatAuthError(err, 'Please check your email and password and try again.'),
      countsTowardLockout: false,
    };
  }

  if (status >= 500) {
    return {
      kind: 'server',
      title: 'Sign-in is temporarily unavailable',
      message: 'Our server ran into a problem. Please try again in a moment.',
      countsTowardLockout: false,
    };
  }

  const remainingAttempts =
    typeof errorData?.remainingAttempts === 'number' ? errorData.remainingAttempts : null;

  return {
    kind: 'credentials',
    title: 'Incorrect sign-in details',
    message:
      remainingAttempts !== null
        ? `That email or password didn't match. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} left before a 15-minute lock.`
        : "That email or password didn't match. Try again or reset your password.",
    countsTowardLockout: true,
  };
}
