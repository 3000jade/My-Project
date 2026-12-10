import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  Loader2,
  ArrowRight,
  Award,
  Upload,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { ProfileCardStudio } from '@/components/profile';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  useToast,
  Toaster,
} from '@/components/ui';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { FieldGroup, Field, FieldLabel, FieldDescription } from '@/components/ui/field';
import { profileService } from '@/services/profileService';
import { agentCredentialsService } from '@/services/agentCredentialsService';
import { branchService, DEFAULT_BRANCH_FALLBACKS } from '@/services/branchService';
import { useAuth } from '@/context/AuthContext';

const TRACKED_KEYS = [
  'name',
  'first_name',
  'middle_name',
  'last_name',
  'display_name',
  'avatar',
  'phone',
  'bio',
  'firm_name',
  'branch_name',
  'prc_license_no',
  'prc_validity',
  'dhsud_accreditation_no',
  'dhsud_validity',
];

export default function BrokerProfile() {
  const navigate = useNavigate();
  const { toast } = useToast();
  let auth = null;
  try {
    auth = useAuth();
  } catch {
    // Handled gracefully when rendered in isolated test runners
  }
  const logout = auth?.logout;

  const [profile, setProfile] = useState({});
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState(null);
  const [focusedSection, setFocusedSection] = useState(null);
  const [branchOptions, setBranchOptions] = useState(DEFAULT_BRANCH_FALLBACKS);
  const [licenseDocs, setLicenseDocs] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const fileInputRef = React.useRef(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await profileService.getProfile({ role: 'broker' });
      setProfile(data);
      setDraft(data);
      if (data?.id) {
        agentCredentialsService
          .listAgentCredentials(data.id)
          .then((docs) => setLicenseDocs(Array.isArray(docs) ? docs : []))
          .catch(() => {});
      }
      branchService
        .listBranches()
        .then((items) => {
          if (Array.isArray(items) && items.length > 0) {
            setBranchOptions(items);
          }
        })
        .catch(() => {});
    } catch (err) {
      const msg = err.message || 'Failed to load broker profile.';
      setError(msg);
      toast({
        title: 'Profile Error',
        description: 'Could not synchronize profile data.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const isDirty = useMemo(
    () => TRACKED_KEYS.some((k) => String(draft[k] ?? '') !== String(profile[k] ?? '')),
    [draft, profile]
  );

  const handleSave = async (nextDraft) => {
    setSaving(true);
    try {
      const displayName =
        nextDraft.display_name ||
        nextDraft.name ||
        [nextDraft.first_name, nextDraft.middle_name, nextDraft.last_name].filter(Boolean).join(' ').trim();
      const updated = await profileService.updateProfile(
        {
          name: displayName,
          fullName: displayName,
          first_name: nextDraft.first_name ?? '',
          middle_name: nextDraft.middle_name ?? '',
          last_name: nextDraft.last_name ?? '',
          display_name: displayName,
          avatar: nextDraft.avatar ?? '',
          phone: nextDraft.phone ?? '',
          bio: nextDraft.bio ?? '',
          firm_name: nextDraft.firm_name ?? '',
          branch_name: nextDraft.branch_name ?? '',
          prc_license_no: nextDraft.prc_license_no ?? '',
          prc_validity: nextDraft.prc_validity ?? '',
          dhsud_accreditation_no: nextDraft.dhsud_accreditation_no ?? '',
          dhsud_validity: nextDraft.dhsud_validity ?? '',
        },
        { role: 'broker' }
      );
      const nextState = {
        ...nextDraft,
        ...updated,
        updated_at: updated?.updated_at || new Date().toISOString(),
      };
      setProfile(nextState);
      setDraft(nextState);
      auth?.validateSession?.().catch(() => {});
      toast({
        title: 'Profile Saved',
        description: 'Broker credentials and public card updated successfully.',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Save Failed',
        description: err.message || 'Could not save broker profile.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      if (logout) {
        await logout();
      }
    } catch (err) {
      console.warn('Logout error:', err.message);
    } finally {
      navigate('/login');
    }
  };

  const resolvedBranchOptions = useMemo(() => {
    const base = [...branchOptions];
    if (draft.branch_name && !base.some((b) => (b.name || b) === draft.branch_name)) {
      base.unshift({ id: 'custom', name: draft.branch_name, address: draft.branch_address || '' });
    }
    return base;
  }, [branchOptions, draft.branch_name, draft.branch_address]);

  const selectedBranchObj = useMemo(
    () => resolvedBranchOptions.find((b) => (b.name || b) === draft.branch_name) || null,
    [resolvedBranchOptions, draft.branch_name]
  );

  const handleUploadLicense = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: 'Unsupported File Type',
          description: 'Please upload a PDF, JPG, PNG, or WEBP license scan.',
          variant: 'destructive',
        });
        e.target.value = '';
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: 'File Too Large',
          description: 'License documents must be 10 MB or smaller.',
          variant: 'destructive',
        });
        e.target.value = '';
        return;
      }

      setUploadingDoc(true);
      try {
        const uploaded = await agentCredentialsService.uploadCredential({
          file,
          kind: 'prc',
        });
        if (uploaded) {
          setLicenseDocs((prev) => [uploaded, ...prev]);
        }
        toast({
          title: 'License Uploaded',
          description: `${file.name} uploaded to your broker credentials.`,
          variant: 'success',
        });
      } catch (err) {
        toast({
          title: 'Upload Failed',
          description: err?.data?.error || err?.message || 'Could not upload license document.',
          variant: 'destructive',
        });
      } finally {
        setUploadingDoc(false);
        if (e.target) e.target.value = '';
      }
    },
    [toast]
  );

  const identityExtraFields = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor="broker-firm-name" className="text-sm font-medium text-on-surface">
          Operating Entity / Firm Name
        </FieldLabel>
        <Input
          id="broker-firm-name"
          type="text"
          value={draft.firm_name || ''}
          onChange={(e) => setDraft((prev) => ({ ...prev, firm_name: e.target.value }))}
          onFocus={() => setFocusedSection('identity')}
          onBlur={() => setFocusedSection(null)}
          placeholder="Precision Trust Realty Operations Inc."
          className="h-10 bg-surface border-outline text-on-surface rounded-lg"
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="broker-branch-select" className="text-sm font-medium text-on-surface">
          Office Branch
        </FieldLabel>
        <Select
          value={draft.branch_name || ''}
          onValueChange={(val) => setDraft((prev) => ({ ...prev, branch_name: val }))}
        >
          <SelectTrigger
            id="broker-branch-select"
            aria-label="Office Branch"
            className="h-10 bg-surface border-outline text-on-surface rounded-lg"
          >
            <SelectValue placeholder="Select an office branch" />
          </SelectTrigger>
          <SelectContent>
            {resolvedBranchOptions.map((branch) => {
              const name = branch.name || branch;
              return (
                <SelectItem key={branch.id || name} value={name}>
                  {name}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        {selectedBranchObj?.address && (
          <FieldDescription className="text-xs text-on-surface-variant">
            {selectedBranchObj.address}
          </FieldDescription>
        )}
      </Field>
    </div>
  );

  const extraTabs = useMemo(
    () => [
      {
        id: 'credentials',
        label: 'Firm Licenses',
        icon: Award,
        content: (
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="p-5 pb-4 border-b border-outline">
              <CardTitle className="text-base font-semibold text-on-surface flex items-center gap-2">
                <ShieldCheck className="size-5 text-primary" />
                Supervising Broker Accreditations
              </CardTitle>
              <CardDescription className="text-sm text-on-surface-variant">
                Principal PRC and DHSUD registrations. Only verified standing appears on your public card.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 flex flex-col gap-5">
              <FieldGroup className="gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="broker-prc-no" className="text-sm font-medium text-on-surface">
                      Principal PRC Broker License
                    </FieldLabel>
                    <Input
                      id="broker-prc-no"
                      type="text"
                      value={draft.prc_license_no || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, prc_license_no: e.target.value }))
                      }
                      onFocus={() => setFocusedSection('credentials')}
                      onBlur={() => setFocusedSection(null)}
                      placeholder="PRC-REB-0019582"
                      className="h-10 bg-surface border-outline text-on-surface rounded-lg font-mono"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="broker-prc-validity" className="text-sm font-medium text-on-surface">
                      PRC License Validity
                    </FieldLabel>
                    <Input
                      id="broker-prc-validity"
                      type="date"
                      value={draft.prc_validity || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, prc_validity: e.target.value }))
                      }
                      onFocus={() => setFocusedSection('credentials')}
                      onBlur={() => setFocusedSection(null)}
                      className="h-10 bg-surface border-outline text-on-surface rounded-lg font-mono"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="broker-dhsud-no" className="text-sm font-medium text-on-surface">
                      DHSUD Firm Registration
                    </FieldLabel>
                    <Input
                      id="broker-dhsud-no"
                      type="text"
                      value={draft.dhsud_accreditation_no || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, dhsud_accreditation_no: e.target.value }))
                      }
                      onFocus={() => setFocusedSection('credentials')}
                      onBlur={() => setFocusedSection(null)}
                      placeholder="DHSUD-NCR-AA-2022-0941"
                      className="h-10 bg-surface border-outline text-on-surface rounded-lg font-mono"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="broker-dhsud-validity" className="text-sm font-medium text-on-surface">
                      DHSUD Registration Validity
                    </FieldLabel>
                    <Input
                      id="broker-dhsud-validity"
                      type="date"
                      value={draft.dhsud_validity || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, dhsud_validity: e.target.value }))
                      }
                      onFocus={() => setFocusedSection('credentials')}
                      onBlur={() => setFocusedSection(null)}
                      className="h-10 bg-surface border-outline text-on-surface rounded-lg font-mono"
                    />
                  </Field>
                </div>
              </FieldGroup>

              <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      Upload License Document
                    </p>
                    <FieldDescription className="text-xs text-on-surface-variant">
                      Upload a clear scan of your PRC Broker License or DHSUD Registration (PDF, JPG, PNG, WEBP, max 10 MB).
                    </FieldDescription>
                  </div>
                  <div>
                    <Input
                      ref={fileInputRef}
                      id="broker-license-upload"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      aria-label="Upload License Document"
                      onChange={handleUploadLicense}
                      className="sr-only"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={uploadingDoc}
                      onClick={() => fileInputRef.current?.click()}
                      className="h-11 px-4 gap-2 border-outline bg-surface text-on-surface"
                    >
                      {uploadingDoc ? (
                        <Loader2 className="size-4 motion-safe:animate-spin" />
                      ) : (
                        <Upload className="size-4 text-primary" />
                      )}
                      {uploadingDoc ? 'Uploading...' : 'Upload License'}
                    </Button>
                  </div>
                </div>

                {licenseDocs.length > 0 && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-outline">
                    {licenseDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-surface border border-outline text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0 truncate text-on-surface font-medium">
                          <FileText className="size-4 text-primary shrink-0" />
                          <span className="truncate">{doc.name || doc.file_name || 'License Document'}</span>
                        </span>
                        <a
                          href={doc.viewUrl || agentCredentialsService.getDocumentContentUrl(doc.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary font-semibold hover:underline shrink-0"
                        >
                          <span>View</span>
                          <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 bg-background rounded-xl border border-outline text-xs text-on-surface-variant flex flex-col gap-1">
                <span className="font-semibold text-on-surface uppercase tracking-wider">
                  Administrative Authority
                </span>
                <p>
                  Holds full operational oversight for firm listing publications, consultant accreditation approvals, inquiry triage reassignment, and sales conveyancing audits.
                </p>
              </div>
            </CardContent>
          </Card>
        ),
      },
    ],
    [draft, licenseDocs, uploadingDoc, handleUploadLicense]
  );

  const securityExtraContent = (
    <Card className="bg-surface border border-outline rounded-xl shadow-xs">
      <CardHeader className="pb-4 border-b border-outline">
        <CardTitle className="text-xl font-semibold text-on-surface">
          Quick Navigation &amp; Session
        </CardTitle>
        <CardDescription className="text-xs text-on-surface-variant">
          Jump to public or executive views, or sign out of this session.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-5 flex flex-col gap-3">
        <Link
          to="/"
          className="h-11 px-4 rounded-lg bg-background hover:bg-surface-variant text-on-surface text-xs font-medium flex items-center justify-between border border-outline transition-colors"
        >
          <span className="flex items-center gap-2">
            <Home className="size-4 text-primary" />
            Public Home Page
          </span>
          <ArrowRight className="size-4 text-on-surface-variant" />
        </Link>

        <Link
          to="/broker/dashboard"
          className="h-11 px-4 rounded-lg bg-background hover:bg-surface-variant text-on-surface text-xs font-medium flex items-center justify-between border border-outline transition-colors"
        >
          <span className="flex items-center gap-2">
            <LayoutDashboard className="size-4 text-primary" />
            Broker Dashboard
          </span>
          <ArrowRight className="size-4 text-on-surface-variant" />
        </Link>

        <Button
          type="button"
          variant="outline"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full h-11 bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 normal-case"
        >
          <LogOut data-icon="inline-start" className="text-rose-600" />
          {loggingOut ? 'Signing out...' : 'Sign Out of Session'}
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div data-testid="broker-profile-portal" className="w-full min-w-0">
      <Toaster />
      <ProfileCardStudio
        layout="master-detail"
        role="broker"
        title="Broker Executive Profile & Settings"
        subtitle="Manage your principal credentials, firm licenses, and session security."
        breadcrumbs={[
          { label: 'Dashboard', to: '/broker/dashboard' },
          { label: 'Profile' },
        ]}
        headerActions={
          <>
            <Button
              asChild
              variant="outline"
              className="h-11 px-4 border-outline bg-surface text-on-surface normal-case"
            >
              <Link to="/" title="Return to Public Site">
                <Home data-icon="inline-start" className="text-on-surface-variant" />
                Home Page
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              disabled={loggingOut}
              className="h-11 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 normal-case"
            >
              <LogOut data-icon="inline-start" className="text-rose-600" />
              {loggingOut ? 'Signing out...' : 'Logout'}
            </Button>
          </>
        }
        profile={profile}
        draft={draft}
        onDraftChange={setDraft}
        onSave={handleSave}
        onDiscard={() => setDraft(profile)}
        onRefresh={loadProfile}
        loading={loading}
        saving={saving}
        error={error}
        isDirty={isDirty}
        identityExtraFields={identityExtraFields}
        extraTabs={extraTabs}
        securityExtraContent={securityExtraContent}
        focusedSection={focusedSection}
        onFocusSection={setFocusedSection}
        testId="broker-profile-studio"
      />
    </div>
  );
}
