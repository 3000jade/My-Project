import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  UserPlus,
  MailPlus,
  ChevronRight,
  Briefcase,
  UserCheck,
  User,
  Copy,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  ClipboardCheck,
} from 'lucide-react';
import DashboardModal from '../dashboard/DashboardModal';
import { Spinner, Badge } from '../ui';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { PhoneNumberInput } from '../ui/phone-input';
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from '../ui/input-group';
import { Textarea } from '../ui/textarea';
import { Checkbox } from '../ui/checkbox';
import { NativeSelect, NativeSelectOption } from '../ui/native-select';
import { Field, FieldGroup, FieldLabel, FieldDescription } from '../ui/field';
import { Alert, AlertDescription } from '../ui/alert';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import apiClient from '../../services/apiClient';
import { invitationService } from '../../services/invitationService';

const ROLE_OPTIONS = [
  {
    value: 'broker',
    label: 'Broker',
    description: 'Manages listings, agents, and client inquiries',
    icon: Briefcase,
  },
  {
    value: 'agent',
    label: 'Agent',
    description: 'Handles client tours, inquiries, and assigned listings under a broker',
    icon: UserCheck,
  },
  {
    value: 'client',
    label: 'Client',
    description: 'Searches listings, saves properties, and books tours',
    icon: User,
  },
  {
    value: 'sales_admin',
    label: 'Sales Admin',
    description: 'Reviews client reservations, KYC documents, and company sales',
    icon: ClipboardCheck,
  },
];

const INITIAL_CREATE_FORM = {
  role: 'broker',
  supervising_broker_id: '',
  fullName: '',
  email: '',
  phone: '',
  prc_license_no: '',
  temporaryPassword: '',
  can_create_listings: false,
  can_edit_listings: false,
};

/**
 * AddUserModal
 * Unified Super Admin modal for adding a Broker or Agent either via direct
 * account creation (with one-time temporary password) or a 72-hour email invite.
 * Adding or inviting an Agent requires assigning a supervising Broker.
 */
