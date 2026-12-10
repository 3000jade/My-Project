import React, { useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Trash2,
  User,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import FormSelect from './FormSelect';
import DescriptionEditorModal, { stripHtml } from './DescriptionEditorModal';

const DEV_DESCRIPTION_MAX = 2000;

const BROKER_SELF_VALUE = '__BROKER_SELF__';

/**
 * Step 5: Credentials, Broker/Agent Permissions & Publish Review
 */
export default function ListingStepCredentialsReview({
  formData,
  setFormData,
  setIsDirty,
  user,
  agents = [],
  mediaPhotosCount = 0,
  onJumpToStep,
}) {
  const credentials = formData.credentials || {};
  const isAgentUser = user?.role === 'agent';
  const [devDescEditorOpen, setDevDescEditorOpen] = useState(false);
  const [confirmDirectEditOpen, setConfirmDirectEditOpen] = useState(false);

  const agentPermissions = formData.agentPermissions || {
    canEditListing: false,
    notifyBrokerOnChange: true,
  };

  const updateCredentials = (patch) => {
    setIsDirty?.(true);
    setFormData((prev) => ({
      ...prev,
      credentials: {
        ...(prev.credentials || {}),
        ...patch,
      },
    }));
  };

  const updatePermission = (patch) => {
    setIsDirty?.(true);
    setFormData((prev) => ({
      ...prev,
      agentPermissions: {
        canEditListing: false,
        notifyBrokerOnChange: true,
        ...(prev.agentPermissions || {}),
        ...patch,
      },
    }));
  };

  const handleUseMyProfile = () => {
    setIsDirty?.(true);
    setFormData((prev) => ({
      ...prev,
      handlerMode: 'broker',
      list_agent_key: user?.id || null,
      agentPermissions: {
        canEditListing: false,
        notifyBrokerOnChange: true,
      },
      credentials: {
        ...(prev.credentials || {}),
        assignedAgent: user?.fullName || user?.full_name || user?.name || formData.agent_name || '',
        brokerDhsudLicenseNo:
          user?.dhsud_accreditation_no ||
          user?.dhsud_license_no ||
          user?.dhsudLicenseNo ||
          user?.dhsud_license ||
          prev.credentials?.brokerDhsudLicenseNo ||
          '',
        prcLicenseNo:
          user?.prc_license_no ||
          user?.prc_license ||
          user?.prcLicenseNo ||
          user?.prcLicense ||
          prev.credentials?.prcLicenseNo ||
          '',
        contactNumber: user?.phone || user?.contact_number || prev.credentials?.contactNumber || '',
        contactEmail: user?.email || prev.credentials?.contactEmail || '',
      },
    }));
  };

  const handleHandlerPick = (val) => {
    setIsDirty?.(true);
    if (!val) {
      setFormData((prev) => ({
        ...prev,
        handlerMode: null,
        list_agent_key: null,
        agentPermissions: {
          canEditListing: false,
          notifyBrokerOnChange: true,
        },
      }));
      return;
    }

    if (val === BROKER_SELF_VALUE) {
      handleUseMyProfile();
      return;
    }

    const found = agents.find((a) => String(a.id) === String(val));
    setFormData((prev) => {
      const isSameAgent = String(prev.list_agent_key || '') === String(val);
      return {
        ...prev,
        handlerMode: 'agent',
        list_agent_key: val,
        agentPermissions: isSameAgent
          ? {
            canEditListing: prev.agentPermissions?.canEditListing ?? false,
            notifyBrokerOnChange: prev.agentPermissions?.notifyBrokerOnChange ?? true,
          }
          : {
            canEditListing: false,
            notifyBrokerOnChange: true,
          },
        credentials: {
          ...(prev.credentials || {}),
          assignedAgent: found?.full_name || found?.name || prev.credentials?.assignedAgent || '',
          prcLicenseNo:
            found?.prc_license_no ||
            found?.prc_license ||
            found?.prcLicenseNo ||
            found?.prcLicense ||
            prev.credentials?.prcLicenseNo ||
            '',
          contactNumber: found?.phone || prev.credentials?.contactNumber || '',
          contactEmail: found?.email || prev.credentials?.contactEmail || '',
        },
      };
    });
  };

  const selectedHandlerValue =
    formData.handlerMode === 'broker' || (user?.id && formData.list_agent_key === user.id)
      ? BROKER_SELF_VALUE
      : formData.list_agent_key
        ? String(formData.list_agent_key)
        : '';

  const isTeamAgentSelected =
    Boolean(selectedHandlerValue) && selectedHandlerValue !== BROKER_SELF_VALUE;

  const uniqueAgents = Array.from(
    new Map(agents.map((ag) => [String(ag.id), ag])).values()
  );

  const selectedAgentRecord = isTeamAgentSelected
    ? uniqueAgents.find((ag) => String(ag.id) === String(formData.list_agent_key))
    : user;
  const contactAvatarUrl =
    selectedAgentRecord?.avatar ||
    selectedAgentRecord?.avatar_url ||
    selectedAgentRecord?.profile_photo ||
    '';
  const contactDisplayName =
    credentials.assignedAgent ||
    selectedAgentRecord?.full_name ||
    selectedAgentRecord?.fullName ||
    selectedAgentRecord?.name ||
    'Listing Agent';
  const contactInitials =
    String(contactDisplayName)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'LA';
  const nameCounts = uniqueAgents.reduce((acc, ag) => {
    const base = (ag.full_name || ag.name || ag.email || 'Team Agent').trim();
    acc[base] = (acc[base] || 0) + 1;
    return acc;
  }, {});

  const handlerOptions = [
    {
      value: BROKER_SELF_VALUE,
      label: `Myself (${user?.full_name || user?.name || (user?.role === 'agent' ? 'Agent' : 'Broker')})`,
    },
    ...uniqueAgents.map((ag) => {
      const base = (ag.full_name || ag.name || ag.email || 'Team Agent').trim();
      const disambiguator = ag.email || String(ag.id).slice(0, 6);
      return {
        value: String(ag.id),
        label: nameCounts[base] > 1 && disambiguator ? `${base} (${disambiguator})` : base,
      };
    }),
  ];

  const checks = [
    {
      label: 'Listing title & price',
      done: Boolean(
        formData.title?.trim() &&
        Number(String(formData.price || '').replace(/[^0-9.]/g, '')) > 0
      ),
      step: 1,
    },
    {
      label: 'City & street address',
      done: Boolean((formData.city || formData.location) && formData.address?.trim()),
      step: 2,
    },
    {
      label: 'Floor or lot area',
      done: Boolean(Number(formData.living_area || 0) > 0 || Number(formData.lot_size_area || 0) > 0),
      step: 3,
    },
    {
      label: 'At least 1 photo uploaded',
      done: mediaPhotosCount > 0,
      step: 4,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Card 1: Legal & Developer Info */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-tertiary-container text-primary flex items-center justify-center">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-[#1E293B]">
                Legal & Project Credentials
              </CardTitle>
              <CardDescription className="text-sm text-[#64748B]">
                Compliance details that build buyer trust.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor="developer-name" className="text-sm font-semibold text-[#1E293B]">
              Developer
            </FieldLabel>
            <Input
              id="developer-name"
              type="text"
              maxLength={80}
              placeholder="e.g. Ayala Land Premier"
              value={credentials.developer || ''}
              onChange={(e) => updateCredentials({ developer: e.target.value })}
              className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
            />
          </Field>

          <Field className="md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel className="text-sm font-semibold text-on-surface">
                Developer Description
              </FieldLabel>
              {stripHtml(credentials.developerDescription || '') && (
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Remove developer description"
                  onClick={() => updateCredentials({ developerDescription: '' })}
                  className="min-h-11 px-3 border-outline bg-surface text-on-surface-variant hover:text-[#F68E61] font-semibold rounded-lg cursor-pointer"
                >
                  <Trash2 data-icon="inline-start" className="text-[#F68E61]" />
                  Remove
                </Button>
              )}
            </div>
            <div
              onClick={() => setDevDescEditorOpen(true)}
              role="button"
              aria-label="Edit developer description"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setDevDescEditorOpen(true);
                }
              }}
              className="min-h-20 p-3.5 rounded-lg border border-outline bg-surface hover:border-outline-variant transition-colors cursor-pointer flex flex-col justify-between gap-2"
            >
              <p className="text-sm leading-relaxed whitespace-pre-line line-clamp-3 text-on-surface-variant">
                {stripHtml(credentials.developerDescription || '') ||
                  'Share developer track record, completed projects, and warranty highlights...'}
              </p>
              <span className="text-xs tabular-nums text-on-surface-variant self-end">
                {stripHtml(credentials.developerDescription || '').length} / {DEV_DESCRIPTION_MAX}
              </span>
            </div>
          </Field>

          <Field className="md:col-span-2">
            <FieldLabel htmlFor="dhsud-license" className="text-sm font-semibold text-[#1E293B]">
              DHSUD License No.
            </FieldLabel>
            <Input
              id="dhsud-license"
              type="text"
              maxLength={48}
              placeholder="e.g. DHSUD-NCR-LTS-12345"
              value={credentials.dhsudLicenseNo || ''}
              onChange={(e) => updateCredentials({ dhsudLicenseNo: e.target.value })}
              className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
            />
          </Field>
        </CardContent>
      </Card>

      {/* Card 2: Agent / Broker Contact & Permissions */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-tertiary-container text-primary flex items-center justify-center">
                <UserCheck className="size-4" />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold text-[#1E293B]">
                  Listing Contact
                </CardTitle>
                <CardDescription className="text-sm text-[#64748B]">
                  Choose whether you (the Broker) or a Team Agent handles this listing.
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5 flex flex-col gap-5">
          {/* Centered large profile picture for listing agent */}
          <div className="flex flex-col items-center justify-center gap-2 py-1">
            <Avatar className="size-24 border border-[#E2E8F0] shadow-xs">
              {contactAvatarUrl ? (
                <AvatarImage src={contactAvatarUrl} alt={contactDisplayName} />
              ) : null}
              <AvatarFallback className="bg-tertiary-container text-primary text-xl font-semibold">
                {contactInitials}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-semibold text-[#1E293B] text-center">
              {contactDisplayName}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {!isAgentUser && (
              <Field className="md:col-span-2">
                <FieldLabel htmlFor="assigned-agent-select" className="text-sm font-semibold text-[#1E293B]">
                  Assign an Agent
                </FieldLabel>
                <FormSelect
                  id="assigned-agent-select"
                  value={selectedHandlerValue}
                  icon={User}
                  placeholder="Select Broker (Myself) or Team Agent"
                  allowClear
                  clearLabel="Unassigned"
                  options={handlerOptions}
                  onValueChange={handleHandlerPick}
                />
              </Field>
            )}

            {/* Agent Edit Permission Switch (with approval gate) when a broker selects a team agent */}
            {!isAgentUser && isTeamAgentSelected && (
              <div className="md:col-span-2 p-4 rounded-xl border border-outline bg-background flex flex-col gap-3">
                <span className="text-xs font-bold uppercase tracking-wide text-primary">
                  Agent Permissions
                </span>

                <div className="flex items-start justify-between gap-4">
                  <label htmlFor="perm-can-edit" className="flex flex-col cursor-pointer">
                    <span className="text-sm font-semibold text-on-surface">
                      Allow direct edits without broker approval
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      When off, the assigned agent submits changes for your review before publishing. You are always notified whenever changes are made.
                    </span>
                    {selectedAgentRecord &&
                      (selectedAgentRecord.permission_grants?.edit_listings === false ||
                        (selectedAgentRecord.verification_status &&
                          selectedAgentRecord.verification_status !== 'VERIFIED')) && (
                        <span className="text-xs text-amber-700 font-medium mt-1">
                          Note: This agent&apos;s account currently blocks direct edits (
                          {selectedAgentRecord.verification_status &&
                          selectedAgentRecord.verification_status !== 'VERIFIED'
                            ? `status: ${selectedAgentRecord.verification_status}`
                            : 'edit_listings permission disabled'}
                          ).
                        </span>
                      )}
                  </label>
                  <Switch
                    id="perm-can-edit"
                    checked={Boolean(agentPermissions.canEditListing)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setConfirmDirectEditOpen(true);
                      } else {
                        updatePermission({ canEditListing: false, notifyBrokerOnChange: true });
                      }
                    }}
                    className="mt-0.5 shrink-0 cursor-pointer"
                  />
                </div>
              </div>
            )}

            <Field>
              <FieldLabel htmlFor="assigned-agent-name" className="text-sm font-semibold text-[#1E293B]">
                Contact Name
              </FieldLabel>
              <Input
                id="assigned-agent-name"
                type="text"
                maxLength={80}
                placeholder="e.g. Maria Santos"
                value={credentials.assignedAgent || ''}
                onChange={(e) => updateCredentials({ assignedAgent: e.target.value })}
                disabled={isAgentUser}
                className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm disabled:bg-slate-50 disabled:text-slate-600 disabled:cursor-not-allowed"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="prc-license" className="text-sm font-semibold text-[#1E293B]">
                PRC License No.
              </FieldLabel>
              <Input
                id="prc-license"
                type="text"
                maxLength={32}
                placeholder="e.g. 0012345"
                value={credentials.prcLicenseNo || ''}
                onChange={(e) => updateCredentials({ prcLicenseNo: e.target.value })}
                disabled={isAgentUser}
                className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm disabled:bg-slate-50 disabled:text-slate-600 disabled:cursor-not-allowed"
              />
            </Field>

            {!isAgentUser && selectedHandlerValue === BROKER_SELF_VALUE && (
              <Field>
                <FieldLabel htmlFor="broker-dhsud-license" className="text-sm font-semibold text-[#1E293B]">
                  Broker DHSUD License No.
                </FieldLabel>
                <Input
                  id="broker-dhsud-license"
                  type="text"
                  maxLength={48}
                  placeholder="e.g. DHSUD-NCR-B-001234"
                  value={credentials.brokerDhsudLicenseNo || ''}
                  onChange={(e) => updateCredentials({ brokerDhsudLicenseNo: e.target.value })}
                  className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
                />
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="contact-number" className="text-sm font-semibold text-[#1E293B]">
                Contact Number
              </FieldLabel>
              <PhoneNumberInput
                id="contact-number"
                value={credentials.contactNumber || ''}
                onChange={(val) => updateCredentials({ contactNumber: val })}
                disabled={isAgentUser}
                inputClassName="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm disabled:bg-slate-50 disabled:text-slate-600"
                selectClassName="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="contact-email" className="text-sm font-semibold text-[#1E293B]">
                Contact Email
              </FieldLabel>
              <Input
                id="contact-email"
                type="email"
                maxLength={120}
                placeholder="e.g. inquiries@humanshelter.ph"
                value={credentials.contactEmail || ''}
                onChange={(e) => updateCredentials({ contactEmail: e.target.value })}
                disabled={isAgentUser}
                className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm disabled:bg-slate-50 disabled:text-slate-600 disabled:cursor-not-allowed"
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      {/* Card 3: Readiness Checklist */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold text-[#1E293B]">
            Ready to Publish Checklist
          </CardTitle>
          <CardDescription className="text-sm text-[#64748B]">
            Quick check before your listing goes live.
          </CardDescription>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-4 flex flex-col gap-2.5">
          {checks.map((item) => (
            <Button
              key={item.label}
              type="button"
              variant="outline"
              onClick={() => !item.done && onJumpToStep?.(item.step)}
              className="h-auto min-h-11 w-full px-3.5 py-2 rounded-lg border-outline bg-background flex items-center justify-between text-left hover:border-outline-variant transition-colors cursor-pointer normal-case tracking-normal font-normal"
            >
              <span className="flex items-center gap-2.5 text-sm font-medium text-on-surface">
                {item.done ? (
                  <CheckCircle2 className="size-4 text-primary shrink-0" />
                ) : (
                  <AlertCircle className="size-4 text-accent shrink-0" />
                )}
                {item.label}
              </span>
              <span className="text-xs font-semibold text-primary">
                {item.done ? 'Complete' : `Go to Step ${item.step}`}
              </span>
            </Button>
          ))}
        </CardContent>
      </Card>

      <DescriptionEditorModal
        open={devDescEditorOpen}
        onOpenChange={setDevDescEditorOpen}
        title="Developer Description"
        subtitle="Share the developer's background, track record, and project credentials."
        initialValue={credentials.developerDescription || ''}
        maxLength={DEV_DESCRIPTION_MAX}
        placeholder="Describe the developer's track record and notable projects..."
        onSave={(html) => {
          updateCredentials({ developerDescription: html });
          setDevDescEditorOpen(false);
        }}
      />

      <AlertDialog open={confirmDirectEditOpen} onOpenChange={setConfirmDirectEditOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Allow direct edits without broker approval?</AlertDialogTitle>
            <AlertDialogDescription>
              {contactDisplayName} will be able to update and publish changes to this listing immediately without waiting for your review. You will still be notified whenever changes are made.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                updatePermission({ canEditListing: true, notifyBrokerOnChange: true });
                setConfirmDirectEditOpen(false);
              }}
            >
              Allow Direct Edits
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
