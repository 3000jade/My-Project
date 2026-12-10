import React, { useState, useEffect } from 'react';
import { Mail, Copy, Check, CheckCircle2 } from 'lucide-react';
import DashboardModal from '../dashboard/DashboardModal';
import { Spinner } from '../ui';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Checkbox } from '../ui/checkbox';
import { Field, FieldGroup, FieldLabel, FieldDescription } from '../ui/field';
import { Alert, AlertDescription } from '../ui/alert';
import apiClient from '../../services/apiClient';

export default function ChangeAccountEmailModal({
  isOpen,
  user,
  onClose,
  onSaved,
}) {
  const [newEmail, setNewEmail] = useState('');
  const [resendWelcomeEmail, setResendWelcomeEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fallbackResult, setFallbackResult] = useState(null);
  const [copiedPassword, setCopiedPassword] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNewEmail('');
      setResendWelcomeEmail(true);
      setSubmitting(false);
      setError('');
      setFallbackResult(null);
      setCopiedPassword(false);
    }
  }, [isOpen, user?.id]);

  const handleCopyPassword = async () => {
    if (!fallbackResult?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(fallbackResult.temporaryPassword);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    const cleanEmail = newEmail.trim().toLowerCase();
    const currentEmail = String(user.email || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanEmail === currentEmail) {
      setError('New email must be different from the current email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.patch(`/admin/users/${user.id}/email`, {
        email: cleanEmail,
        resendWelcomeEmail,
      });
      const payload = res?.data?.data || res?.data || res;

      if (onSaved) {
        onSaved(payload);
      }

      if (resendWelcomeEmail && payload?.emailSent === false && payload?.temporaryPassword) {
        setFallbackResult({
          email: payload.email || cleanEmail,
          temporaryPassword: payload.temporaryPassword,
        });
        return;
      }

      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.error || err.message || 'Unable to update email address.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = user?.fullName || user?.full_name || user?.email || 'this account';

  return (
    <DashboardModal
      isOpen={isOpen}
      onClose={onClose}
      title="Change Email Address"
      subtitle={`Update the login email for ${displayName} before their first sign-in.`}
      maxWidth="max-w-md"
    >
      {fallbackResult ? (
        <div className="flex flex-col gap-4 font-sans">
          <Alert className="border-amber-200 bg-amber-50 text-amber-900">
            <CheckCircle2 className="size-4 text-amber-700" />
            <AlertDescription>
              Email updated to <strong>{fallbackResult.email}</strong>, but the welcome email could
              not be delivered. Share this temporary password with the user directly:
            </AlertDescription>
          </Alert>

          <div className="rounded-lg border border-outline bg-background p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-xs text-on-surface-variant">Temporary Password</span>
              <span className="text-sm font-semibold text-on-surface break-all">
                {fallbackResult.temporaryPassword}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyPassword}
              className="shrink-0 h-10 gap-1.5"
            >
              {copiedPassword ? <Check className="size-4" /> : <Copy className="size-4" />}
              <span>{copiedPassword ? 'Copied' : 'Copy Password'}</span>
            </Button>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              onClick={onClose}
              className="h-11 px-5 bg-primary hover:bg-primary-hover text-white"
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 font-sans">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="rounded-lg border border-outline bg-background px-4 py-3 flex flex-col gap-0.5">
            <span className="text-xs font-medium text-on-surface-variant">Current Email</span>
            <span className="text-sm font-semibold text-on-surface break-all">
              {user?.email || '—'}
            </span>
          </div>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="change-account-new-email">New Email Address</FieldLabel>
              <Input
                id="change-account-new-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="name@example.com"
                className="h-11"
                required
                autoFocus
              />
              <FieldDescription>
                Only available because this account has not signed in yet.
              </FieldDescription>
            </Field>
          </FieldGroup>

          <label
            htmlFor="resend-welcome-email-checkbox"
            className="flex items-start gap-3 rounded-lg border border-outline bg-surface p-3 cursor-pointer"
          >
            <Checkbox
              id="resend-welcome-email-checkbox"
              checked={resendWelcomeEmail}
              onCheckedChange={(checked) => setResendWelcomeEmail(Boolean(checked))}
              className="mt-0.5"
            />
            <span className="text-sm text-on-surface leading-snug">
              Send a new welcome email with a fresh temporary password
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              className="h-11 px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="h-11 px-5 bg-primary hover:bg-primary-hover text-white gap-2"
            >
              {submitting ? (
                <>
                  <Spinner className="size-4 text-white" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Mail className="size-4" />
                  <span>Save &amp; Update Email</span>
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </DashboardModal>
  );
}

