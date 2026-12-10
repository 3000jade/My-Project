import crypto from 'crypto';
import { config } from '../config';

export interface WelcomeCredentialPayload {
  email: string;
  fullName: string;
  role: string;
  temporaryPassword: string;
}

export interface VerifiedWelcomeCredentialPayload extends WelcomeCredentialPayload {
  expiresAt: string;
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.CREDENTIAL_TOKEN_SECRET ||
    process.env.JWT_SECRET ||
    config.supabaseServiceRoleKey ||
    'hs-dev-welcome-credential-secret';
  return crypto.createHash('sha256').update(secret).digest();
}

export function createWelcomeCredentialToken(
  payload: WelcomeCredentialPayload,
  ttlMs: number = 24 * 60 * 60 * 1000
): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const envelope = JSON.stringify({
    email: payload.email,
    fullName: payload.fullName,
    role: payload.role,
    temporaryPassword: payload.temporaryPassword,
    exp: Date.now() + ttlMs,
  });

  const encrypted = Buffer.concat([cipher.update(envelope, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function verifyWelcomeCredentialToken(
  token: string
): { valid: true; data: VerifiedWelcomeCredentialPayload } | { valid: false; reason: 'expired' | 'invalid' } {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'invalid' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'invalid' };
  }

  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');

    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted);

    if (!parsed || typeof parsed.exp !== 'number' || !parsed.email || !parsed.temporaryPassword) {
      return { valid: false, reason: 'invalid' };
    }

    if (Date.now() > parsed.exp) {
      return { valid: false, reason: 'expired' };
    }

    return {
      valid: true,
      data: {
        email: String(parsed.email),
        fullName: String(parsed.fullName || ''),
        role: String(parsed.role || 'client'),
        temporaryPassword: String(parsed.temporaryPassword),
        expiresAt: new Date(parsed.exp).toISOString(),
      },
    };
  } catch {
    return { valid: false, reason: 'invalid' };
  }
}
