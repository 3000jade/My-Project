import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { GoogleAuthService } from '../services/googleAuth.service';
import { AgentRegistrationService } from '../services/agentRegistration.service';
import { SessionService } from '../services/session.service';
import { OtpService } from '../services/otp.service';
import { LoginLockoutService } from '../services/loginLockout.service';
import { InvitationService } from '../services/invitation.service';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { AuthenticatedRequest, invalidateAuthCache } from '../middleware/auth.middleware';
import { verifyWelcomeCredentialToken } from '../utils/credentialToken.utils';
import type { ApiResponse } from '../types/api';

export class AuthController {
  /**
   * POST /api/auth/identify
   * Neutral email normalization check (does not reveal whether an email is already registered or invited
   * to prevent account and invitation enumeration).
   */
  public static async identifyEmail(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const normalizedEmail = String(req.body.email || '').trim().toLowerCase();

      if (!normalizedEmail) {
        res.status(400).json({
          success: false,
          error: 'Please enter an email address.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { status: 'ok', email: normalizedEmail },
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Unable to check email right now. Please try again.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle Google OAuth authentication
   */
  public static async googleAuth(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { idToken, role } = req.body;

      if (!idToken) {
        res.status(400).json({
          success: false,
          error: 'Google ID token is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const authData = await GoogleAuthService.verifyAndAuthenticate(idToken, role);

      if (authData?.token && authData?.user?.id) {
        SessionService.createSession({
          sessionId: authData.token,
          token: authData.token,
          userId: authData.user.id,
          role: authData.user.role || role || 'client',
          userAgent: (req.headers?.['user-agent'] as string) || 'Unknown Device',
          ipAddress: req.ip || (req.headers?.['x-forwarded-for'] as string) || 'Unavailable',
        });
      }

      res.status(200).json({
        success: true,
        data: authData,
        message: 'Google authentication successful.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isSuspended = String(err?.message || '').toLowerCase().includes('suspended');
      res.status(isSuspended ? 403 : 401).json({
        success: false,
        error: err.message || 'Google authentication failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle user login
   */
  public static async login(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          error: 'Email and password are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const lockStatus = LoginLockoutService.checkLockout(email);
      if (lockStatus.locked) {
        res.setHeader('Retry-After', String(lockStatus.retryAfterSeconds));
        res.status(429).json({
          success: false,
          error: 'Too many failed sign-in attempts. This email is temporarily locked for 15 minutes.',
          data: {
            code: 'ACCOUNT_LOCKED',
            retryAfterSeconds: lockStatus.retryAfterSeconds,
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const authData = await AuthService.signIn(email, password, {
        userAgent: (req.headers?.['user-agent'] as string) || 'Unknown Device',
        ipAddress: req.ip || (req.headers?.['x-forwarded-for'] as string) || 'Unavailable',
      });

      LoginLockoutService.clearAttempts(email);

      res.status(200).json({
        success: true,
        data: authData,
        message: 'Authentication successful.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isSuspended = String(err?.message || '').toLowerCase().includes('suspended');
      if (isSuspended) {
        res.status(403).json({
          success: false,
          error: err.message || 'Account is suspended.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const attemptResult = LoginLockoutService.recordFailedAttempt(req.body?.email);
      if (attemptResult.locked) {
        res.setHeader('Retry-After', String(attemptResult.retryAfterSeconds));
        res.status(429).json({
          success: false,
          error: 'Too many failed sign-in attempts. This email is temporarily locked for 15 minutes.',
          data: {
            code: 'ACCOUNT_LOCKED',
            retryAfterSeconds: attemptResult.retryAfterSeconds,
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(401).json({
        success: false,
        error: err.message || 'Invalid credentials.',
        data: { remainingAttempts: attemptResult.remainingAttempts },
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle user registration
   */
  public static async register(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, password, fullName, role } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          error: 'Email and password are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const authData = await AuthService.signUp(email, password, { fullName, role });

      res.status(201).json({
        success: true,
        data: authData,
        message: 'User registered successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Registration failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle invited agent registration
   * POST /api/auth/register-agent
   */
  public static async registerAgent(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const result = await AgentRegistrationService.registerInvitedAgent(req.body);

      res.status(201).json({
        success: true,
        data: result,
        message: result.message,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Agent registration failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/register-otp/initiate
   * Validates registration details and dispatches a 6-digit email OTP.
   */
  public static async initiateRegistrationOtp(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, password, fullName, phone, channel = 'email', role } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          error: 'Email address is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (isSupabaseConfigured) {
        const { data: existing } = await supabaseAdmin
          .from('profiles')
          .select('id, email')
          .ilike('email', normalizedEmail)
          .maybeSingle();

        if (existing) {
          res.status(409).json({
            success: false,
            error: 'An account with this email address already exists.',
            timestamp: new Date().toISOString(),
          });
          return;
        }

        const activeInvite = await InvitationService.findActiveByEmail(normalizedEmail);
        if (activeInvite) {
          res.status(409).json({
            success: false,
            error: 'This email already has a pending invitation. Please use the invite link sent to your inbox.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const otpResult = await OtpService.generateRegistrationOtp(email, {
        fullName,
        password,
        phone,
        channel,
        role: role || 'client',
      });

      const targetLabel = otpResult.channel === 'phone' ? 'phone number via SMS' : 'email address';

      res.status(200).json({
        success: true,
        data: {
          email: email.trim().toLowerCase(),
          phone: phone ? String(phone).trim() : undefined,
          channel: otpResult.channel,
          cooldownSeconds: otpResult.cooldownSeconds,
        },
        message: `We sent a 6-digit verification code to your ${targetLabel}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Failed to initiate verification code.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Shared helper: creates or finalizes a verified client account in Supabase + profiles
   * without ever overwriting an existing user's password or demoting a non-client role.
   */
  private static async provisionVerifiedClientAccount(params: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    avatarDataUrl?: string;
    supabaseUserId?: string;
    req: Request;
  }): Promise<any> {
    const normalizedEmail = params.email.trim().toLowerCase();
    const { password, fullName, phone, avatarDataUrl, supabaseUserId, req } = params;

    let authData: any = null;
    if (isSupabaseConfigured) {
      // Never overwrite an already-registered account or demote an existing staff role
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id, role, phone, verification_status')
        .ilike('email', normalizedEmail)
        .maybeSingle();

      if (existingProfile) {
        const isExistingDifferentUser = !supabaseUserId || existingProfile.id !== supabaseUserId;
        const isStaffRole = existingProfile.role && existingProfile.role !== 'client';
        const isAlreadyCompletedClient =
          Boolean(existingProfile.phone) &&
          String(existingProfile.verification_status || '').toUpperCase() === 'VERIFIED';

        if (isExistingDifferentUser || isStaffRole || isAlreadyCompletedClient) {
          const conflictErr: any = new Error(
            'An account with this email address already exists. Please sign in.'
          );
          conflictErr.statusCode = 409;
          throw conflictErr;
        }
      }

      let userId: string | null = supabaseUserId || null;
      if (userId) {
        const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            role: 'client',
            ...(avatarDataUrl ? { avatar_url: avatarDataUrl } : {}),
          },
        });
        if (updateErr) {
          throw new Error(updateErr.message || 'Unable to finalize account.');
        }
      } else {
        const { data: createData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            role: 'client',
            ...(avatarDataUrl ? { avatar_url: avatarDataUrl } : {}),
          },
        });
        if (createData?.user) {
          userId = createData.user.id;
        } else if (createErr) {
          const msg = String(createErr.message || '').toLowerCase();
          if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
            const conflictErr: any = new Error(
              'An account with this email address already exists. Please sign in.'
            );
            conflictErr.statusCode = 409;
            throw conflictErr;
          }
          throw createErr;
        }
      }

      if (userId) {
        const profilePayload: Record<string, any> = {
          id: userId,
          email: normalizedEmail,
          full_name: fullName,
          role: 'client',
          verification_status: 'VERIFIED',
          updated_at: new Date().toISOString(),
        };
        if (phone) profilePayload.phone = phone;
        if (avatarDataUrl) profilePayload.avatar_url = avatarDataUrl;

        const { error: upsertErr } = await supabaseAdmin.from('profiles').upsert(profilePayload);
        if (upsertErr) {
          throw new Error(upsertErr.message || 'Unable to save user profile.');
        }

        authData = await AuthService.signIn(normalizedEmail, password, {
          userAgent: (req.headers['user-agent'] as string) || 'Unknown Device',
          ipAddress: req.ip || (req.headers['x-forwarded-for'] as string) || 'Unavailable',
        });
      }
    } else {
      authData = await AuthService.signUp(normalizedEmail, password, {
        fullName,
        role: 'client',
      });
    }

    if (authData?.user) {
      authData.user = {
        ...authData.user,
        fullName: authData.user.fullName || fullName,
        ...(phone ? { phone: authData.user.phone || phone } : {}),
        ...(avatarDataUrl ? { avatarUrl: avatarDataUrl } : {}),
      };
    }

    if (authData?.token && authData?.user?.id) {
      SessionService.createSession({
        sessionId: authData.token,
        token: authData.token,
        userId: authData.user.id,
        role: authData.user.role || 'client',
        userAgent: (req.headers['user-agent'] as string) || 'Unknown Device',
        ipAddress: req.ip || (req.headers['x-forwarded-for'] as string) || 'Unavailable',
      });
    }

    return authData;
  }

  /**
   * POST /api/auth/register-otp/verify
   * Verifies the 6-digit OTP, creates the account, and returns authenticated tokens.
   */
  public static async verifyRegistrationOtp(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, otp, password: bodyPassword, fullName: bodyFullName, phone: bodyPhone } = req.body;

      const verifyResult = await OtpService.verifyRegistrationOtp(email, otp);
      if (!verifyResult.valid) {
        res.status(400).json({
          success: false,
          error: verifyResult.reason || 'Invalid verification code.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const finalFullName = bodyFullName || verifyResult.payload?.fullName || 'Client User';
      const finalPassword = bodyPassword || verifyResult.payload?.password;
      const finalPhone = bodyPhone || verifyResult.payload?.phone;

      if (!finalPassword) {
        res.status(400).json({
          success: false,
          error: 'Passphrase is required to complete account registration.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const authData = await AuthController.provisionVerifiedClientAccount({
        email,
        password: finalPassword,
        fullName: finalFullName,
        phone: finalPhone,
        supabaseUserId: verifyResult.supabaseUserId,
        req,
      });

      res.status(201).json({
        success: true,
        data: authData,
        message: 'Account successfully verified and registered.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 400).json({
        success: false,
        error: err.message || 'OTP verification failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/register-otp/verify-email
   * Verifies the 6-digit email OTP first and returns a short-lived verification token.
   */
  public static async verifyRegistrationEmail(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, otp } = req.body;
      const result = await OtpService.verifyEmailAndIssueTicket(email, otp);

      if (!result.valid || !result.verificationToken) {
        res.status(400).json({
          success: false,
          error: result.reason || 'Invalid verification code.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          email: String(email).trim().toLowerCase(),
          verificationToken: result.verificationToken,
          expiresInSeconds: result.expiresInSeconds || 900,
        },
        message: 'Email verified successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Email verification failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/register-otp/complete
   * Validates the verified-email ticket, creates the client account, clears the ticket on success, and returns live tokens.
   */
  public static async completeRegistration(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, verificationToken, phone, fullName, password, avatarDataUrl } = req.body;
      const normalizedEmail = String(email || '').trim().toLowerCase();

      const ticketCheck = OtpService.validateVerificationTicket(normalizedEmail, verificationToken);
      if (!ticketCheck.valid) {
        res.status(ticketCheck.expired ? 410 : 400).json({
          success: false,
          error: ticketCheck.reason || 'Email verification expired. Please request a new code.',
          data: ticketCheck.expired ? { code: 'VERIFICATION_EXPIRED' } : undefined,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const authData = await AuthController.provisionVerifiedClientAccount({
        email: normalizedEmail,
        password,
        fullName: String(fullName || '').trim(),
        phone: String(phone || '').trim(),
        avatarDataUrl,
        supabaseUserId: ticketCheck.supabaseUserId,
        req,
      });

      OtpService.clearVerificationTicket(normalizedEmail);

      res.status(201).json({
        success: true,
        data: authData,
        message: 'Account created successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 400).json({
        success: false,
        error: err.message || 'Unable to create your account right now. Please try again.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/register-otp/resend
   * Resends a fresh 6-digit OTP code to the provided email address.
   */
  public static async resendRegistrationOtp(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, channel } = req.body;
      if (!email) {
        res.status(400).json({
          success: false,
          error: 'Email address is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const resendResult = await OtpService.resendRegistrationOtp(email, channel);

      res.status(200).json({
        success: true,
        data: {
          email: email.trim().toLowerCase(),
          channel: resendResult.channel,
          cooldownSeconds: resendResult.cooldownSeconds,
        },
        message: `We sent a fresh 6-digit code to your ${resendResult.channel === 'phone' ? 'phone' : 'email'}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Unable to resend verification code.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle retrieving currently authenticated user profile
   */
  public static async getMe(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const profile = await AuthService.getUserProfile(user.id);

      const fullName =
        profile?.full_name ||
        user.user_metadata?.full_name ||
        profile?.email?.split('@')[0] ||
        user.email?.split('@')[0] ||
        'User';

      const enrichedUser = {
        ...user,
        fullName,
        can_create_listings: Boolean(profile?.can_create_listings),
      };

      res.status(200).json({
        success: true,
        data: {
          user: enrichedUser,
          profile,
        },
        message: 'User session verified.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Could not retrieve user profile.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle user logout
   */
  public static async logout(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : undefined;
      const userId = (req as AuthenticatedRequest).user?.id;
      if (token) {
        await SessionService.revokeSessionAsync({
          sessionId: token,
          requestingUserId: userId,
          reason: 'user_logout',
        });
      }
      if (userId) invalidateAuthCache(userId);
      await AuthService.signOut(token);

      res.status(200).json({
        success: true,
        message: 'Logged out successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Logout failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/heartbeat
   * Informational presence heartbeat (does not reset idle timeout)
   */
  public static async heartbeat(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : '';
    const userId = req.user?.id || 'anonymous';
    const valid = await SessionService.recordHeartbeatAsync(token, userId);

    res.status(valid ? 200 : 401).json({
      success: valid,
      data: { online: valid },
      message: valid ? 'Presence heartbeat recorded.' : 'Session expired.',
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * POST /api/auth/extend-session
   * Authenticated user-confirmed session extension ("Stay signed in")
   */
  public static async extendSession(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : '';
      if (!token) {
        res.status(401).json({
          success: false,
          error: 'Authentication token required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await SessionService.extendSessionAsync(token);
      if (!result.valid) {
        res.status(401).json({
          success: false,
          error: `Cannot extend session: ${result.reason || 'Session expired or revoked.'}`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          idleExpiresAt: result.session?.idleExpiresAt,
          absoluteExpiresAt: result.session?.absoluteExpiresAt,
        },
        message: 'Session successfully extended.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Session extension failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/refresh
   * Token refresh rotation maintaining original absolute session expiration
   */
  public static async refreshSession(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const authHeader = req.headers.authorization;
      const oldToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : '';

      if (!refreshToken) {
        res.status(400).json({
          success: false,
          error: 'Refresh token is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Invariant check: If old session was tracked, verify it is still valid without extending idle timeout (isHeartbeat = true)
      if (oldToken) {
        const existingCheck = await SessionService.validateSessionAsync(oldToken, Date.now(), true);
        if (!existingCheck.valid) {
          res.status(401).json({
            success: false,
            error: `Refresh rejected: ${existingCheck.reason || 'Session invalid or revoked'}`,
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const authData = await AuthService.refreshSession(refreshToken);

      if (authData?.token && authData?.user?.id) {
        const existing = await SessionService.getSessionAsync(oldToken);
        if (oldToken && existing) {
          const rotated = await SessionService.rotateSessionAsync(
            oldToken,
            authData.token,
            authData.user.id,
            authData.user.role || 'client'
          );
          if (!rotated.valid) {
            res.status(401).json({
              success: false,
              error: `Refresh rejected: ${rotated.reason || 'Session invalid or revoked'}`,
              timestamp: new Date().toISOString(),
            });
            return;
          }
        } else {
          await SessionService.createSessionAsync({
            sessionId: authData.token,
            token: authData.token,
            userId: authData.user.id,
            role: authData.user.role || 'client',
            userAgent: (req.headers['user-agent'] as string) || 'Unknown Device',
            ipAddress: req.ip || (req.headers['x-forwarded-for'] as string) || 'Unavailable',
          });
        }
      }

      res.status(200).json({
        success: true,
        data: authData,
        message: 'Token session refreshed successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(401).json({
        success: false,
        error: err.message || 'Token refresh failed.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/forgot-password
   * Request password recovery email
   */
  public static async forgotPassword(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, redirectTo } = req.body;
      const normalizedEmail = String(email || '').trim().toLowerCase();

      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({
          success: false,
          error: 'Please enter a valid email address.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      let profileId: string | undefined;
      let profileName: string | undefined;

      if (isSupabaseConfigured) {
        const { data: existingProfile } = await supabaseAdmin
          .from('profiles')
          .select('id, full_name')
          .ilike('email', normalizedEmail)
          .maybeSingle();

        if (!existingProfile) {
          res.status(404).json({
            success: false,
            error: 'No account found for this email address.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        profileId = existingProfile.id;
        profileName = existingProfile.full_name;
      }

      await AuthService.resetPasswordForEmail(normalizedEmail, redirectTo, profileName, profileId);

      res.status(200).json({
        success: true,
        message: 'Password reset instructions have been sent to your email.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: 'Unable to process password reset request.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/reset-password
   * Complete password update using recovery session
   */
  public static async resetPassword(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { newPassword, token } = req.body;

      if (!newPassword || newPassword.length < 8) {
        res.status(400).json({
          success: false,
          error: 'New password must be at least 8 characters long.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updateResult = await AuthService.updateUserPassword(newPassword, token);

      if (updateResult.userId) {
        await SessionService.revokeAllUserSessionsAsync(updateResult.userId, 'password_reset');
        invalidateAuthCache(updateResult.userId);
      } else if (token) {
        await SessionService.revokeSessionAsync({
          sessionId: token,
          reason: 'password_reset',
        });
      }

      res.status(200).json({
        success: true,
        message: 'Password has been successfully updated. Please sign in with your new credentials.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Failed to reset password.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/change-password
   * Authenticated user password change
   */
  public static async changePassword(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const user = req.user;
      const { currentPassword, newPassword } = req.body;

      if (!user?.id || !user?.email) {
        res.status(401).json({
          success: false,
          error: 'Authentication required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      await AuthService.changePassword(user.id, user.email, currentPassword, newPassword);

      res.status(200).json({
        success: true,
        message: 'Password successfully updated.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Failed to change password.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/resend-verification
   * Resend account verification email
   */
  public static async resendVerification(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          error: 'Email address is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      await AuthService.resendVerificationEmail(email);

      res.status(200).json({
        success: true,
        message: 'If the account exists and is unverified, a new verification email has been sent.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: 'Failed to process verification resend request.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/auth/sessions
   * List active sessions for authenticated user
   */
  public static async listSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const userId = req.user?.id;
      const authHeader = req.headers.authorization;
      const currentToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : '';

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const sessions = await SessionService.getUserSessionsAsync(userId, currentToken);

      res.status(200).json({
        success: true,
        data: { sessions },
        message: 'Active sessions retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve active sessions.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/auth/sessions/:sessionId
   * Revoke a specific session
   */
  public static async revokeSession(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const rawSessionId = req.params.sessionId;
      const sessionId = Array.isArray(rawSessionId) ? rawSessionId[0] : rawSessionId;
      const requestingUserId = req.user?.id;

      if (!sessionId) {
        res.status(400).json({
          success: false,
          error: 'Session ID is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const session = await SessionService.getSessionAsync(sessionId);
      if (!session || session.revokedAt) {
        res.status(404).json({
          success: false,
          error: 'Session not found or already revoked.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (requestingUserId && session.userId !== requestingUserId) {
        res.status(403).json({
          success: false,
          error: 'Forbidden: You are not authorized to revoke this session.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const revoked = await SessionService.revokeSessionAsync({
        sessionId,
        requestingUserId,
        reason: 'user_manual_revoke',
      });
      if (revoked && requestingUserId) invalidateAuthCache(requestingUserId);

      res.status(200).json({
        success: revoked,
        message: revoked ? 'Session revoked successfully.' : 'Failed to revoke session.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to revoke session.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/auth/revoke-all
   * All-device session revocation path
   */
  public static async revokeAllSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: 'Authentication required.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const revokedCount = await SessionService.revokeAllUserSessionsAsync(userId, 'all_device_revocation');
    invalidateAuthCache(userId);
    res.status(200).json({
      success: true,
      data: { revokedCount },
      message: 'All device sessions revoked.',
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Public token verification for newly created accounts to reveal & copy their temporary password
   * GET /api/auth/welcome-credentials/:token
   */
  public static async getWelcomeCredentials(req: Request, res: Response<ApiResponse>): Promise<void> {
    const rawToken = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
    const verification = verifyWelcomeCredentialToken(rawToken);

    if (!verification.valid) {
      const isExpired = verification.reason === 'expired';
      res.status(isExpired ? 410 : 400).json({
        success: false,
        error: isExpired
          ? 'This credential link has expired. Please use Forgot Password on the Sign In page or contact your administrator.'
          : 'This credential link is invalid.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: verification.data,
      timestamp: new Date().toISOString(),
    });
  }
}

export default AuthController;
