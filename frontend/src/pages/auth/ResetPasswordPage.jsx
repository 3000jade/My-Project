import { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { authService } from '@/services/authService';
import AuthShowcasePanel from '@/components/auth/smart-auth/AuthShowcasePanel';
import {
  evaluatePasswordStrength,
  formatAuthError,
} from '@/components/auth/smart-auth/smartAuthHelpers';
import { AppMotionProvider, fadeSlideReveal } from '@/lib/motion';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { Spinner } from '@/components/ui/spinner';

const PRIMARY_BUTTON_CLASS =
  'w-full h-12 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold text-base normal-case tracking-normal gap-2';

const INPUT_GROUP_CLASS =
  'h-12 rounded-lg border border-outline bg-surface shadow-none has-[[data-slot=input-group-control]:focus-visible]:border-primary has-[[data-slot=input-group-control]:focus-visible]:ring-2 has-[[data-slot=input-group-control]:focus-visible]:ring-primary/20';

const INPUT_GROUP_ERROR_CLASS =
  'h-12 rounded-lg border border-red-600 bg-surface shadow-none has-[[data-slot=input-group-control]:focus-visible]:border-red-600 has-[[data-slot=input-group-control]:focus-visible]:ring-2 has-[[data-slot=input-group-control]:focus-visible]:ring-red-600/20';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ password: '', confirm: '' });
  const [authError, setAuthError] = useState('');

  // Extract recovery token from URL query param or hash fragment (e.g. Supabase redirect)
  useEffect(() => {
    const queryToken = searchParams.get('token');
    if (queryToken) {
      setToken(queryToken);
      return;
    }

    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.substring(1);
      const params = new URLSearchParams(hash);
      const hashToken = params.get('access_token') || params.get('token');
      if (hashToken) {
        setToken(hashToken);
      }
    }
  }, [searchParams]);

  const passwordStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const handleCapsLockCheck = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (!token) {
      setAuthError('This password reset link is invalid or expired. Please request a new one.');
      return;
    }

    const nextFieldErrors = { password: '', confirm: '' };
    if (!passwordStrength.allMet) {
      nextFieldErrors.password =
        'Password must meet all 4 rules (8+ characters, 1 uppercase letter, 1 number, 1 special symbol).';
    }
    if (newPassword !== confirmPassword) {
      nextFieldErrors.confirm = 'Passwords do not match. Please re-enter.';
    }

    if (nextFieldErrors.password || nextFieldErrors.confirm) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({ password: '', confirm: '' });
    setLoading(true);
    try {
      await authService.resetPassword({ token, newPassword });
      setSuccess(true);
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch (err) {
      setAuthError(
        formatAuthError(err, 'Failed to reset password. The link may have expired.')
      );
    } finally {
      setLoading(false);
    }
  };

  const passwordMismatch = Boolean(confirmPassword && newPassword !== confirmPassword);

  return (
    <AppMotionProvider>
      <main className="min-h-screen w-full bg-background text-on-surface font-sans flex flex-col lg:flex-row">
        <AuthShowcasePanel />

        <section className="w-full lg:w-1/2 min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:p-8 bg-background">
          <div className="w-full max-w-lg mx-auto flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate('/login')}
              className="h-11 px-2 text-on-surface-variant hover:text-on-surface normal-case tracking-normal font-medium text-sm gap-2"
            >
              <ArrowLeft className="size-4" />
              <span>Back to sign in</span>
            </Button>
          </div>

          <div className="w-full max-w-lg mx-auto my-auto py-4">
            <motion.div {...fadeSlideReveal}>
              <Card className="bg-surface border border-outline rounded-xl shadow-xs">
                <CardHeader className="px-6 pt-6 pb-2 sm:px-8 sm:pt-8 sm:pb-2 flex flex-col gap-4">
                  <Link
                    to="/"
                    aria-label="Human Shelter Realty"
                    className="inline-flex items-center self-start rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    <img
                      src="/images/human-shelter-logo.webp"
                      alt="Human Shelter Realty"
                      className="h-12 w-auto object-contain"
                    />
                  </Link>

                  <div className="flex flex-col gap-1">
                    <CardTitle className="text-2xl sm:text-h1 font-bold tracking-tight text-on-surface">
                      Create new password
                    </CardTitle>
                    <CardDescription className="text-base text-on-surface-variant">
                      {success
                        ? 'Your password has been updated.'
                        : !token
                          ? 'Your reset link is missing or expired.'
                          : 'Choose a new password for your Human Shelter account.'}
                    </CardDescription>
                  </div>

                  <AnimatePresence initial={false}>
                    {success ? (
                      <motion.div
                        key="reset-success"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <Alert variant="teal" aria-live="polite" className="rounded-lg py-2 px-4 [&>svg]:top-2">
                          <CheckCircle2 className="size-4" />
                          <AlertTitle className="text-sm font-semibold">Password updated</AlertTitle>
                          <AlertDescription className="text-xs leading-snug">
                            You can now sign in with your new password.
                          </AlertDescription>
                        </Alert>
                      </motion.div>
                    ) : !token ? (
                      <motion.div
                        key="missing-token"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <Alert
                          variant="destructive"
                          aria-live="assertive"
                          className="rounded-lg py-2 px-4 [&>svg]:top-2"
                        >
                          <AlertCircle className="size-4" />
                          <AlertTitle className="text-sm font-semibold">Reset link unavailable</AlertTitle>
                          <AlertDescription className="text-xs leading-snug">
                            No recovery token was found in this link. Reset links are single-use and expire after 1 hour.
                          </AlertDescription>
                        </Alert>
                      </motion.div>
                    ) : authError ? (
                      <motion.div
                        key="reset-error"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <Alert
                          variant="destructive"
                          aria-live="assertive"
                          className="rounded-lg py-2 px-4 [&>svg]:top-2"
                        >
                          <AlertCircle className="size-4" />
                          <AlertTitle className="text-sm font-semibold">Could not update password</AlertTitle>
                          <AlertDescription className="text-xs leading-snug">
                            {authError}
                          </AlertDescription>
                        </Alert>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </CardHeader>

                <CardContent className="px-6 pb-6 pt-2 sm:px-8 sm:pb-8 sm:pt-2 flex flex-col gap-4">
                  {success ? (
                    <Button
                      type="button"
                      onClick={() => navigate('/login')}
                      className={PRIMARY_BUTTON_CLASS}
                    >
                      <span>Continue to Sign In</span>
                      <ArrowRight className="size-5" />
                    </Button>
                  ) : !token ? (
                    <div className="flex flex-col gap-4">
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        Request a fresh link and open it directly from your email inbox.
                      </p>
                      <Button
                        type="button"
                        onClick={() => navigate('/forgot-password')}
                        className={PRIMARY_BUTTON_CLASS}
                      >
                        <span>Request New Reset Link</span>
                        <ArrowRight className="size-5" />
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                      <FieldGroup className="gap-4">
                        <Field className="gap-2" data-invalid={Boolean(fieldErrors.password)}>
                          <div className="flex items-center justify-between gap-2">
                            <FieldLabel
                              htmlFor="reset-new-password"
                              className="text-base font-medium text-on-surface"
                            >
                              New password
                            </FieldLabel>
                            <AnimatePresence>
                              {capsLockOn && (
                                <motion.span
                                  key="caps-lock"
                                  initial={{ opacity: 0, scale: 0.95 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.95 }}
                                  transition={{ duration: 0.15 }}
                                  className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-sm"
                                >
                                  Caps Lock on
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </div>

                          <InputGroup
                            className={
                              fieldErrors.password ? INPUT_GROUP_ERROR_CLASS : INPUT_GROUP_CLASS
                            }
                          >
                            <InputGroupInput
                              id="reset-new-password"
                              type={showNewPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              autoFocus
                              disabled={loading}
                              aria-invalid={Boolean(fieldErrors.password)}
                              aria-describedby={
                                fieldErrors.password ? 'reset-password-error' : undefined
                              }
                              value={newPassword}
                              onChange={(e) => {
                                setNewPassword(e.target.value);
                                if (fieldErrors.password) {
                                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                                }
                                if (authError) setAuthError('');
                              }}
                              onKeyUp={handleCapsLockCheck}
                              placeholder="At least 8 characters"
                              className="h-12 px-4 text-base text-on-surface placeholder:text-on-surface-variant"
                              required
                            />
                            <InputGroupAddon align="inline-end">
                              <InputGroupButton
                                size="icon-sm"
                                onClick={() => setShowNewPassword((prev) => !prev)}
                                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                                className="size-10 rounded-lg text-on-surface-variant hover:text-on-surface"
                              >
                                {showNewPassword ? (
                                  <EyeOff className="size-5" />
                                ) : (
                                  <Eye className="size-5" />
                                )}
                              </InputGroupButton>
                            </InputGroupAddon>
                          </InputGroup>

                          {fieldErrors.password && (
                            <p id="reset-password-error" className="text-xs font-medium text-red-600">
                              {fieldErrors.password}
                            </p>
                          )}

                          {newPassword && (
                            <div className="flex flex-col gap-2 pt-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-on-surface-variant">Password strength</span>
                                <span className={cn('font-semibold', passwordStrength.tone)}>
                                  {passwordStrength.label}
                                </span>
                              </div>
                              <ul className="grid grid-cols-2 gap-1 text-xs text-on-surface-variant">
                                {passwordStrength.rules.map((rule) => (
                                  <li
                                    key={rule.id}
                                    className={cn(
                                      'inline-flex items-center gap-1',
                                      rule.met && 'text-emerald-700 font-medium'
                                    )}
                                  >
                                    <Check
                                      className={cn(
                                        'size-3 shrink-0',
                                        rule.met ? 'opacity-100' : 'opacity-30'
                                      )}
                                    />
                                    <span>{rule.label}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </Field>

                        <Field
                          className="gap-2"
                          data-invalid={Boolean(fieldErrors.confirm || passwordMismatch)}
                        >
                          <FieldLabel
                            htmlFor="reset-confirm-password"
                            className="text-base font-medium text-on-surface"
                          >
                            Confirm new password
                          </FieldLabel>

                          <InputGroup
                            className={
                              fieldErrors.confirm || passwordMismatch
                                ? INPUT_GROUP_ERROR_CLASS
                                : INPUT_GROUP_CLASS
                            }
                          >
                            <InputGroupInput
                              id="reset-confirm-password"
                              type={showConfirmPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              disabled={loading}
                              aria-invalid={Boolean(fieldErrors.confirm || passwordMismatch)}
                              aria-describedby={
                                fieldErrors.confirm || passwordMismatch
                                  ? 'reset-confirm-error'
                                  : undefined
                              }
                              value={confirmPassword}
                              onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                if (fieldErrors.confirm) {
                                  setFieldErrors((prev) => ({ ...prev, confirm: '' }));
                                }
                                if (authError) setAuthError('');
                              }}
                              onKeyUp={handleCapsLockCheck}
                              placeholder="Re-enter your new password"
                              className="h-12 px-4 text-base text-on-surface placeholder:text-on-surface-variant"
                              required
                            />
                            <InputGroupAddon align="inline-end">
                              <InputGroupButton
                                size="icon-sm"
                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                                aria-label={
                                  showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                                }
                                className="size-10 rounded-lg text-on-surface-variant hover:text-on-surface"
                              >
                                {showConfirmPassword ? (
                                  <EyeOff className="size-5" />
                                ) : (
                                  <Eye className="size-5" />
                                )}
                              </InputGroupButton>
                            </InputGroupAddon>
                          </InputGroup>

                          {(fieldErrors.confirm || passwordMismatch) && (
                            <p id="reset-confirm-error" className="text-xs font-medium text-red-600">
                              {fieldErrors.confirm || 'Passwords do not match.'}
                            </p>
                          )}
                        </Field>
                      </FieldGroup>

                      <Button
                        type="submit"
                        disabled={loading || !passwordStrength.allMet || !confirmPassword || passwordMismatch}
                        className={PRIMARY_BUTTON_CLASS}
                      >
                        {loading ? (
                          <>
                            <Spinner size="sm" className="text-white" />
                            <span>Updating password...</span>
                          </>
                        ) : (
                          <>
                            <span>Update Password</span>
                            <ArrowRight className="size-5" />
                          </>
                        )}
                      </Button>
                    </form>
                  )}

                  <p className="pt-4 border-t border-outline text-center text-sm text-on-surface-variant">
                    Back to your account?{' '}
                    <Link
                      to="/login"
                      className="font-semibold text-primary hover:text-primary-hover hover:underline"
                    >
                      Sign in
                    </Link>
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <p className="text-center text-sm text-on-surface-variant max-w-lg mx-auto">
            Need help signing in?{' '}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              Contact support
            </Link>
          </p>
        </section>
      </main>
    </AppMotionProvider>
  );
}
