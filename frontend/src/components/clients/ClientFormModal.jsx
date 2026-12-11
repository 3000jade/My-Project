import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Building2, ExternalLink, MapPin } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { PropertyPickerModal } from '@/components/appointments/VisualAssignmentPickers';
import { clientService } from '@/services/clientService';
import propertyService from '@/services/propertyService';
import { formatPesoShort, getPropertyThumbnail } from '@/utils/appointmentHelpers';

const LEAD_STATUS_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'VIEWING', label: 'Viewing' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export default function ClientFormModal({
  open = false,
  onOpenChange,
  client = null,
  isBroker = false,
  agents = [],
  onSaved,
}) {
  const isEditing = Boolean(client?.id);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [budget, setBudget] = useState('');
  const [leadStatus, setLeadStatus] = useState('NEW');
  const [assignedAgentId, setAssignedAgentId] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [selectedPropertyTitle, setSelectedPropertyTitle] = useState('');
  const [propertiesCatalog, setPropertiesCatalog] = useState([]);
  const [propertyPickerOpen, setPropertyPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFullName(client?.full_name || client?.name || '');
    setEmail(client?.email || '');
    setPhone(client?.phone || '');
    setPreferredLocation(client?.preferred_location || '');
    setBudget(client?.budget || '');
    setLeadStatus(client?.lead_status || 'NEW');
    setAssignedAgentId(client?.assigned_agent_id || '');
    setNotes(client?.notes || '');
    setSelectedPropertyId(client?.property_id || '');
    setSelectedPropertyTitle(client?.property_title || '');
    setError('');
  }, [open, client]);

  useEffect(() => {
    if (!open || propertiesCatalog.length > 0) return;
    let active = true;
    propertyService
      .getProperties({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res) ? res : res?.data || res?.properties || [];
        setPropertiesCatalog(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, propertiesCatalog.length]);

  const selectedPropertyCard = useMemo(() => {
    if (!selectedPropertyId && !selectedPropertyTitle) return null;
    const matched = selectedPropertyId
      ? propertiesCatalog.find((p) => String(p.id) === String(selectedPropertyId))
      : propertiesCatalog.find(
          (p) =>
            String(p.title || '').trim().toLowerCase() ===
            String(selectedPropertyTitle || '').trim().toLowerCase()
        );
    if (matched) return matched;
    return {
      id: selectedPropertyId || '',
      title: selectedPropertyTitle || 'Selected Property',
      location: preferredLocation || '',
      price: budget || '',
    };
  }, [selectedPropertyId, selectedPropertyTitle, propertiesCatalog, preferredLocation, budget]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        full_name: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        preferred_location: preferredLocation.trim() || null,
        budget: budget.trim() || null,
        property_id: selectedPropertyId || null,
        property_title: selectedPropertyTitle || null,
        lead_status: leadStatus,
        notes: notes.trim() || null,
        ...(isBroker ? { assigned_agent_id: assignedAgentId || null } : {}),
      };

      const saved = isEditing
        ? await clientService.updateClient(client.id, payload)
        : await clientService.createClient(payload);

      onSaved?.(saved, isEditing);
      onOpenChange?.(false);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to save client record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange?.(next)}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-2xl max-h-[90svh] flex flex-col overflow-hidden p-0 gap-0 bg-surface border border-outline rounded-xl"
      >
        <div className="shrink-0 px-6 py-4 border-b border-outline">
          <DialogHeader className="pr-10">
            <DialogTitle className="text-lg font-semibold text-on-surface">
              {isEditing ? 'Edit Client' : 'Add Client'}
            </DialogTitle>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-5 flex flex-col gap-5">
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="crm-client-name">Full Name</Label>
                <Input
                  id="crm-client-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Maria Clara Santos"
                  disabled={saving}
                  className="h-11"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="crm-client-status">Lead Status</Label>
                <NativeSelect
                  id="crm-client-status"
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value)}
                  disabled={saving}
                  className="h-11 w-full"
                >
                  {LEAD_STATUS_OPTIONS.map((opt) => (
                    <NativeSelectOption key={opt.value} value={opt.value}>
                      {opt.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="crm-client-email">Email Address</Label>
                <Input
                  id="crm-client-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@example.com"
                  disabled={saving}
                  className="h-11"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="crm-client-phone">Phone Number</Label>
                <Input
                  id="crm-client-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+63 917 000 0000"
                  disabled={saving}
                  className="h-11 tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="crm-client-location">Preferred Location</Label>
                <Input
                  id="crm-client-location"
                  value={preferredLocation}
                  onChange={(e) => setPreferredLocation(e.target.value)}
                  placeholder="e.g. Makati, BGC, Alabang"
                  disabled={saving}
                  className="h-11"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="crm-client-budget">Budget</Label>
                <Input
                  id="crm-client-budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="e.g. PHP 15M - 25M"
                  disabled={saving}
                  className="h-11"
                />
              </div>
            </div>

            {/* Target Property Card Selector */}
            <div className="flex flex-col gap-2 border-t border-outline pt-5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-sm font-medium text-on-surface">
                  Target Property{' '}
                  <span className="text-xs font-normal text-on-surface-variant">(Optional)</span>
                </Label>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  disabled={saving}
                  onClick={() => setPropertyPickerOpen(true)}
                  className="h-auto p-0 text-xs font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
                  data-testid="crm-change-property-btn"
                >
                  {selectedPropertyCard ? 'Change property' : 'Select property'}
                </Button>
              </div>

              {selectedPropertyCard ? (
                <div className="rounded-xl border border-outline bg-background p-3.5 flex flex-col sm:flex-row sm:items-center gap-3.5">
                  {getPropertyThumbnail(selectedPropertyCard) ? (
                    <img
                      src={getPropertyThumbnail(selectedPropertyCard)}
                      alt={selectedPropertyCard.title || 'Selected property'}
                      className="w-full sm:w-24 h-28 sm:h-20 rounded-lg object-cover border border-outline shrink-0 bg-surface"
                    />
                  ) : (
                    <div className="w-full sm:w-24 h-28 sm:h-20 rounded-lg border border-outline bg-teal-50 text-primary flex items-center justify-center shrink-0">
                      <Building2 className="size-6" aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-on-surface leading-snug">
                        {selectedPropertyCard.title || 'Selected Property'}
                      </p>
                      {(selectedPropertyCard.price || selectedPropertyCard.price_raw) && (
                        <span className="text-sm font-bold text-primary tabular-nums shrink-0">
                          {formatPesoShort(
                            selectedPropertyCard.price_raw ?? selectedPropertyCard.price
                          )}
                        </span>
                      )}
                    </div>

                    {(() => {
                      const loc =
                        typeof selectedPropertyCard.location === 'string'
                          ? selectedPropertyCard.location
                          : [
                              selectedPropertyCard.location?.city,
                              selectedPropertyCard.location?.stateOrProvince,
                            ]
                              .filter(Boolean)
                              .join(', ') ||
                            selectedPropertyCard.address ||
                            '';
                      if (!loc) return null;
                      return (
                        <p className="text-xs text-on-surface-variant flex items-center gap-1.5 min-w-0">
                          <MapPin className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                          <span className="truncate">{loc}</span>
                        </p>
                      );
                    })()}

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(selectedPropertyCard.propertyType || selectedPropertyCard.property_type) && (
                          <Badge variant="outline" className="text-xs capitalize">
                            {String(
                              selectedPropertyCard.propertyType || selectedPropertyCard.property_type
                            ).replace(/_/g, ' ')}
                          </Badge>
                        )}
                      </div>

                      {selectedPropertyCard.id && (
                        <Button variant="outline" size="sm" asChild className="h-8 px-2.5 text-xs">
                          <a
                            href={`/properties/${selectedPropertyCard.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="size-3.5" data-icon="inline-start" />
                            <span>View Property</span>
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-outline bg-background p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-9 rounded-lg bg-surface border border-outline flex items-center justify-center text-on-surface-variant shrink-0">
                      <Building2 className="size-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-on-surface">No property selected</p>
                      <p className="text-xs text-on-surface-variant">
                        Attach a listing this client is interested in.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => setPropertyPickerOpen(true)}
                    className="min-h-10 shrink-0"
                  >
                    Select Property
                  </Button>
                </div>
              )}
            </div>

            {isBroker && (
              <div className="flex flex-col gap-1.5 border-t border-outline pt-5">
                <Label htmlFor="crm-client-agent">Assigned Agent</Label>
                <NativeSelect
                  id="crm-client-agent"
                  value={assignedAgentId}
                  onChange={(e) => setAssignedAgentId(e.target.value)}
                  disabled={saving}
                  className="h-11 w-full"
                >
                  <NativeSelectOption value="">Unassigned (Broker Direct)</NativeSelectOption>
                  {agents.map((a) => (
                    <NativeSelectOption key={a.id} value={a.id}>
                      {a.full_name || a.name || a.email}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            )}

            <div className="flex flex-col gap-1.5 border-t border-outline pt-5">
              <Label htmlFor="crm-client-notes">Notes</Label>
              <Textarea
                id="crm-client-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Property preferences, financing notes, follow-up details..."
                rows={3}
                disabled={saving}
                className="resize-none"
              />
            </div>
          </div>

          <DialogFooter className="shrink-0 px-6 py-4 border-t border-outline bg-surface flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange?.(false)}
              disabled={saving}
              className="min-h-11"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="min-h-11 gap-2">
              {saving && <Spinner size="sm" className="text-white" />}
              <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Client'}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <PropertyPickerModal
      open={propertyPickerOpen}
      onOpenChange={setPropertyPickerOpen}
      properties={propertiesCatalog}
      selectedPropertyId={selectedPropertyId}
      allowNone
      onSelect={(picked) => {
        if (!picked) {
          setSelectedPropertyId('');
          setSelectedPropertyTitle('');
          return;
        }
        setSelectedPropertyId(String(picked.id || ''));
        setSelectedPropertyTitle(picked.title || '');
        const pickedLoc =
          typeof picked.location === 'string'
            ? picked.location
            : [picked.location?.city, picked.location?.stateOrProvince].filter(Boolean).join(', ') ||
              picked.address ||
              '';
        if (!preferredLocation.trim() && pickedLoc) {
          setPreferredLocation(pickedLoc);
        }
        if (!budget.trim() && (picked.price_raw || picked.price)) {
          setBudget(formatPesoShort(picked.price_raw ?? picked.price));
        }
      }}
    />
    </>
  );
}