export default function AddUserModal({
  isOpen,
  onClose,
  onUserCreated,
  onInviteSuccess,
  defaultRole = 'broker',
  defaultSupervisingBrokerId = '',
}) {
  const [mode, setMode] = useState('choose'); // 'choose' | 'create' | 'created' | 'invite'

  // Active brokers list for Agent assignment
  const [brokers, setBrokers] = useState([]);
  const [brokersLoading, setBrokersLoading] = useState(false);

  // Direct create state
  const [createForm, setCreateForm] = useState(INITIAL_CREATE_FORM);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [showCustomPassword, setShowCustomPassword] = useState(false);

  // Invite state
  const [inviteRole, setInviteRole] = useState('broker');
  const [inviteBrokerId, setInviteBrokerId] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteAgency, setInviteAgency] = useState('Human Shelter Realty Manila');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setMode('choose');
      setCreateForm(INITIAL_CREATE_FORM);
      setCreateError('');
      setCreatedResult(null);
      setCopiedPassword(false);
      setShowCustomPassword(false);
      setInviteRole('broker');
      setInviteBrokerId('');
      setInviteEmail('');
      setInviteAgency('Human Shelter Realty Manila');
      setInviteMessage('');
      setInviteError('');
      setInviteSuccess('');
      return;
    }

    const resolvedRole = ['broker', 'agent', 'client', 'sales_admin'].includes(defaultRole)
      ? defaultRole
      : 'broker';
    const resolvedInviteRole = ['broker', 'agent', 'client'].includes(defaultRole)
      ? defaultRole
      : 'broker';
    const resolvedBrokerId = defaultSupervisingBrokerId || '';
    setCreateForm((prev) => ({
      ...prev,
      role: resolvedRole,
      supervising_broker_id: resolvedBrokerId,
    }));
    setInviteRole(resolvedInviteRole);
    setInviteBrokerId(resolvedBrokerId);

    let active = true;
    async function loadBrokers() {
      setBrokersLoading(true);
      try {
        const res = await apiClient.get('/admin/users', {
          params: { role: 'broker', status: 'active', limit: 100 },
        });
        if (!active) return;
        const list = res?.data?.users || [];
        setBrokers(Array.isArray(list) ? list : []);
      } catch {
        if (active) setBrokers([]);
      } finally {
        if (active) setBrokersLoading(false);
      }
    }

    loadBrokers();
    return () => {
      active = false;
    };
  }, [isOpen, defaultRole, defaultSupervisingBrokerId]);

  const handleCopyPassword = async () => {
    if (!createdResult?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(createdResult.temporaryPassword);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (createForm.role === 'agent' && !createForm.supervising_broker_id) {
      setCreateError('Please select a supervising broker for this agent.');
      return;
    }

    setCreateSubmitting(true);

    try {
      const payload = {
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        phone: createForm.phone.trim(),
        role: createForm.role,
      };

      const prc = createForm.prc_license_no.trim();
      if (prc) payload.prc_license_no = prc;

      const customPass = createForm.temporaryPassword.trim();
      if (customPass) {
        if (
          customPass.length < 8 ||
          !/[A-Z]/.test(customPass) ||
          !/[a-z]/.test(customPass) ||
          !/[0-9]/.test(customPass) ||
          !/[^A-Za-z0-9]/.test(customPass)
        ) {
          setCreateError(
            'Temporary password must be at least 8 characters and include uppercase, lowercase, number, and symbol.'
          );
          setCreateSubmitting(false);
          return;
        }
        payload.temporaryPassword = customPass;
      }

      if (createForm.role === 'agent') {
        payload.supervising_broker_id = createForm.supervising_broker_id;
        payload.can_create_listings = Boolean(createForm.can_create_listings);
        payload.permission_grants = {
          create_listings: Boolean(createForm.can_create_listings),
          edit_listings: Boolean(createForm.can_edit_listings),
        };
      }

      const res = await apiClient.post('/admin/users', payload);
      const data = res?.data || res;

      setCreatedResult({
        user: data?.user || {
          fullName: payload.fullName,
          email: payload.email,
          role: payload.role,
        },
        temporaryPassword: data?.temporaryPassword || '',
        emailSent: Boolean(data?.emailSent),
      });
      setMode('created');

      if (onUserCreated) {
        await onUserCreated(data);
      }
    } catch (err) {
      setCreateError(err?.message || 'Failed to create user account.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleSendInvite = async (e, allowReissue = false) => {
    if (e && e.preventDefault) e.preventDefault();
    setInviteError('');
    setInviteSuccess('');

    if (inviteRole === 'agent' && !inviteBrokerId) {
      setInviteError('Please select a supervising broker for this agent invitation.');
      return;
    }

    setInviteSubmitting(true);

    try {
      const created = await invitationService.createInvitation({
        email: inviteEmail.trim(),
        role: inviteRole,
        brokerAgency: inviteRole === 'client' ? undefined : inviteAgency.trim(),
        message: inviteMessage.trim() || undefined,
        allowReissue,
        ...(inviteRole === 'agent' ? { supervisingBrokerId: inviteBrokerId } : {}),
      });

      const sentEmail = inviteEmail.trim();
      const roleLabel = inviteRole === 'broker' ? 'Broker' : inviteRole === 'client' ? 'Client' : 'Agent';

      if (created?.delivery_status === 'failed') {
        setInviteError(
          `Invitation created for ${sentEmail}, but email delivery failed. Please check email settings or try again.`
        );
        if (onInviteSuccess) {
          await onInviteSuccess({ email: sentEmail, role: inviteRole });
        }
        return;
      }

      setInviteSuccess(`${roleLabel} invitation sent to ${sentEmail}.`);
      setInviteEmail('');
      setInviteMessage('');
      if (onInviteSuccess) {
        await onInviteSuccess({ email: sentEmail, role: inviteRole });
      }
      setTimeout(() => {
        setInviteSuccess('');
        onClose();
      }, 1200);
    } catch (err) {
      setInviteError(err?.message || 'Failed to send invitation.');
    } finally {
      setInviteSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'create'
      ? 'Create Account'
      : mode === 'created'
        ? 'Account Created'
        : mode === 'invite'
          ? 'Send Email Invite'
          : 'Add Broker or Agent';

  const modalSubtitle =
    mode === 'create'
      ? 'Choose Broker or Agent and fill in their details to create an account right away.'
      : mode === 'created'
        ? 'Save or copy the one-time temporary password below before closing.'
        : mode === 'invite'
          ? 'Send a 72-hour sign-up link so they can set their own password and details.'
          : 'Choose how you want to add a new Broker or Agent.';

  const createAgentMissingBroker =
    createForm.role === 'agent' && !brokersLoading && brokers.length === 0;
  const inviteAgentMissingBroker =
    inviteRole === 'agent' && !brokersLoading && brokers.length === 0;

  const modalActions =
    mode === 'choose' ? (
      <Button type="button" variant="outline" onClick={onClose}>
        Cancel
      </Button>
    ) : mode === 'created' ? (
      <Button
        type="button"
        onClick={onClose}
        className="bg-primary hover:bg-primary-hover text-white"
      >
        Done
      </Button>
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
          <Button
            type="submit"
            form="admin-create-user-form"
            disabled={createSubmitting || createAgentMissingBroker}
            className="bg-primary hover:bg-primary-hover text-white"
          >
            {createSubmitting && <Spinner size="sm" className="text-white motion-safe:animate-spin" />}
            {createSubmitting ? 'Creating...' : 'Create Account'}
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
          <Button
            type="submit"
            form="admin-invite-user-form"
            disabled={inviteSubmitting || inviteAgentMissingBroker}
            className="bg-primary hover:bg-primary-hover text-white"
          >
            {inviteSubmitting && <Spinner size="sm" className="text-white motion-safe:animate-spin" />}
            {inviteSubmitting ? 'Sending...' : 'Send Invite'}
          </Button>
        </div>
      </div>
    );

  const activeCreateRoleMeta =
    ROLE_OPTIONS.find((r) => r.value === createForm.role) || ROLE_OPTIONS[0];
  const activeInviteRoleMeta =
    ROLE_OPTIONS.find((r) => r.value === inviteRole) || ROLE_OPTIONS[0];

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
                  Create Account
                </h3>
                <p className="text-xs font-normal text-on-surface-variant leading-relaxed">
                  Add a Broker, Agent, or Client immediately with an auto-generated temporary password.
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
                  Send Invite
                </h3>
                <p className="text-xs font-normal text-on-surface-variant leading-relaxed">
                  Email a 72-hour sign-up link so they can set their own password and complete setup.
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
        <form id="admin-create-user-form" onSubmit={handleCreateUser} className="flex flex-col gap-4">
          {createError && (
            <Alert variant="destructive">
              <AlertDescription>{createError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field>
              <FieldLabel>Account Role *</FieldLabel>
              <ToggleGroup
                variant="outline"
                spacing={2}
                value={[createForm.role]}
                onValueChange={(values) => {
                  if (values.length > 0) {
                    setCreateForm((prev) => ({ ...prev, role: values[0] }));
                  }
                }}
                className="w-full grid grid-cols-2 sm:grid-cols-4"
              >
                {ROLE_OPTIONS.filter((opt) => opt.value !== 'sales_admin').map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <ToggleGroupItem
                      key={opt.value}
                      value={opt.value}
                      className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                    >
                      <Icon className="size-4" />
                      <span>{opt.label}</span>
                    </ToggleGroupItem>
                  );
                })}
              </ToggleGroup>
              <FieldDescription>{activeCreateRoleMeta.description}</FieldDescription>
            </Field>

            {createForm.role === 'agent' && (
              <Field>
                <FieldLabel htmlFor="admin-create-broker">Assigned Broker *</FieldLabel>
                {createAgentMissingBroker ? (
                  <Alert variant="destructive">
                    <AlertDescription>
                      No active brokers found. Please add a Broker first before adding an Agent.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <NativeSelect
                    id="admin-create-broker"
                    required
                    disabled={brokersLoading}
                    value={createForm.supervising_broker_id}
                    onChange={(e) =>
                      setCreateForm((prev) => ({ ...prev, supervising_broker_id: e.target.value }))
                    }
                    className="w-full"
                  >
                    <NativeSelectOption value="">
                      {brokersLoading ? 'Loading brokers...' : 'Select a supervising broker'}
                    </NativeSelectOption>
                    {brokers.map((broker) => (
                      <NativeSelectOption key={broker.id} value={broker.id}>
                        {broker.fullName || broker.full_name || broker.email} ({broker.email})
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="admin-create-fullname">Full Name *</FieldLabel>
              <Input
                id="admin-create-fullname"
                type="text"
                required
                placeholder="e.g. Maria Santos"
                value={createForm.fullName}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, fullName: e.target.value }))}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="admin-create-email">Email Address *</FieldLabel>
                <Input
                  id="admin-create-email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="admin-create-phone">Phone Number *</FieldLabel>
                <PhoneNumberInput
                  id="admin-create-phone"
                  required
                  value={createForm.phone}
                  onChange={(phone) => setCreateForm((prev) => ({ ...prev, phone }))}
                />
              </Field>
            </div>

            {createForm.role !== 'client' && (
              <Field>
                <FieldLabel htmlFor="admin-create-prc">
                  {createForm.role === 'broker'
                    ? 'PRC Broker License No. (Optional)'
                    : 'PRC License No. (Optional)'}
                </FieldLabel>
                <Input
                  id="admin-create-prc"
                  type="text"
                  placeholder="e.g. 0012345"
                  value={createForm.prc_license_no}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, prc_license_no: e.target.value }))
                  }
                />
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="admin-create-temp-password">
                Temporary Password (Optional)
              </FieldLabel>
              <InputGroup>
                <InputGroupInput
                  id="admin-create-temp-password"
                  type={showCustomPassword ? 'text' : 'password'}
                  placeholder="Leave blank to auto-generate"
                  value={createForm.temporaryPassword}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, temporaryPassword: e.target.value }))
                  }
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    type="button"
                    size="icon-xs"
                    aria-label={showCustomPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowCustomPassword((prev) => !prev)}
                  >
                    {showCustomPassword ? <EyeOff /> : <Eye />}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              <FieldDescription>
                Leave blank to auto-generate, or enter at least 8 characters with uppercase, lowercase, number, and symbol.
              </FieldDescription>
            </Field>

            {createForm.role === 'agent' && (
              <div className="rounded-lg border border-outline bg-surface-variant p-4 flex flex-col gap-2">
                <p className="text-xs font-semibold text-on-surface uppercase tracking-wider">
                  Agent Listing Permissions
                </p>
                <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                  <Checkbox
                    checked={createForm.can_create_listings}
                    onCheckedChange={(checked) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        can_create_listings: Boolean(checked),
                      }))
                    }
                  />
                  <span>Allow creating new property listings</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                  <Checkbox
                    checked={createForm.can_edit_listings}
                    onCheckedChange={(checked) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        can_edit_listings: Boolean(checked),
                      }))
                    }
                  />
                  <span>Allow editing assigned property listings</span>
                </label>
              </div>
            )}
          </FieldGroup>
        </form>
      )}

      {mode === 'created' && createdResult && (
        <div className="flex flex-col gap-4">
          <Alert>
            <AlertDescription>
              {createdResult.emailSent
                ? `Welcome email sent to ${createdResult.user.email}. You can also copy the temporary password below.`
                : `Account created for ${createdResult.user.email}, but the welcome email could not be sent. Please copy and share the temporary password below.`}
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
              <Badge variant="secondary" className="capitalize">
                {createdResult.user.role}
              </Badge>
            </div>

            <div className="rounded-lg border border-outline bg-surface p-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound className="size-4 text-primary shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-on-surface-variant">Temporary Password</span>
                  <span className="text-sm font-semibold text-on-surface truncate select-all">
                    {createdResult.temporaryPassword}
                  </span>
                </div>
              </div>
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
      )}

      {mode === 'invite' && (
        <form id="admin-invite-user-form" onSubmit={handleSendInvite} className="flex flex-col gap-4">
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
              <FieldLabel>Invited Role *</FieldLabel>
              <ToggleGroup
                variant="outline"
                spacing={2}
                value={[inviteRole]}
                onValueChange={(values) => {
                  if (values.length > 0) {
                    setInviteRole(values[0]);
                  }
                }}
                className="w-full grid grid-cols-2 sm:grid-cols-4"
              >
                {ROLE_OPTIONS.filter((opt) => opt.value !== 'sales_admin').map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <ToggleGroupItem
                      key={opt.value}
                      value={opt.value}
                      className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                    >
                      <Icon className="size-4" />
                      <span>{opt.label}</span>
                    </ToggleGroupItem>
                  );
                })}
              </ToggleGroup>
              <FieldDescription>{activeInviteRoleMeta.description}</FieldDescription>
            </Field>

            {inviteRole === 'agent' && (
              <Field>
                <FieldLabel htmlFor="admin-invite-broker">Assigned Broker *</FieldLabel>
                {inviteAgentMissingBroker ? (
                  <Alert variant="destructive">
                    <AlertDescription>
                      No active brokers found. Please add a Broker first before inviting an Agent.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <NativeSelect
                    id="admin-invite-broker"
                    required
                    disabled={brokersLoading}
                    value={inviteBrokerId}
                    onChange={(e) => setInviteBrokerId(e.target.value)}
                    className="w-full"
                  >
                    <NativeSelectOption value="">
                      {brokersLoading ? 'Loading brokers...' : 'Select a supervising broker'}
                    </NativeSelectOption>
                    {brokers.map((broker) => (
                      <NativeSelectOption key={broker.id} value={broker.id}>
                        {broker.fullName || broker.full_name || broker.email} ({broker.email})
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="admin-invite-email">Email Address *</FieldLabel>
              <Input
                id="admin-invite-email"
                type="email"
                required
                placeholder="name@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </Field>

            {inviteRole !== 'client' && (
              <Field>
                <FieldLabel htmlFor="admin-invite-agency">Brokerage</FieldLabel>
                <Input
                  id="admin-invite-agency"
                  type="text"
                  value={inviteAgency}
                  onChange={(e) => setInviteAgency(e.target.value)}
                />
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="admin-invite-message">Welcome Note (Optional)</FieldLabel>
              <Textarea
                id="admin-invite-message"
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
