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
  Upload,
  FileText,
  X,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import DashboardModal from '../dashboard/DashboardModal';
import { Spinner, Badge } from '../ui';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { PhoneNumberInput } from '../ui/phone-input';
import { Textarea } from '../ui/textarea';
import { Checkbox } from '../ui/checkbox';
import { NativeSelect, NativeSelectOption } from '../ui/native-select';
import { Field, FieldGroup, FieldLabel, FieldDescription } from '../ui/field';
import { Alert, AlertDescription } from '../ui/alert';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import SplitNameFields, { composeFullName } from './SplitNameFields';
import PasswordFieldWithStrength from './PasswordFieldWithStrength';
import apiClient from '../../services/apiClient';
import { invitationService } from '../../services/invitationService';

const ROLE_LABELS = {
  broker: 'Broker',
  agent: 'Agent',
  sales_admin: 'Sales Admin',
  admin: 'Admin',
};

const INITIAL_FORM = {
  role: 'broker',
  supervising_broker_id: '',
  firstName: '',
  secondName: '',
  middleName: '',
  lastName: '',
  email: '',
  phone: '',
  branch_name: '',
  prc_license_no: '',
  verification_status: 'PENDING',
  temporaryPassword: '',
  can_create_listings: false,
  can_edit_listings: false,
};

