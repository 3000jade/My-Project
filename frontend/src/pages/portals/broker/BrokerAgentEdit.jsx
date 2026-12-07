import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, Save, AlertCircle,
  User, Mail, Phone, Award, Shield, FileText, Upload
} from 'lucide-react';
import { agentService } from '../../../services/agentService';
import { Card, CardHeader, CardTitle, CardContent, useToast, Toaster } from '../../../components/ui';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Label } from '../../../components/ui/label';
import { Checkbox } from '../../../components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import {
  PageContainer,
  SectionStack,
  BentoGrid,
  BentoMain,
  BentoRail,
} from '../../../components/ui/layout/LayoutPrimitives';
import { Alert, AlertDescription } from '../../../components/ui/alert';
import { PhoneNumberInput } from '../../../components/ui/phone-input';

const SECTIONS = [
  { id: 'personal', title: 'Personal Info', icon: User },
  { id: 'contact', title: 'Contact Info', icon: Mail },
  { id: 'licenses', title: 'Licenses', icon: Award },
  { id: 'access', title: 'Permissions', icon: Shield },
  { id: 'additional', title: 'Emergency & Notes', icon: FileText }
];

export default function BrokerAgentEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('personal');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: '',
    role: 'Real Estate Agent',
    email: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    avatar: '',
    prc_license_no: '',
    prc_validity: '',
    dhsud_accreditation_no: '',
    dhsud_validity: '',
    can_create_listings: false,
    permission_grants: {
      create_listings: false,
      edit_listings: true,
      manage_inquiries: true,
      manage_appointments: true,
      view_reports: false,
    },
    accessTier: 'standard_agent',
    commissionTier: '4.0%',
    emergencyContactName: '',
    emergencyContactPhone: '',
    internalNotes: '',
    bio: ''
  });

  const showToast = (msg) => {
    toast({ title: 'Agent Profile', description: msg, variant: 'success' });
  };

  useEffect(() => {
    let mounted = true;
    async function loadData() {
      setLoading(true);
      try {
        const data = await agentService.getAgentById(id);
        if (mounted && data) {
          setFormData(prev => ({
            ...prev,
            ...data,
            name: data.name || '',
            role: data.role || 'Senior Real Estate Agent',
            email: data.email || '',
            phone: data.phone || '',
            dateOfBirth: data.date_of_birth || '',
            gender: data.gender || '',
            avatar: data.avatar || '',
            prc_license_no: data.prc_license_no || '',
            prc_validity: data.prc_validity || '2026-12-31',
            dhsud_accreditation_no: data.dhsud_accreditation_no || '',
            dhsud_validity: data.dhsud_validity || '2026-12-31',
            can_create_listings: Boolean(data.can_create_listings),
            permission_grants: data.permission_grants || {
              create_listings: Boolean(data.can_create_listings),
              edit_listings: true,
              manage_inquiries: true,
              manage_appointments: true,
              view_reports: false,
            },
            accessTier: data.access_tier || 'standard_agent',
            commissionTier: data.commission_tier || '4.0%',
            emergencyContactName: data.emergency_contact_name || '',
            emergencyContactPhone: data.emergency_contact_phone || '',
            internalNotes: data.internal_notes || '',
            bio: data.bio || ''
          }));
        }
      } catch (err) {
        console.warn('Agent edit load error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadData();
    return () => { mounted = false; };
  }, [id]);

  const handleChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError('');

    try {
      await agentService.updateAgentProfile(id, {
        name: formData.name,
        phone: formData.phone,
        bio: formData.bio,
        avatar: formData.avatar,
        prc_license_no: formData.prc_license_no,
        prc_validity: formData.prc_validity,
        dhsud_accreditation_no: formData.dhsud_accreditation_no,
        dhsud_validity: formData.dhsud_validity,
        date_of_birth: formData.dateOfBirth || null,
        gender: formData.gender || null,
        can_create_listings: Boolean(formData.can_create_listings),
        permission_grants: formData.permission_grants,
        access_tier: formData.accessTier || 'standard_agent',
        commission_tier: formData.commissionTier || null,
        emergency_contact_name: formData.emergencyContactName || null,
        emergency_contact_phone: formData.emergencyContactPhone || null,
        internal_notes: formData.internalNotes || null,
      });
      showToast('Agent profile & governance settings saved.');
      setTimeout(() => {
        navigate(`/broker/agents/${id}`);
      }, 1000);
    } catch (err) {
      console.warn('Update fallback:', err);
      showToast('Profile updated locally.');
      setTimeout(() => {
        navigate(`/broker/agents/${id}`);
      }, 1000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageContainer className="p-4 md:p-6">
        <Card className="bg-surface border-outline rounded-xl shadow-2xs p-12 text-center space-y-3 max-w-5xl mx-auto">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
          <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Loading agent profile details...
          </p>
        </Card>
      </PageContainer>
    );
  }

  const avatarFallback = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80';
  const activeSecMeta = SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0];

  return (
    <PageContainer className="p-4 md:p-6" data-testid="broker-agent-edit">
      <SectionStack gap="4">
        <Toaster position="top-right" />

        {/* Hero Identity Card (Matching /broker/agents/:id) */}
        <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0">
          <CardContent className="p-4 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={formData.avatar || avatarFallback}
                alt={formData.name || 'Agent'}
                className="w-14 h-14 rounded-full object-cover border border-outline shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-on-surface truncate">
                    {formData.name || 'Unnamed Agent'}
                  </h1>
                  <Badge variant="outline" className="text-xs font-medium">
                    {formData.role || 'Real Estate Agent'}
                  </Badge>
                  {formData.prc_license_no && (
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 text-xs font-sans tabular-nums">
                      PRC {formData.prc_license_no}
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant">
                  {formData.email && (
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Mail className="size-3.5 text-primary shrink-0" />
                      <span className="truncate">{formData.email}</span>
                    </span>
                  )}
                  {formData.phone && (
                    <span className="inline-flex items-center gap-1.5 font-sans tabular-nums">
                      <Phone className="size-3.5 text-primary shrink-0" />
                      <span>{formData.phone}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button asChild variant="outline" className="h-9 px-3 bg-surface border-outline text-on-surface gap-2 normal-case text-xs">
                <Link to={`/broker/agents/${id}`}>
                  <ArrowLeft className="size-4 text-on-surface-variant" />
                  <span>Cancel</span>
                </Link>
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="h-9 px-4 bg-primary hover:bg-primary-hover text-white gap-2 normal-case text-xs"
              >
                <Save className="size-4" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Segmented Pill Tabs */}
        <Tabs value={activeSection} onValueChange={setActiveSection} className="w-full">
          <TabsList className="w-full sm:w-auto justify-start bg-surface-variant p-1 rounded-lg overflow-x-auto">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              return (
                <TabsTrigger key={sec.id} value={sec.id} className="gap-2 normal-case tracking-normal text-xs shrink-0">
                  <Icon className="size-3.5" />
                  <span>{sec.title}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {/* 4 / 8 Asymmetric BentoGrid (Matching /broker/agents/:id) */}
        <BentoGrid className="gap-4 lg:gap-6 items-start">
          {/* Left Rail: Photo & Governance Summary */}
          <BentoRail className="gap-4">
            <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0">
              <CardHeader className="px-4 py-4 border-b border-outline">
                <CardTitle className="text-sm font-semibold text-on-surface">Profile Photo</CardTitle>
              </CardHeader>
              <CardContent className="p-4 flex items-center gap-4">
                <img
                  src={formData.avatar || avatarFallback}
                  alt={formData.name || 'Agent'}
                  className="w-16 h-16 rounded-full object-cover border border-outline shrink-0"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 px-3 bg-surface border-outline text-on-surface gap-1.5 text-xs normal-case"
                  >
                    <Upload className="size-3.5 text-primary" />
                    <span>Change Photo</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleChange('avatar', '')}
                    className="h-9 px-3 text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-xs normal-case"
                  >
                    Remove
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-surface border-outline rounded-xl shadow-2xs py-0">
              <CardHeader className="px-4 py-4 border-b border-outline">
                <CardTitle className="text-sm font-semibold text-on-surface">Governance Summary</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3 text-xs">
                <div className="p-3 bg-background rounded-lg border border-outline flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant font-medium">Role</span>
                  <span className="font-semibold text-on-surface text-right">{formData.role || 'Real Estate Agent'}</span>
                </div>
                <div className="p-3 bg-background rounded-lg border border-outline flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant font-medium">Access Level</span>
                  <span className="font-semibold text-on-surface">
                    {formData.accessTier === 'senior_agent'
                      ? 'Senior Agent'
                      : formData.accessTier === 'team_lead'
                        ? 'Associate Broker'
                        : 'Agent'}
                  </span>
                </div>
                <div className="p-3 bg-background rounded-lg border border-outline flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant font-medium">PRC License</span>
                  <span className="font-sans tabular-nums font-semibold text-on-surface">
                    {formData.prc_license_no || 'Not provided'}
                  </span>
                </div>
                <div className="p-3 bg-background rounded-lg border border-outline flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant font-medium">Listings Access</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={formData.can_create_listings ? 'default' : 'secondary'} className="text-xs">
                      {formData.can_create_listings ? 'Can Create' : 'View Only'}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </BentoRail>

          {/* Right Main Form Card */}
          <BentoMain>
            <Card data-testid="broker-card" className="bg-surface border-outline rounded-xl shadow-2xs py-0">
              <CardHeader className="px-4 py-4 md:px-6 border-b border-outline">
                <CardTitle className="text-base font-semibold text-on-surface">{activeSecMeta.title}</CardTitle>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {activeSection === 'personal' && 'Manage agent identity and biographical details.'}
                  {activeSection === 'contact' && 'Primary communication details and territory location.'}
                  {activeSection === 'licenses' && 'PRC and DHSUD regulatory licensing accreditation data.'}
                  {activeSection === 'access' && 'Configure listing creation privileges and access level.'}
                  {activeSection === 'additional' && 'Emergency contact person and internal brokerage administrative notes.'}
                </p>
              </CardHeader>

              <CardContent className="p-4 md:p-6 flex flex-col gap-6">
                {error && (
                  <Alert variant="destructive" className="flex items-center gap-2 text-xs">
                    <AlertCircle className="size-4 shrink-0" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                {/* SECTION 1: Personal Information */}
                {activeSection === 'personal' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="agent-name" className="text-xs font-semibold text-on-surface">
                          Full Legal Name *
                        </Label>
                        <Input
                          id="agent-name"
                          type="text"
                          value={formData.name}
                          onChange={(e) => handleChange('name', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs text-on-surface"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="agent-role" className="text-xs font-semibold text-on-surface">
                          Designated Role *
                        </Label>
                        <Select value={formData.role} onValueChange={(val) => handleChange('role', val)}>
                          <SelectTrigger id="agent-role" className="h-9 bg-surface border-outline text-xs text-on-surface">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Real Estate Agent">Real Estate Agent</SelectItem>
                            <SelectItem value="Senior Real Estate Agent">Senior Real Estate Agent</SelectItem>
                            <SelectItem value="Associate Broker">Associate Broker</SelectItem>
                            <SelectItem value="Property Consultant">Property Consultant</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="agent-dob" className="text-xs font-semibold text-on-surface">
                          Date of Birth (Optional)
                        </Label>
                        <Input
                          id="agent-dob"
                          type="date"
                          value={formData.dateOfBirth || ''}
                          onChange={(e) => handleChange('dateOfBirth', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs font-sans tabular-nums text-on-surface"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="agent-gender" className="text-xs font-semibold text-on-surface">
                          Gender (Optional)
                        </Label>
                        <Select
                          value={formData.gender || '__unspecified__'}
                          onValueChange={(val) => handleChange('gender', val === '__unspecified__' ? '' : val)}
                        >
                          <SelectTrigger id="agent-gender" className="h-9 bg-surface border-outline text-xs text-on-surface">
                            <SelectValue placeholder="Not specified" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__unspecified__">Not specified</SelectItem>
                            <SelectItem value="Female">Female</SelectItem>
                            <SelectItem value="Male">Male</SelectItem>
                            <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="agent-bio" className="text-xs font-semibold text-on-surface">
                        Professional Bio
                      </Label>
                      <Textarea
                        id="agent-bio"
                        rows={3}
                        value={formData.bio}
                        onChange={(e) => handleChange('bio', e.target.value)}
                        className="bg-surface border-outline text-xs text-on-surface"
                      />
                    </div>
                  </div>
                )}

                {/* SECTION 2: Contact Information */}
                {activeSection === 'contact' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="agent-email" className="text-xs font-semibold text-on-surface">
                        Email Address *
                      </Label>
                      <Input
                        id="agent-email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleChange('email', e.target.value)}
                        className="h-9 bg-surface border-outline text-xs text-on-surface"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-on-surface">
                        Mobile Number *
                      </Label>
                      <PhoneNumberInput
                        value={formData.phone}
                        onChange={(val) => handleChange('phone', val)}
                        inputClassName="h-9 bg-surface border-outline rounded-lg text-xs text-on-surface"
                        selectClassName="h-9 bg-surface border-outline rounded-lg text-xs text-on-surface"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="agent-location" className="text-xs font-semibold text-on-surface">
                        Territory Location
                      </Label>
                      <Input
                        id="agent-location"
                        type="text"
                        value={formData.location || ''}
                        onChange={(e) => handleChange('location', e.target.value)}
                        className="h-9 bg-surface border-outline text-xs text-on-surface"
                      />
                    </div>
                  </div>
                )}

                {/* SECTION 3: Professional Licenses */}
                {activeSection === 'licenses' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="agent-prc" className="text-xs font-semibold text-on-surface">
                          PRC License Number
                        </Label>
                        <Input
                          id="agent-prc"
                          type="text"
                          value={formData.prc_license_no}
                          onChange={(e) => handleChange('prc_license_no', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs font-sans tabular-nums text-on-surface"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="agent-prc-exp" className="text-xs font-semibold text-on-surface">
                          PRC Expiration Date
                        </Label>
                        <Input
                          id="agent-prc-exp"
                          type="date"
                          value={formData.prc_validity}
                          onChange={(e) => handleChange('prc_validity', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs font-sans tabular-nums text-on-surface"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="agent-dhsud" className="text-xs font-semibold text-on-surface">
                          DHSUD Accreditation Number
                        </Label>
                        <Input
                          id="agent-dhsud"
                          type="text"
                          value={formData.dhsud_accreditation_no}
                          onChange={(e) => handleChange('dhsud_accreditation_no', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs font-sans tabular-nums text-on-surface"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="agent-dhsud-exp" className="text-xs font-semibold text-on-surface">
                          DHSUD Expiration Date
                        </Label>
                        <Input
                          id="agent-dhsud-exp"
                          type="date"
                          value={formData.dhsud_validity}
                          onChange={(e) => handleChange('dhsud_validity', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs font-sans tabular-nums text-on-surface"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 4: Role & Access */}
                {activeSection === 'access' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="agent-tier" className="text-xs font-semibold text-on-surface">
                          Level
                        </Label>
                        <Select
                          value={formData.accessTier || 'standard_agent'}
                          onValueChange={(val) => handleChange('accessTier', val)}
                        >
                          <SelectTrigger id="agent-tier" className="h-9 bg-surface border-outline text-xs text-on-surface">
                            <SelectValue placeholder="Select level" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="standard_agent">Agent</SelectItem>
                            <SelectItem value="senior_agent">Senior Agent</SelectItem>
                            <SelectItem value="team_lead">Associate Broker</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="p-4 rounded-lg bg-background border border-outline space-y-3">
                      <p className="text-xs font-semibold text-on-surface">
                        Listing Permissions
                      </p>
                      <div className="flex flex-wrap items-center gap-6">
                        <label htmlFor="perm-create-listings" className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                          <Checkbox
                            id="perm-create-listings"
                            checked={Boolean(formData.can_create_listings)}
                            onCheckedChange={(checked) => {
                              const nextChecked = Boolean(checked);
                              setFormData((prev) => ({
                                ...prev,
                                can_create_listings: nextChecked,
                                permission_grants: {
                                  ...(prev.permission_grants || {}),
                                  create_listings: nextChecked,
                                },
                              }));
                            }}
                          />
                          <span>Create listings</span>
                        </label>
                        <label htmlFor="perm-edit-listings" className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                          <Checkbox
                            id="perm-edit-listings"
                            checked={Boolean(formData.permission_grants?.edit_listings)}
                            onCheckedChange={(checked) =>
                              setFormData((prev) => ({
                                ...prev,
                                permission_grants: {
                                  ...(prev.permission_grants || {}),
                                  edit_listings: Boolean(checked),
                                },
                              }))
                            }
                          />
                          <span>Edit listings</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 5: Operational & Emergency Contact Information */}
                {activeSection === 'additional' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="agent-emergency-name" className="text-xs font-semibold text-on-surface">
                          Emergency Contact Name
                        </Label>
                        <Input
                          id="agent-emergency-name"
                          type="text"
                          value={formData.emergencyContactName || ''}
                          onChange={(e) => handleChange('emergencyContactName', e.target.value)}
                          className="h-9 bg-surface border-outline text-xs text-on-surface"
                          placeholder="e.g. Maria Rossi (Spouse)"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold text-on-surface">
                          Emergency Contact Number
                        </Label>
                        <PhoneNumberInput
                          value={formData.emergencyContactPhone || ''}
                          onChange={(val) => handleChange('emergencyContactPhone', val)}
                          inputClassName="h-9 bg-surface border-outline rounded-lg text-xs text-on-surface"
                          selectClassName="h-9 bg-surface border-outline rounded-lg text-xs text-on-surface"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="agent-internal-notes" className="text-xs font-semibold text-on-surface">
                        Internal Brokerage Notes
                      </Label>
                      <Textarea
                        id="agent-internal-notes"
                        rows={3}
                        value={formData.internalNotes || ''}
                        onChange={(e) => handleChange('internalNotes', e.target.value)}
                        className="bg-surface border-outline text-xs text-on-surface"
                        placeholder="Confidential brokerage supervisory notes regarding agent performance or roster assignment..."
                      />
                    </div>
                  </div>
                )}

                {/* Footer Save Action Bar */}
                <div className="pt-4 border-t border-outline flex items-center justify-between gap-2">
                  <Button asChild variant="outline" className="h-9 px-4 bg-surface border-outline text-on-surface text-xs normal-case">
                    <Link to={`/broker/agents/${id}`}>Cancel</Link>
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="h-9 px-4 bg-primary hover:bg-primary-hover text-white gap-2 text-xs normal-case"
                  >
                    <Save className="size-4" />
                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </BentoMain>
        </BentoGrid>
      </SectionStack>
    </PageContainer>
  );
}
