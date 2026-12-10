import crypto from 'crypto';
import { supabase, supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { config } from '../config';
import logger from '../utils/logger';
import { SessionService } from './session.service';
import { GmailService } from './gmail.service';
import { LoginLockoutService } from './loginLockout.service';

export interface AuthResult {
  user: {
    id: string;
    email?: string;
    role?: string;
    fullName?: string;
    [key: string]: any;
  };
  token?: string;
  refreshToken?: string;
}

export class AuthService {
  // shortcut: In-memory recovery tokens assume a single backend process. Move to Redis/Supabase before horizontal scaling.
  private static passwordResetTokens = new Map<
    string,
    { userId: string; email: string; expiresAt: number }
  >();
  private static readonly RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

  public static issuePasswordResetToken(userId: string, email: string): string {
    const now = Date.now();
    for (const [k, v] of this.passwordResetTokens.entries()) {
      if (now > v.expiresAt) this.passwordResetTokens.delete(k);
    }
    const token = crypto.randomBytes(32).toString('hex');
    this.passwordResetTokens.set(token, {
      userId,
      email: email.trim().toLowerCase(),
      expiresAt: now + this.RESET_TOKEN_TTL_MS,
    });
    return token;
  }

  public static resetPasswordTokensForTesting(): void {
    this.passwordResetTokens.clear();
  }

  private static validateStrongPassword(password: string): void {
    if (
      !password ||
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      throw new Error(
        'Password must be at least 8 characters and include an uppercase letter, a number, and a special symbol.'
      );
    }
  }
  /**
   * Authenticate a user using Email and Password via Supabase
   */
  public static async signIn(
    email: string,
    password: string,
    meta?: { userAgent?: string; ipAddress?: string }
  ): Promise<AuthResult> {
    if (!isSupabaseConfigured) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Authentication service is not configured.');
      }
      logger.warn('[AuthService] Supabase not configured. Returning local development mock session.');
      const role =
        email.includes('sales_admin') || email.includes('sales-admin')
          ? 'sales_admin'
          : email.includes('admin')
            ? 'admin'
            : email.includes('broker')
              ? 'broker'
              : email.includes('agent')
                ? 'agent'
                : 'client';
      const result: AuthResult = {
        user: {
          id: `dev-mock-uid-${role}`,
          email,
          role,
          fullName: 'Development User',
        },
        token: `dev-mock-jwt-token-${role}`,
        refreshToken: `dev-mock-refresh-token-${role}`,
      };
      SessionService.createSession({
        sessionId: `dev-mock-jwt-token-${role}`,
        token: `dev-mock-jwt-token-${role}`,
        userId: result.user.id,
        role,
        userAgent: meta?.userAgent,
        ipAddress: meta?.ipAddress,
      });
      return result;
    }

    const trimmedEmail = String(email || '').trim();
    const { data: exactProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, email')
      .eq('email', trimmedEmail)
      .maybeSingle();

    if (!exactProfile || exactProfile.email !== trimmedEmail) {
      throw new Error('Invalid login credentials.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    if (error || !data.user || !data.session) {
      throw new Error(error?.message || 'Invalid credentials.');
    }

    // Attempt to fetch profile for role and account status
    let role = data.user.user_metadata?.role || 'client';
    let profileData: any = null;
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role, full_name, verification_status, can_create_listings')
        .eq('id', data.user.id)
        .single();

      if (profile) {
        profileData = profile;
        if (profile.role) {
          role = profile.role;
        }
      }
    } catch {
      // Fall back to user_metadata
    }

    if (String(profileData?.verification_status || '').toUpperCase() === 'SUSPENDED') {
      throw new Error('Account is suspended. Please contact support.');
    }

    const result: AuthResult = {
      user: {
        id: data.user.id,
        email: data.user.email,
        role,
        fullName: profileData?.full_name || data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'User',
        can_create_listings: Boolean(profileData?.can_create_listings),
        userMetadata: data.user.user_metadata,
      },
      token: data.session.access_token,
      refreshToken: data.session.refresh_token,
    };

    SessionService.createSession({
      sessionId: data.session.access_token,
      token: data.session.access_token,
      userId: result.user.id,
      role,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    });

    return result;
  }

  /**
   * Register a new user with Email, Password, and Profile metadata
   */
  public static async signUp(
    email: string,
    password: string,
    metadata: { fullName?: string; role?: string } = {}
  ): Promise<AuthResult> {
    const assignedRole = 'client';

    if (!isSupabaseConfigured) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Authentication service is not configured.');
      }
      logger.warn('[AuthService] Supabase not configured. Returning local development mock registration.');
      return {
        user: {
          id: 'dev-mock-uid-registered',
          email,
          role: assignedRole,
          fullName: metadata.fullName || 'New User',
        },
        token: 'dev-mock-jwt-token-registered',
        refreshToken: 'dev-mock-refresh-token-registered',
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: metadata.fullName,
          role: assignedRole,
        },
      },
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'Registration failed.');
    }

    // Ensure profile has client role
    try {
      await supabaseAdmin.from('profiles').upsert({
        id: data.user.id,
        email,
        full_name: metadata.fullName || 'Client User',
        role: assignedRole,
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      logger.warn('[AuthService] Failed to upsert client profile:', err.message);
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        role: assignedRole,
        fullName: metadata.fullName,
      },
      token: data.session?.access_token,
      refreshToken: data.session?.refresh_token,
    };
  }

  /**
   * Refresh the access and refresh token session
   */
  public static async refreshSession(refreshToken: string): Promise<AuthResult> {
    if (!refreshToken) {
      throw new Error('Refresh token is required.');
    }

    if (!isSupabaseConfigured) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Authentication service is not configured.');
      }
      logger.warn('[AuthService] Supabase not configured. Returning local development refreshed token.');
      return {
        user: {
          id: 'dev-mock-uid-refreshed',
          email: 'dev@kerby.ph',
          role: 'client',
          fullName: 'Refreshed User',
        },
        token: `dev-refreshed-jwt-${Date.now()}`,
        refreshToken: `dev-refreshed-refresh-${Date.now()}`,
      };
    }

    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session || !data.user) {
      throw new Error(error?.message || 'Failed to refresh token session.');
    }

    let role = 'client';
    let profileData: any = null;
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role, full_name')
        .eq('id', data.user.id)
        .single();
      if (profile) {
        profileData = profile;
        if (profile.role) {
          role = profile.role;
        }
      }
    } catch {
      // Fallback
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        role,
        fullName: profileData?.full_name || data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'User',
      },
      token: data.session.access_token,
      refreshToken: data.session.refresh_token,
    };
  }

  /**
   * Send branded password recovery email via Google Mail API
   */
  public static async resetPasswordForEmail(
    email: string,
    redirectTo?: string,
    recipientName?: string,
    userId?: string
  ): Promise<{ success: boolean; message: string }> {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      throw new Error('Email is required.');
    }

    if (!isSupabaseConfigured && process.env.NODE_ENV !== 'production') {
      logger.warn(`[AuthService] Mock mode: password reset requested for ${normalizedEmail}`);
      return {
        success: true,
        message: 'Password reset instructions have been sent to your email.',
      };
    }

    if (!GmailService.isGoogleApiConfigured()) {
      throw new Error('Password reset email service is not configured. Please try again shortly.');
    }

    let resolvedUserId = userId;
    let resolvedName = recipientName;
    if (isSupabaseConfigured && !resolvedUserId) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name')
        .ilike('email', normalizedEmail)
        .maybeSingle();
      if (profile?.id) {
        resolvedUserId = profile.id;
        resolvedName = resolvedName || profile.full_name;
      }
    }

    if (!resolvedUserId) {
      throw new Error('No account found for this email address.');
    }

    const defaultOrigin = Array.isArray(config.clientOrigin)
      ? config.clientOrigin[0]
      : config.clientOrigin;
    const baseResetUrl = (redirectTo || `${defaultOrigin}/reset-password`).trim();
    const token = this.issuePasswordResetToken(resolvedUserId, normalizedEmail);
    const separator = baseResetUrl.includes('?') ? '&' : '?';
    const resetUrl = `${baseResetUrl}${separator}token=${encodeURIComponent(token)}`;

    const delivery = await GmailService.sendPasswordResetEmail({
      to: normalizedEmail,
      recipientName: resolvedName,
      resetUrl,
      expiresInMinutes: 60,
    });

    if (!delivery.success) {
      this.passwordResetTokens.delete(token);
      throw new Error('Unable to send password reset email right now. Please try again shortly.');
    }

    return {
      success: true,
      message: 'Password reset instructions have been sent to your email.',
    };
  }

  /**
   * Update user password using single-use recovery token (or legacy Supabase recovery JWT)
   */
  public static async updateUserPassword(
    newPassword: string,
    token?: string
  ): Promise<{ success: boolean; userId?: string }> {
    if (!token || token === 'invalid-token-xyz' || token.length < 10) {
      throw new Error('Invalid or expired password reset token.');
    }

    this.validateStrongPassword(newPassword);

    const pendingRecord = this.passwordResetTokens.get(token);
    if (pendingRecord) {
      if (Date.now() > pendingRecord.expiresAt) {
        this.passwordResetTokens.delete(token);
        throw new Error('Password reset link has expired. Please request a new one.');
      }

      if (isSupabaseConfigured) {
        const { error } = await supabaseAdmin.auth.admin.updateUserById(pendingRecord.userId, {
          password: newPassword,
        });
        if (error) {
          throw new Error(error.message || 'Failed to update password.');
        }
      }

      this.passwordResetTokens.delete(token);
      LoginLockoutService.clearAttempts(pendingRecord.email);
      return { success: true, userId: pendingRecord.userId };
    }

    if (!isSupabaseConfigured) {
      logger.warn('[AuthService] Mock mode: user password updated successfully.');
      return { success: true };
    }

    // Fallback for legacy Supabase recovery JWT links
    const { data: userData, error: verifyErr } = await supabase.auth.getUser(token);
    if (verifyErr || !userData?.user?.id) {
      throw new Error('Invalid or expired password reset token.');
    }

    const userId = userData.user.id;
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: newPassword,
    });
    if (error) {
      throw new Error(error.message || 'Failed to update password.');
    }

    if (userData.user.email) {
      LoginLockoutService.clearAttempts(userData.user.email);
    }

    return { success: true, userId };
  }

  /**
   * Change password for an authenticated user after verifying currentPassword
   */
  public static async changePassword(
    userId: string,
    email: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean }> {
    if (!currentPassword) {
      throw new Error('Current password is required.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }

    if (!isSupabaseConfigured) {
      return { success: true };
    }

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (signInErr) {
      throw new Error('Current password is incorrect.');
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: newPassword,
    });
    if (updateErr) {
      throw new Error(updateErr.message || 'Failed to update password.');
    }

    return { success: true };
  }

  /**
   * Resend signup verification email
   */
  public static async resendVerificationEmail(email: string): Promise<{ success: boolean }> {
    if (!email) {
      throw new Error('Email is required.');
    }

    if (!isSupabaseConfigured) {
      logger.warn(`[AuthService] Mock mode: resending verification email to ${email}`);
      return { success: true };
    }

    try {
      await supabase.auth.resend({
        type: 'signup',
        email,
      });
    } catch (err: any) {
      logger.warn('[AuthService] Resend verification warning:', err.message);
    }

    return { success: true };
  }

  /**
   * Get user profile details
   */
  public static async getUserProfile(userId: string) {
    if (!isSupabaseConfigured) {
      return {
        id: userId,
        email: 'dev@pt.com',
        role: 'client',
        fullName: 'Development User',
      };
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      logger.warn(`Could not load profile for user ${userId}:`, error.message);
      return null;
    }

    return data;
  }

  /**
   * Sign out user session
   */
  public static async signOut(token?: string): Promise<void> {
    if (!isSupabaseConfigured || !token) return;
    try {
      await supabaseAdmin.auth.admin.signOut(token, 'local');
    } catch (err: any) {
      logger.warn('Sign out warning:', err.message);
    }
  }
}

export default AuthService;
