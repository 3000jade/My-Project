import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import apiClient from '@/services/apiClient';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';

const ROLE_LABELS = {
  admin: 'Super Administrator',
  sales_admin: 'Sales Administrator',
  broker: 'Real Estate Broker',
  agent: 'Licensed Agent',
  client: 'Client',
};

export default function WelcomeCredentialsPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState(token ? '' : 'No credential token was provided.');
  const [credentials, setCredentials] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError('No credential token was provided.');
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError('');

    apiClient
      .get(`/auth/welcome-credentials/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!active) return;
        const payload = res?.data?.email ? res.data : res?.data?.data || res;
        if (!payload?.email || !payload?.temporaryPassword) {
          setError('Unable to load account credentials.');
          return;
        }
        setCredentials(payload);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.message ||
            'This credential link is invalid or has expired. Please use Forgot Password on the Sign In page.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleCopy = async () => {
    if (!credentials?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(credentials.temporaryPassword);
      setCopied(true);
      toast.success('Temporary password copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy automatically. Please reveal and copy manually.');
    }
  };

  const roleLabel = ROLE_LABELS[String(credentials?.role || '').toLowerCase()] || 'Portal User';
  const loginHref = credentials?.email
    ? `/login?email=${encodeURIComponent(credentials.email)}`
    : '/login';

  return (
    <div className="min-h-screen bg-background text-on-surface flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-md">
        <Card className="border-outline bg-surface shadow-md rounded-xl overflow-hidden">
          <div className="h-1 bg-primary w-full" />
          <CardHeader className="border-b border-outline pb-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-bold text-primary tracking-tight">
                Human Shelter Realty
              </span>
              {credentials && (
                <Badge variant="outline" className="bg-teal-50 text-primary border-teal-200">
                  {roleLabel}
                </Badge>
              )}
            </div>
            <CardTitle className="text-xl font-bold text-on-surface">
              Your Portal Sign-In Credentials
            </CardTitle>
            <CardDescription>
              Reveal and copy your one-time temporary password, then sign in to your portal.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6 flex flex-col gap-5">
            {loading ? (
              <div className="flex flex-col gap-3">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            ) : error ? (
              <div className="flex flex-col gap-4">
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button asChild className="flex-1 h-11">
                    <Link to="/login">Go to Sign In</Link>
                  </Button>
                  <Button asChild variant="outline" className="flex-1 h-11">
                    <Link to="/forgot-password">Reset Password</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-lg border border-outline bg-background p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-on-surface-variant">Account</span>
                    <span className="text-sm font-semibold text-on-surface truncate">
                      {credentials.fullName || credentials.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-outline pt-3">
                    <span className="text-xs font-medium text-on-surface-variant">Sign-In Email</span>
                    <span className="text-sm font-medium text-on-surface truncate">
                      {credentials.email}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-outline bg-surface p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-lg bg-teal-50 text-primary flex items-center justify-center shrink-0">
                      <KeyRound className="size-4" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs text-on-surface-variant">Temporary Password</span>
                      <span
                        data-testid="welcome-temp-password"
                        className="text-sm font-semibold text-on-surface truncate select-all"
                      >
                        {revealed ? credentials.temporaryPassword : '••••••••••••'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={revealed ? 'Hide password' : 'Show password'}
                      onClick={() => setRevealed((prev) => !prev)}
                    >
                      {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopy}
                    >
                      {copied ? (
                        <>
                          <Check data-icon="inline-start" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy data-icon="inline-start" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs text-on-surface-variant">
                  <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    Please update your password after signing in. This credential link expires 24 hours after creation.
                  </span>
                </div>

                <Button asChild className="w-full h-11">
                  <Link to={loginHref}>
                    <span>Sign In to Your Portal</span>
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
