import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { authService } from '@/services/authService';
import AuthShowcasePanel from '@/components/auth/smart-auth/AuthShowcasePanel';
import {
  formatAuthError,
  suggestEmailCorrection,
} from '@/components/auth/smart-auth/smartAuthHelpers';
import { AppMotionProvider, fadeSlideReveal } from '@/lib/motion';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';

const PRIMARY_BUTTON_CLASS =
  'w-full h-12 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold text-base normal-case tracking-normal gap-2';

const INPUT_CLASS =
  'h-12 px-4 rounded-lg border-outline bg-surface text-base text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20';

const INPUT_ERROR_CLASS =
  'border-red-600 focus-visible:border-red-600 focus-visible:ring-2 focus-visible:ring-red-600/20';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [authError, setAuthError] = useState('');

  const emailSuggestion = useMemo(() => suggestEmailCorrection(email), [email]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldError('');
    setAuthError('');

    const trimmed = String(email || '').trim();
    if (!trimmed) {
      setFieldError('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError('Enter a valid email address (for example, name@example.com).');
      return;
    }

    setLoading(true);
    try {
      const redirectUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
      await authService.forgotPassword(trimmed, redirectUrl);
      setSubmitted(true);
    } catch (err) {
      setAuthError(
        formatAuthError(err, 'Unable to send the reset link right now. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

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
                      Reset your password
                    </CardTitle>
                    <CardDescription className="text-base text-on-surface-variant">
                      {submitted
                        ? 'Check your email for the next step.'
                        : 'Enter your email address and we will send you a reset link.'}
                    </CardDescription>
                  </div>

                  <AnimatePresence initial={false}>
                    {submitted ? (
                      <motion.div
                        key="reset-sent"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <Alert variant="teal" aria-live="polite" className="rounded-lg py-2 px-4 [&>svg]:top-2">
                          <CheckCircle2 className="size-4" />
                          <AlertTitle className="text-sm font-semibold">Reset link sent</AlertTitle>
                          <AlertDescription className="text-xs leading-snug">
                            We sent password reset instructions to your email. Check your inbox and spam folder.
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
                          <AlertTitle className="text-sm font-semibold">Could not send link</AlertTitle>
                          <AlertDescription className="text-xs leading-snug">
                            {authError}
                          </AlertDescription>
                        </Alert>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </CardHeader>

                <CardContent className="px-6 pb-6 pt-2 sm:px-8 sm:pb-8 sm:pt-2 flex flex-col gap-4">
                  {submitted ? (
                    <div className="flex flex-col gap-4">
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        The link stays active for 1 hour. If you do not see the email after a few minutes, double-check the address you entered.
                      </p>

                      <Button
                        type="button"
                        onClick={() => navigate('/login')}
                        className={PRIMARY_BUTTON_CLASS}
                      >
                        <span>Return to Sign In</span>
                        <ArrowRight className="size-5" />
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                      <FieldGroup className="gap-4">
                        <Field className="gap-2 relative" data-invalid={Boolean(fieldError)}>
                          <FieldLabel
                            htmlFor="forgot-email"
                            className="text-base font-medium text-on-surface"
                          >
                            Email address
                          </FieldLabel>
                          <Input
                            id="forgot-email"
                            type="email"
                            autoComplete="email"
                            autoFocus
                            disabled={loading}
                            aria-invalid={Boolean(fieldError)}
                            aria-describedby={fieldError ? 'forgot-email-error' : undefined}
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (fieldError) setFieldError('');
                              if (authError) setAuthError('');
                            }}
                            placeholder="you@example.com"
                            className={cn(INPUT_CLASS, fieldError && INPUT_ERROR_CLASS)}
                            required
                          />
                          {fieldError && (
                            <p id="forgot-email-error" className="text-xs font-medium text-red-600">
                              {fieldError}
                            </p>
                          )}

                          <AnimatePresence>
                            {emailSuggestion && (
                              <motion.div
                                key="email-suggestion"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 6 }}
                                transition={{ duration: 0.15, ease: 'easeOut' }}
                                className="absolute top-full left-0 right-0 mt-1 z-20"
                              >
                                <div className="flex items-center justify-between gap-2 py-2 px-4 rounded-lg bg-surface border border-primary/30 shadow-md text-sm text-on-surface">
                                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                                    <Sparkles className="size-4 text-primary shrink-0" />
                                    <span className="truncate">
                                      Did you mean <strong className="font-semibold">{emailSuggestion}</strong>?
                                    </span>
                                  </span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEmail(emailSuggestion)}
                                    className="h-8 px-2 text-sm font-semibold text-primary hover:text-primary-hover normal-case tracking-normal shrink-0"
                                  >
                                    Use this
                                  </Button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </Field>
                      </FieldGroup>

                      <Button type="submit" disabled={loading} className={PRIMARY_BUTTON_CLASS}>
                        {loading ? (
                          <>
                            <Spinner size="sm" className="text-white" />
                            <span>Sending link...</span>
                          </>
                        ) : (
                          <>
                            <span>Send Reset Link</span>
                            <ArrowRight className="size-5" />
                          </>
                        )}
                      </Button>
                    </form>
                  )}

                  <p className="pt-4 border-t border-outline text-center text-sm text-on-surface-variant">
                    Remembered your password?{' '}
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