export default function AddPractitionerModal({
  isOpen,
  onClose,
  onUserCreated,
  onInviteSuccess,
  targetRole = 'broker',
  lockedSupervisingBrokerId = '',
}) {
  const isAdminSelectorMode = targetRole === 'admin';
  const [adminSubRole, setAdminSubRole] = useState('sales_admin');

  const effectiveRole = isAdminSelectorMode
    ? adminSubRole
    : ['broker', 'agent', 'sales_admin'].includes(targetRole)
      ? targetRole
      : 'broker';
  const roleLabel = ROLE_LABELS[effectiveRole] || 'User';
  const isAgentRole = effectiveRole === 'agent';
  const isPrcRole = effectiveRole === 'broker' || effectiveRole === 'agent';
  const canInvite = effectiveRole === 'broker' || effectiveRole === 'agent';

  const [mode, setMode] = useState('choose'); // 'choose' | 'create' | 'created' | 'invite'
  const [brokers, setBrokers] = useState([]);
  const [brokersLoading, setBrokersLoading] = useState(false);

  const [createForm, setCreateForm] = useState(INITIAL_FORM);
  const [prcFile, setPrcFile] = useState(null);
  const [prcUploadWarning, setPrcUploadWarning] = useState('');
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [revealCreatedPassword, setRevealCreatedPassword] = useState(false);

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
      setAdminSubRole('sales_admin');
      setCreateForm(INITIAL_FORM);
      setPrcFile(null);
      setPrcUploadWarning('');
      setCreateError('');
      setCreatedResult(null);
      setCopiedPassword(false);
      setRevealCreatedPassword(false);
      setInviteBrokerId('');
      setInviteEmail('');
      setInviteAgency('Human Shelter Realty Manila');
      setInviteMessage('');
      setInviteError('');
      setInviteSuccess('');
      return;
    }

    setCreateForm({
      ...INITIAL_FORM,
      role: effectiveRole,
      supervising_broker_id: lockedSupervisingBrokerId || '',
      verification_status: effectiveRole === 'broker' ? 'VERIFIED' : 'PENDING',
    });
    setPrcFile(null);
    setPrcUploadWarning('');
    setCreateError('');
    setCreatedResult(null);
    setCopiedPassword(false);
    setRevealCreatedPassword(false);
    setInviteBrokerId(lockedSupervisingBrokerId || '');

    if (!isAgentRole) {
      setBrokers([]);
      setBrokersLoading(false);
      return undefined;
    }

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
  }, [isOpen, effectiveRole, lockedSupervisingBrokerId, isAgentRole]);

  const handleCreateAnother = () => {
    setCreateForm({
      ...INITIAL_FORM,
      role: effectiveRole,
      supervising_broker_id: lockedSupervisingBrokerId || '',
      verification_status: effectiveRole === 'broker' ? 'VERIFIED' : 'PENDING',
    });
    setPrcFile(null);
    setPrcUploadWarning('');
    setCreateError('');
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

  const handlePrcFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setPrcFile(null);
      return;
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setCreateError('PRC ID file must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }
    setCreateError('');
    setPrcFile(file);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError('');
    setPrcUploadWarning('');

    if (isAgentRole && !createForm.supervising_broker_id) {
      setCreateError('Please select a supervising broker for this agent.');
      return;
    }

    setCreateSubmitting(true);

    try {
      const fullName = composeFullName(createForm);
      const payload = {
        firstName: createForm.firstName.trim(),
        secondName: createForm.secondName.trim(),
        middleName: createForm.middleName.trim(),
        lastName: createForm.lastName.trim(),
        fullName,
        email: createForm.email.trim(),
        phone: createForm.phone.trim(),
        role: effectiveRole,
      };

      if (isPrcRole) {
        const prc = createForm.prc_license_no.trim();
        if (prc) payload.prc_license_no = prc;
        payload.verification_status = createForm.verification_status;
      }

      if (effectiveRole === 'broker') {
        const branch = createForm.branch_name.trim();
        if (branch) payload.branch_name = branch;
      }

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

      if (isAgentRole) {
        payload.supervising_broker_id = createForm.supervising_broker_id;
        payload.can_create_listings = Boolean(createForm.can_create_listings);
        payload.permission_grants = {
          create_listings: Boolean(createForm.can_create_listings),
          edit_listings: Boolean(createForm.can_edit_listings),
        };
      }

      const res = await apiClient.post('/admin/users', payload);
      const data = res?.data || res;
      const createdUserId = data?.user?.id;

      if (isPrcRole && prcFile && createdUserId) {
        try {
          const fd = new FormData();
          fd.append('file', prcFile);
          fd.append('agentId', createdUserId);
          fd.append('kind', 'prc');
          await apiClient.post('/agent-credentials/upload', fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } catch (uploadErr) {
          setPrcUploadWarning(
            uploadErr?.message ||
              'Account was created, but the PRC ID file could not be uploaded. You can upload it from the Credentials drawer.'
          );
        }
      }

      setCreatedResult({
        user: data?.user || {
          fullName,
          email: payload.email,
          role: effectiveRole,
        },
        temporaryPassword: data?.temporaryPassword || '',
        emailSent: Boolean(data?.emailSent),
      });
      setMode('created');

      if (onUserCreated) {
        await onUserCreated(data);
      }
    } catch (err) {
      setCreateError(err?.message || `Failed to create ${roleLabel.toLowerCase()} account.`);
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleSendInvite = async (e, allowReissue = false) => {
    if (e && e.preventDefault) e.preventDefault();
    setInviteError('');
    setInviteSuccess('');

    if (isAgentRole && !inviteBrokerId) {
      setInviteError('Please select a supervising broker for this agent invitation.');
      return;
    }

    setInviteSubmitting(true);

    try {
      const created = await invitationService.createInvitation({
        email: inviteEmail.trim(),
        role: effectiveRole,
        brokerAgency: inviteAgency.trim(),
        message: inviteMessage.trim() || undefined,
        allowReissue,
        ...(isAgentRole ? { supervisingBrokerId: inviteBrokerId } : {}),
      });

      const sentEmail = inviteEmail.trim();
      if (created?.delivery_status === 'failed') {
        setInviteError(
          `Invitation created for ${sentEmail}, but email delivery failed. Please check email settings or try again.`
        );
        if (onInviteSuccess) {
          await onInviteSuccess({ email: sentEmail, role: effectiveRole });
        }
        return;
      }

      setInviteSuccess(`${roleLabel} invitation sent to ${sentEmail}.`);
      setInviteEmail('');
      setInviteMessage('');
      if (onInviteSuccess) {
        await onInviteSuccess({ email: sentEmail, role: effectiveRole });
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

  const lockedBrokerObj = lockedSupervisingBrokerId
    ? brokers.find((b) => b.id === lockedSupervisingBrokerId)
    : null;

  const createAgentMissingBroker =
    isAgentRole && !lockedSupervisingBrokerId && !brokersLoading && brokers.length === 0;
  const inviteAgentMissingBroker =
    isAgentRole && !lockedSupervisingBrokerId && !brokersLoading && brokers.length === 0;

  const modalTitle =
    mode === 'create'
      ? `Create ${roleLabel} Account`
      : mode === 'created'
        ? `${roleLabel} Account Created`
        : mode === 'invite'
          ? `Invite ${roleLabel}`
          : `Add ${roleLabel}`;

  const modalSubtitle =
    mode === 'create'
      ? `Fill in the ${roleLabel.toLowerCase()} details to create an account right away.`
      : mode === 'created'
        ? 'Save or copy the one-time temporary password below before closing.'
        : mode === 'invite'
          ? `Send a 72-hour sign-up link so this ${roleLabel.toLowerCase()} can set their own password.`
          : `Choose how you want to add a new ${roleLabel}.`;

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
          <Button
            type="submit"
            form="admin-create-user-form"
            disabled={createSubmitting || createAgentMissingBroker}
          >
            {createSubmitting && <Spinner size="sm" className="text-white motion-safe:animate-spin" />}
            {createSubmitting ? 'Creating...' : `Create ${roleLabel}`}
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
          >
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
                  Create {roleLabel} Account
                </h3>
                <p className="text-xs font-normal text-on-surface-variant leading-relaxed">
                  Add a {roleLabel} immediately with a temporary password and optional PRC ID upload.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Continue</span>
              <ChevronRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Button>

          {canInvite && (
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
                    Send {roleLabel} Invite
                  </h3>
                  <p className="text-xs font-normal text-on-surface-variant leading-relaxed">
                    Email a 72-hour sign-up link so they can set their own password and upload credentials.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold text-primary">
                <span>Continue</span>
                <ChevronRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Button>
          )}
        </div>
      )}

      {mode === 'create' && (
        <form
          id="admin-create-user-form"
          autoComplete="off"
          onSubmit={handleCreateUser}
          className="flex flex-col gap-4"
        >
          {createError && (
            <Alert variant="destructive">
              <AlertDescription>{createError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            {isAdminSelectorMode && (
              <Field>
                <FieldLabel>Admin Type *</FieldLabel>
                <ToggleGroup
                  variant="outline"
                  spacing={2}
                  value={[adminSubRole]}
                  onValueChange={(values) => {
                    if (values.length > 0) {
                      setAdminSubRole(values[0]);
                    }
                  }}
                  className="w-full grid grid-cols-2"
                >
                  <ToggleGroupItem
                    value="sales_admin"
                    className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                  >
                    <span>Sales Admin</span>
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="admin"
                    className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                  >
                    <span>Super Admin</span>
                  </ToggleGroupItem>
                </ToggleGroup>
                <FieldDescription>
                  {adminSubRole === 'sales_admin'
                    ? 'Reviews client reservations, KYC documents, and company sales.'
                    : 'Full administrative access across users, brokerages, and platform settings.'}
                </FieldDescription>
              </Field>
            )}

            {isAgentRole && (
              <Field>
                <FieldLabel htmlFor="admin-create-broker">Assigned Broker *</FieldLabel>
                {lockedSupervisingBrokerId ? (
                  <div className="h-10 px-3 rounded-lg border border-outline bg-surface-variant flex items-center justify-between text-sm text-on-surface">
                    <span className="truncate font-medium">
                      {lockedBrokerObj
                        ? `${lockedBrokerObj.fullName || lockedBrokerObj.full_name || lockedBrokerObj.email} (${lockedBrokerObj.email})`
                        : 'Selected Supervising Broker'}
                    </span>
                    <Badge variant="outline" className="bg-surface text-primary border-outline shrink-0">
                      Locked
                    </Badge>
                  </div>
                ) : createAgentMissingBroker ? (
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

            <SplitNameFields values={createForm} onChange={setCreateForm} idPrefix="admin-create" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="admin-create-email">Email Address *</FieldLabel>
                <Input
                  id="admin-create-email"
                  name="new-user-email"
                  type="email"
                  autoComplete="off"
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

            {effectiveRole === 'broker' && (
              <Field>
                <FieldLabel htmlFor="admin-create-branch">Branch Name (Optional)</FieldLabel>
                <Input
                  id="admin-create-branch"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. Makati Flagship Branch"
                  value={createForm.branch_name}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, branch_name: e.target.value }))
                  }
                />
              </Field>
            )}

            {isPrcRole && (
              <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="admin-create-prc">
                      {effectiveRole === 'broker'
                        ? 'PRC Broker License No.'
                        : 'PRC License No.'}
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

                  <Field>
                    <FieldLabel>PRC ID Verification</FieldLabel>
                    <ToggleGroup
                      variant="outline"
                      spacing={2}
                      value={[createForm.verification_status]}
                      onValueChange={(values) => {
                        if (values.length > 0) {
                          setCreateForm((prev) => ({ ...prev, verification_status: values[0] }));
                        }
                      }}
                      className="w-full grid grid-cols-2"
                    >
                      <ToggleGroupItem
                        value="VERIFIED"
                        className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                      >
                        <ShieldCheck className="size-4" />
                        <span>Verified</span>
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="PENDING"
                        className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-amber-600 data-[pressed]:text-white data-[pressed]:border-amber-600"
                      >
                        <Clock className="size-4" />
                        <span>Pending</span>
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="admin-create-prc-file">
                    Upload PRC Verified ID (PDF, JPG, PNG)
                  </FieldLabel>
                  {prcFile ? (
                    <div className="h-11 px-3 rounded-lg border border-outline bg-surface flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="text-sm text-on-surface truncate">{prcFile.name}</span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove PRC ID file"
                        onClick={() => setPrcFile(null)}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ) : (
                    <label
                      htmlFor="admin-create-prc-file"
                      className="min-h-11 px-4 py-2 rounded-lg border border-dashed border-outline-variant bg-surface hover:border-primary hover:bg-surface-variant/40 transition-colors flex items-center justify-center gap-2 text-sm font-medium text-on-surface cursor-pointer"
                    >
                      <Upload className="size-4 text-primary" />
                      <span>Choose PRC ID image or PDF</span>
                      <Input
                        id="admin-create-prc-file"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={handlePrcFileChange}
                        className="sr-only"
                      />
                    </label>
                  )}
                  <FieldDescription>
                    Optional during creation. Maximum file size is 10 MB.
                  </FieldDescription>
                </Field>
              </div>
            )}

            <PasswordFieldWithStrength
              id="admin-create-temp-password"
              value={createForm.temporaryPassword}
              onChange={(temporaryPassword) =>
                setCreateForm((prev) => ({ ...prev, temporaryPassword }))
              }
            />

            {isAgentRole && (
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

          {prcUploadWarning && (
            <Alert variant="destructive">
              <AlertDescription>{prcUploadWarning}</AlertDescription>
            </Alert>
          )}

          <div className="rounded-xl border border-outline bg-surface-variant p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-on-surface">
                  {createdResult.user.fullName || createdResult.user.full_name}
                </span>
                <span className="text-xs text-on-surface-variant">{createdResult.user.email}</span>
              </div>
              <Badge variant="secondary" className="capitalize">
                {roleLabel}
              </Badge>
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
            {isAdminSelectorMode && (
              <Field>
                <FieldLabel>Admin Type *</FieldLabel>
                <ToggleGroup
                  variant="outline"
                  spacing={2}
                  value={[adminSubRole]}
                  onValueChange={(values) => {
                    if (values.length > 0) {
                      setAdminSubRole(values[0]);
                    }
                  }}
                  className="w-full grid grid-cols-2"
                >
                  <ToggleGroupItem
                    value="sales_admin"
                    className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                  >
                    <span>Sales Admin</span>
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="admin"
                    className="h-10 gap-2 text-xs font-medium data-[pressed]:bg-primary data-[pressed]:text-white data-[pressed]:border-primary"
                  >
                    <span>Super Admin</span>
                  </ToggleGroupItem>
                </ToggleGroup>
                <FieldDescription>
                  {adminSubRole === 'sales_admin'
                    ? 'Reviews client reservations, KYC documents, and company sales.'
                    : 'Full administrative access across users, brokerages, and platform settings.'}
                </FieldDescription>
              </Field>
            )}

            {isAgentRole && (
              <Field>
                <FieldLabel htmlFor="admin-invite-broker">Assigned Broker *</FieldLabel>
                {lockedSupervisingBrokerId ? (
                  <div className="h-10 px-3 rounded-lg border border-outline bg-surface-variant flex items-center justify-between text-sm text-on-surface">
                    <span className="truncate font-medium">
                      {lockedBrokerObj
                        ? `${lockedBrokerObj.fullName || lockedBrokerObj.full_name || lockedBrokerObj.email} (${lockedBrokerObj.email})`
                        : 'Selected Supervising Broker'}
                    </span>
                    <Badge variant="outline" className="bg-surface text-primary border-outline shrink-0">
                      Locked
                    </Badge>
                  </div>
                ) : inviteAgentMissingBroker ? (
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

            <Field>
              <FieldLabel htmlFor="admin-invite-agency">Brokerage</FieldLabel>
              <Input
                id="admin-invite-agency"
                type="text"
                value={inviteAgency}
                onChange={(e) => setInviteAgency(e.target.value)}
              />
            </Field>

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
