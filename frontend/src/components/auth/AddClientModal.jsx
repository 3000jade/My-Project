import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  UserPlus,
  MailPlus,
  ChevronRight,
  Copy,
  Check,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import DashboardModal from '../dashboard/DashboardModal';
import { Spinner, Badge } from '../ui';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { PhoneNumberInput } from '../ui/phone-input';
import { Textarea } from '../ui/textarea';
import { Field, FieldGroup, FieldLabel } from '../ui/field';
import { Alert, AlertDescription } from '../ui/alert';
import SplitNameFields, { composeFullName } from './SplitNameFields';
import PasswordFieldWithStrength from './PasswordFieldWithStrength';
import apiClient from '../../services/apiClient';
import { invitationService } from '../../services/invitationService';

const INITIAL_CLIENT_FORM = {
  firstName: '',
  secondName: '',
  middleName: '',
  lastName: '',
  email: '',
  phone: '',
  temporaryPassword: '',
};

export default function AddClientModal({
  isOpen,
  onClose,
  onUserCreated,
  onInviteSuccess,
}) {
  const [mode, setMode] = useState('choose'); // 'choose' | 'create' | 'created' | 'invite'
  const [form, setForm] = useState(INITIAL_CLIENT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [revealCreatedPassword, setRevealCreatedPassword] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  useEffect(() => {
    setMode('choose');
    setForm({ ...INITIAL_CLIENT_FORM });
    setError('');
    setCreatedResult(null);
    setCopiedPassword(false);
    setRevealCreatedPassword(false);
    setInviteEmail('');
    setInviteMessage('');
    setInviteError('');
    setInviteSuccess('');
  }, [isOpen]);

  const handleCreateAnother = () => {
    setForm({ ...INITIAL_CLIENT_FORM });
    setError('');
    setCreatedResult(null);
    setCopiedPassword(false);
    setRevealCreatedPassword(false);
    setMode('create');
  };

  const handleCopyPassword = async () => {
    if (!createdResult?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(createdResult.temporaryPassword);
      setCopiedPassword(true);
      toast.success('Temporary password copied');
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      // Clipboard access denied
    }
  };

  const handleCreateClient = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const fullName = composeFullName(form);
      const payload = {
        firstName: form.firstName.trim(),
        secondName: form.secondName.trim(),
        middleName: form.middleName.trim(),
        lastName: form.lastName.trim(),
        fullName,
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: 'client',
      };

      const customPass = form.temporaryPassword.trim();
      if (customPass) {
        if (
          customPass.length < 8 ||
          !/[A-Z]/.test(customPass) ||
          !/[a-z]/.test(customPass) ||
          !/[0-9]/.test(customPass) ||
          !/[^A-Za-z0-9]/.test(customPass)
        ) {
          setError(
            'Temporary password must be at least 8 characters and include uppercase, lowercase, number, and symbol.'
          );
          setSubmitting(false);
          return;
        }
        payload.temporaryPassword = customPass;
      }

      const res = await apiClient.post('/admin/users', payload);
      const data = res?.data || res;

      setCreatedResult({
        user: data?.user || {
          fullName,
          email: payload.email,
          role: 'client',
        },
        temporaryPassword: data?.temporaryPassword || '',
        emailSent: Boolean(data?.emailSent),
      });
      setMode('created');

      if (onUserCreated) {
        await onUserCreated(data);
      }
    } catch (err) {
      setError(err?.message || 'Failed to create client account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendInvite = async (e, allowReissue = false) => {
    if (e && e.preventDefault) e.preventDefault();
    setInviteError('');
    setInviteSuccess('');
    setInviteSubmitting(true);

    try {
      const created = await invitationService.createInvitation({
        email: inviteEmail.trim(),
        role: 'client',
        message: inviteMessage.trim() || undefined,
        allowReissue,
      });

      const sentEmail = inviteEmail.trim();
      if (created?.delivery_status === 'failed') {
        setInviteError(
          `Invitation created for ${sentEmail}, but email delivery failed. Please check email settings or try again.`
        );
        if (onInviteSuccess) {
          await onInviteSuccess({ email: sentEmail, role: 'client' });
        }
        return;
      }

      setInviteSuccess(`Client invitation sent to ${sentEmail}.`);
      setInviteEmail('');
      setInviteMessage('');
      if (onInviteSuccess) {
        await onInviteSuccess({ email: sentEmail, role: 'client' });
      }
      setTimeout(() => {
        setInviteSuccess('');
        onClose();
      }, 1200);
    } catch (err) {
      setInviteError(err?.message || 'Failed to send client invitation.');
    } finally {
      setInviteSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'create'
      ? 'Create Client Account'
      : mode === 'created'
        ? 'Client Account Created'
        : mode === 'invite'
          ? 'Invite Client'
          : 'Add Client';

  const modalSubtitle =
    mode === 'create'
      ? 'Enter the client’s details to create their account immediately.'
      : mode === 'created'
        ? 'Save or copy the one-time temporary password below before closing.'
        : mode === 'invite'
          ? 'Send a 72-hour sign-up link so the client can set their own password.'
          : 'Choose how you want to add a new Client.';

  const modalActions =
    mode === 'choose' ? (
      <Button type="button" variant="outline" onClick={onClose}>
        Cancel
      </Button>
    ) : mode === 'created' ? (
      <div className="flex items-center justify-end gap-2 w-full">
        <Button type="button" variant="outline" onClick={handleCreateAnother}>
          <UserPlus data-icon="inline-start" />
          Create Another
        </Button>
        <Button type="button" onClick={onClose}>
          Done
        </Button>
      </div>
    ) : mode === 'create' ? (
      <div className="flex items-center justify-between w-full gap-2">
        <Button type="button" variant="ghost" onClick={() => setMode('choose')}>
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="admin-create-client-form" disabled={submitting}>
            {submitting && <Spinner size="sm" className="text-white motion-safe:animate-spin" />}
            {submitting ? 'Creating...' : 'Create Client'}
          </Button>
        </div>
      </div>
    ) : (
      <div className="flex items-center justify-between w-full gap-2">
        <Button type="button" variant="ghost" onClick={() => setMode('choose')}>
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="admin-invite-client-form" disabled={inviteSubmitting}>
            {inviteSubmitting && <Spinner size="sm" className="text-white motion-safe:animate-spin" />}
            {inviteSubmitting ? 'Sending...' : 'Send Invite'}
          </Button>
        </div>
      </div>
    );

  return (
    <DashboardModal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      actions={modalActions}
    >
      {mode === 'choose' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setMode('create')}
            className="group h-auto whitespace-normal text-left p-6 rounded-xl border border-outline bg-surface hover:border-primary hover:bg-teal-50/40 transition-all flex flex-col items-stretch justify-between gap-4"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-primary">
                  <UserPlus className="size-5" />
                </div>
                <Badge variant="default">Quick Add</Badge>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">
                  Create Client Account
                </h3>
                <p className="text-xs font-normal text-on-surface-variant leading-relaxed">
                  Add a Client immediately with an auto-generated or custom temporary password.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Continue</span>
              <ChevronRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setMode('invite')}
            className="group h-auto whitespace-normal text-left p-6 rounded-xl border border-outline bg-surface hover:border-primary hover:bg-teal-50/40 transition-all flex flex-col items-stretch justify-between gap-4"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-lg bg-surface-variant border border-outline flex items-center justify-center text-on-surface">
                  <MailPlus className="size-5" />
                </div>
                <Badge variant="secondary">Self-Onboarding</Badge>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">
                  Send Client Invite
                </h3>
                <p className="text-xs font-normal text-on-surface-variant leading-relaxed">
                  Email a 72-hour sign-up link so the client can set their own password.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Continue</span>
              <ChevronRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Button>
        </div>
      )}

      {mode === 'create' && (
        <form
          id="admin-create-client-form"
          autoComplete="off"
          onSubmit={handleCreateClient}
          className="flex flex-col gap-4"
        >
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <SplitNameFields values={form} onChange={setForm} idPrefix="client-create" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="client-create-email">Email Address *</FieldLabel>
                <Input
                  id="client-create-email"
                  name="new-client-email"
                  type="email"
                  autoComplete="off"
                  required
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="client-create-phone">Phone Number *</FieldLabel>
                <PhoneNumberInput
                  id="client-create-phone"
                  required
                  value={form.phone}
                  onChange={(phone) => setForm((prev) => ({ ...prev, phone }))}
                />
              </Field>
            </div>

            <PasswordFieldWithStrength
              id="client-create-temp-password"
              value={form.temporaryPassword}
              onChange={(temporaryPassword) =>
                setForm((prev) => ({ ...prev, temporaryPassword }))
              }
            />
          </FieldGroup>
        </form>
      )}

      {mode === 'created' && createdResult && (
        <div className="flex flex-col gap-4">
          <Alert>
            <AlertDescription>
              {createdResult.emailSent
                ? `Welcome email sent to ${createdResult.user.email}. You can also copy the temporary password below.`
                : `Client account created for ${createdResult.user.email}, but the welcome email could not be sent. Please copy and share the temporary password below.`}
            </AlertDescription>
          </Alert>

          <div className="rounded-xl border border-outline bg-surface-variant p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-on-surface">
                  {createdResult.user.fullName || createdResult.user.full_name}
                </span>
                <span className="text-xs text-on-surface-variant">{createdResult.user.email}</span>
              </div>
              <Badge variant="secondary">Client</Badge>
            </div>

            <div className="rounded-lg border border-outline bg-surface p-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound className="size-4 text-primary shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-on-surface-variant">Temporary Password</span>
                  <span className="text-sm font-semibold text-on-surface truncate select-all">
                    {revealCreatedPassword ? createdResult.temporaryPassword : '••••••••••••'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={revealCreatedPassword ? 'Hide created password' : 'Show created password'}
                  onClick={() => setRevealCreatedPassword((prev) => !prev)}
                >
                  {revealCreatedPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyPassword}>
                  {copiedPassword ? (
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
          </div>
        </div>
      )}

      {mode === 'invite' && (
        <form id="admin-invite-client-form" onSubmit={handleSendInvite} className="flex flex-col gap-4">
          {inviteError && (
            <Alert variant="destructive">
              <AlertDescription className="flex flex-col gap-2">
                <span>{inviteError}</span>
                {inviteError.toLowerCase().includes('already exists') && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-red-200">
                    <span className="text-xs">
                      Active pending invite found. Send a fresh 72-hour link?
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={inviteSubmitting}
                      onClick={() => handleSendInvite(null, true)}
                    >
                      Re-issue Invite
                    </Button>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          {inviteSuccess && (
            <Alert>
              <AlertDescription>{inviteSuccess}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="client-invite-email">Email Address *</FieldLabel>
              <Input
                id="client-invite-email"
                type="email"
                required
                placeholder="name@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="client-invite-message">Welcome Note (Optional)</FieldLabel>
              <Textarea
                id="client-invite-message"
                rows={3}
                placeholder="Add welcoming instructions or onboarding notes..."
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
              />
            </Field>
          </FieldGroup>
        </form>
      )}
    </DashboardModal>
  );
}
