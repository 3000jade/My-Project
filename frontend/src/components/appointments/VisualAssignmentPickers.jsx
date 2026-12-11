import React, { useMemo, useState } from 'react';
import {
  Bath,
  BedDouble,
  Building2,
  Check,
  ChevronRight,
  MapPin,
  Maximize2,
  Search,
  Tag,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/ui/core/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatPesoShort, getPropertyThumbnail } from '@/utils/appointmentHelpers';

const AVAILABILITY_META = {
  available: { label: 'Available', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  paused: { label: 'Paused', dot: 'bg-amber-500', text: 'text-amber-700' },
  vacation: { label: 'On Vacation', dot: 'bg-red-500', text: 'text-red-600' },
};

function getInitials(name = '') {
  return (
    String(name)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'U'
  );
}

/**
 * Clean trigger button that displays the currently selected Client, Property, or Agent
 * and opens its dedicated selection modal on click.
 */
export function SelectionTriggerButton({
  label,
  icon: Icon,
  hasValue = false,
  placeholder = 'Select...',
  title = '',
  subtitle = '',
  badge = '',
  thumbnailUrl = '',
  avatarName = '',
  disabled = false,
  onClick,
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
        {Icon && <Icon className="size-3.5 text-primary" />}
        {label}
      </Label>
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={onClick}
        className={`h-auto w-full px-4 py-3.5 justify-between items-center gap-4 text-left whitespace-normal ${
          hasValue
            ? 'border-primary/40 bg-primary/5 hover:bg-primary/10'
            : 'border-dashed border-outline bg-surface hover:bg-surface-variant/40'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {hasValue && thumbnailUrl ? (
            <div className="size-12 rounded-lg overflow-hidden bg-surface-variant shrink-0">
              <img src={thumbnailUrl} alt={title} className="size-full object-cover" />
            </div>
          ) : hasValue && avatarName ? (
            <Avatar className="size-11 shrink-0">
              <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                {getInitials(avatarName)}
              </AvatarFallback>
            </Avatar>
          ) : (
            <div className="size-11 rounded-lg bg-surface-variant/70 flex items-center justify-center shrink-0">
              {Icon && <Icon className="size-5 text-on-surface-variant" />}
            </div>
          )}

          <div className="min-w-0 flex-1">
            {hasValue ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-base font-medium text-on-surface truncate">{title}</span>
                  {badge && (
                    <Badge variant="outline" className="text-xs py-0 h-5 shrink-0 font-normal">
                      {badge}
                    </Badge>
                  )}
                </div>
                {subtitle && (
                  <span className="text-sm text-on-surface-variant block truncate">{subtitle}</span>
                )}
              </>
            ) : (
              <span className="text-sm text-on-surface-variant">{placeholder}</span>
            )}
          </div>
        </div>

        {!disabled && (
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary shrink-0">
            {hasValue ? 'Change' : 'Select'}
            <ChevronRight className="size-4" />
          </span>
        )}
      </Button>
    </div>
  );
}

/**
 * Dedicated modal for visually picking a Property in a responsive Grid View.
 */
export function PropertyPickerModal({
  open = false,
  onOpenChange,
  properties = [],
  selectedPropertyId = '',
  allowNone = false,
  onSelect,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((p) =>
      `${p.title || ''} ${p.location || ''} ${p.city || ''} ${p.property_type || p.propertyType || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [properties, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-6xl h-[85svh] max-h-[85svh] flex flex-col overflow-hidden p-0 gap-0 bg-surface border border-outline"
      >
        {/* Pinned Header + Search */}
        <div className="shrink-0 px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-outline bg-surface flex flex-col gap-4">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-8">
              <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold text-on-surface">
                <Building2 className="size-5 text-primary shrink-0" aria-hidden="true" />
                <span>Select Property</span>
              </DialogTitle>
              <Badge variant="outline" className="text-xs font-medium text-on-surface-variant tabular-nums">
                {filtered.length} {filtered.length === 1 ? 'listing' : 'listings'}
              </Badge>
            </div>
          </DialogHeader>

          <div className="relative">
            <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search property by name, location, or type..."
              aria-label="Search properties"
              className="pl-10 h-11 text-sm bg-background"
            />
          </div>
        </div>

        {/* Single Scrollable Card Grid */}
        <div
          data-lenis-prevent="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-5 sm:p-6 bg-background/50"
        >
          {filtered.length === 0 && !(allowNone && !query.trim()) ? (
            <div className="py-16 text-center flex flex-col items-center gap-2">
              <Building2 className="size-8 text-on-surface-variant/50" aria-hidden="true" />
              <p className="text-sm font-medium text-on-surface">
                No properties match &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-on-surface-variant">
                Try a different title, city, or property type.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
              {allowNone && !query.trim() && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onSelect?.(null);
                    onOpenChange?.(false);
                  }}
                  className={`h-full w-full p-0 rounded-xl overflow-hidden flex flex-col items-stretch justify-between text-left whitespace-normal transition-all cursor-pointer ${
                    !selectedPropertyId
                      ? 'border-primary ring-2 ring-primary/25 bg-tertiary-container/20 hover:bg-tertiary-container/30'
                      : 'border-dashed border-outline bg-surface hover:border-primary/50 hover:bg-surface'
                  }`}
                >
                  <div className="w-full flex flex-col">
                    <div className="relative aspect-[16/10] w-full bg-surface-variant/60 flex items-center justify-center text-on-surface-variant/50">
                      <Building2 className="size-10" aria-hidden="true" />
                      {!selectedPropertyId && (
                        <span className="absolute top-2.5 right-2.5 size-6 rounded-full bg-primary text-white flex items-center justify-center shadow-xs shrink-0">
                          <Check className="size-3.5 stroke-[2.5]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="p-4 flex flex-col gap-1.5 min-w-0">
                      <h3 className="text-sm font-bold text-on-surface">None</h3>
                      <p className="text-xs text-on-surface-variant">
                        No specific property linked to this form
                      </p>
                    </div>
                  </div>
                  <div className="w-full px-4 py-2.5 border-t border-outline bg-background/60 flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <span>General inquiry</span>
                    <span className="font-semibold text-primary shrink-0">
                      {!selectedPropertyId ? 'Selected' : 'Select'}
                    </span>
                  </div>
                </Button>
              )}
              {filtered.map((prop) => {
                const isSelected = String(prop.id) === String(selectedPropertyId);
                const rawStatus = String(prop.status || '').toLowerCase();
                const rawStd = String(prop.standard_status || prop.standardStatus || '').toLowerCase();
                const isSold = rawStatus === 'sold' || rawStd === 'closed';
                const isReserved =
                  rawStatus === 'reserved' ||
                  rawStatus === 'under_contract' ||
                  rawStd === 'pending';
                const isUnavailable = isSold || isReserved;
                const statusLabel = isSold ? 'Sold' : isReserved ? 'Reserved' : 'Available';
                const statusBadgeClass = isSold
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : isReserved
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200';
                const thumb = getPropertyThumbnail(prop);
                const priceLabel = formatPesoShort(prop.price_raw ?? prop.price);
                const locText =
                  (typeof prop.location === 'string' && prop.location) ||
                  prop.city ||
                  prop.address ||
                  'Metro Manila';
                const beds = prop.bedrooms ?? prop.bedrooms_total ?? prop.beds ?? null;
                const baths = prop.bathrooms ?? prop.bathrooms_total_integer ?? prop.baths ?? null;
                const area = prop.area || (prop.living_area ? `${prop.living_area} sqm` : null);
                const propType = prop.propertyType || prop.property_type || 'Residential';

                return (
                  <Button
                    key={prop.id}
                    type="button"
                    variant="outline"
                    disabled={isUnavailable}
                    title={
                      isUnavailable
                        ? `This property is ${statusLabel.toLowerCase()} and cannot be selected.`
                        : undefined
                    }
                    onClick={() => {
                      if (isUnavailable) return;
                      onSelect?.(prop);
                      onOpenChange?.(false);
                    }}
                    className={`h-full w-full p-0 rounded-xl overflow-hidden flex flex-col items-stretch justify-between text-left whitespace-normal transition-all ${
                      isUnavailable
                        ? 'border-outline bg-surface-variant/40 opacity-65 cursor-not-allowed'
                        : isSelected
                          ? 'border-primary ring-2 ring-primary/25 bg-tertiary-container/20 hover:bg-tertiary-container/30 cursor-pointer'
                          : 'border-outline bg-surface hover:border-primary/50 hover:bg-surface cursor-pointer'
                    }`}
                  >
                    <div className="w-full flex flex-col">
                      <div className="relative aspect-[16/10] w-full bg-surface-variant overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={prop.title || 'Property'}
                            className={`size-full object-cover ${isUnavailable ? 'grayscale-[40%]' : ''}`}
                            loading="lazy"
                          />
                        ) : (
                          <div className="size-full flex items-center justify-center text-on-surface-variant/40">
                            <Building2 className="size-10" aria-hidden="true" />
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                          <Badge
                            variant="outline"
                            className="bg-surface/95 text-on-surface border-outline text-xs font-medium normal-case tracking-normal"
                          >
                            {propType}
                          </Badge>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge
                              variant="outline"
                              className={`text-xs font-semibold normal-case tracking-normal ${statusBadgeClass}`}
                            >
                              {statusLabel}
                            </Badge>
                            {isSelected && !isUnavailable && (
                              <span className="size-6 rounded-full bg-primary text-white flex items-center justify-center shadow-xs shrink-0">
                                <Check className="size-3.5 stroke-[2.5]" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 flex flex-col gap-1.5 min-w-0">
                        <h3 className="text-sm font-bold text-on-surface line-clamp-1">
                          {prop.title || 'Untitled Property'}
                        </h3>
                        <p className="text-xs text-on-surface-variant flex items-center gap-1 min-w-0">
                          <MapPin className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                          <span className="truncate">{locText}</span>
                        </p>
                        <p className="text-base font-bold text-primary tabular-nums pt-0.5">
                          {priceLabel || 'Price upon request'}
                        </p>
                      </div>
                    </div>

                    <div className="w-full px-4 py-2.5 border-t border-outline bg-background/60 flex items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
                      <div className="flex items-center gap-3 min-w-0">
                        {beds !== null && beds !== '' && (
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="size-3.5 shrink-0" aria-hidden="true" />
                            {beds}
                          </span>
                        )}
                        {baths !== null && baths !== '' && (
                          <span className="inline-flex items-center gap-1">
                            <Bath className="size-3.5 shrink-0" aria-hidden="true" />
                            {baths}
                          </span>
                        )}
                        {area && (
                          <span className="inline-flex items-center gap-1 truncate">
                            <Maximize2 className="size-3 shrink-0" aria-hidden="true" />
                            {area}
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-semibold shrink-0 ${
                          isUnavailable ? 'text-on-surface-variant' : 'text-primary'
                        }`}
                      >
                        {isUnavailable ? statusLabel : isSelected ? 'Selected' : 'Select'}
                      </span>
                    </div>
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Dedicated modal for visually selecting an Agent.
 */
export function AgentPickerModal({
  open = false,
  onOpenChange,
  agents = [],
  appointments = [],
  selectedAgentId = '',
  allowUnassigned = true,
  onSelect,
}) {
  const [query, setQuery] = useState('');
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const todayCountByAgent = useMemo(() => {
    const counts = new Map();
    for (const apt of appointments) {
      if (apt.status === 'CANCELLED' || apt.status === 'NO_SHOW') continue;
      if (String(apt.appointment_date || '').slice(0, 10) !== todayStr) continue;
      const key = String(apt.agent_id || '');
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [appointments, todayStr]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter((a) =>
      `${a.full_name || a.name || ''} ${a.email || ''} ${a.specialty || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [agents, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-4xl max-h-[90svh] overflow-y-auto overscroll-contain custom-scrollbar p-6 sm:p-8 gap-5"
      >
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Users className="size-5 text-primary" />
              Select Agent
            </DialogTitle>
            <span className="text-sm text-on-surface-variant tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'agent' : 'agents'}
            </span>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="relative">
            <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agent by name or area..."
              className="pl-10 h-11 text-base"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-112 overflow-y-auto pr-1">
            {allowUnassigned && !query.trim() && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onSelect?.(null);
                  onOpenChange?.(false);
                }}
                className={`h-auto p-4 justify-start items-center gap-3.5 text-left whitespace-normal ${
                  !selectedAgentId
                    ? 'border-primary bg-primary/5 ring-2 ring-primary'
                    : 'border-outline bg-surface hover:bg-surface-variant/40'
                }`}
              >
                <Avatar className="size-12 shrink-0">
                  <AvatarFallback className="text-sm bg-surface-variant text-on-surface-variant">
                    UQ
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-base font-medium text-on-surface truncate">
                      Unassigned Queue
                    </span>
                    {!selectedAgentId && <Check className="size-4 text-primary shrink-0" />}
                  </div>
                  <span className="text-sm text-on-surface-variant block truncate">
                    Assign to an agent later
                  </span>
                </div>
              </Button>
            )}

            {filtered.map((agent) => {
              const name = agent.full_name || agent.name || agent.email || 'Agent';
              const isSelected = String(agent.id) === String(selectedAgentId);
              const avail =
                AVAILABILITY_META[agent.routing_availability || 'available'] ||
                AVAILABILITY_META.available;
              const todayCount = todayCountByAgent.get(String(agent.id)) || 0;

              return (
                <Button
                  key={agent.id}
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onSelect?.(agent);
                    onOpenChange?.(false);
                  }}
                  className={`h-auto p-4 justify-start items-center gap-3.5 text-left whitespace-normal ${
                    isSelected
                      ? 'border-primary bg-primary/5 ring-2 ring-primary'
                      : 'border-outline bg-surface hover:bg-surface-variant/40'
                  }`}
                >
                  <Avatar className="size-12 shrink-0">
                    {agent.avatar_url && <AvatarImage src={agent.avatar_url} alt={name} />}
                    <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                      {getInitials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-base font-medium text-on-surface truncate">{name}</span>
                      {isSelected && <Check className="size-4 text-primary shrink-0" />}
                    </div>
                    {agent.specialty && (
                      <span className="text-xs text-on-surface-variant truncate">
                        {agent.specialty}
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                      <span className={`inline-flex items-center gap-1.5 ${avail.text}`}>
                        <span className={`size-2 rounded-full ${avail.dot}`} />
                        {avail.label}
                      </span>
                      <span className="text-on-surface-variant tabular-nums">
                        {todayCount} today
                      </span>
                    </div>
                  </div>
                </Button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Dedicated modal for selecting an existing Client account OR creating a new Client account.
 */
export function ClientPickerModal({
  open = false,
  onOpenChange,
  clients = [],
  mode = 'existing',
  onModeChange,
  selectedClientId = '',
  onSelectExisting,
  newClient = { full_name: '', email: '', phone: '' },
  onChangeNewClient,
  onConfirmNewClient,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      `${c.full_name} ${c.email} ${c.phone || ''}`.toLowerCase().includes(q)
    );
  }, [clients, query]);

  const canConfirmNew = Boolean(
    newClient.full_name.trim() && newClient.email.trim() && newClient.phone.trim()
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-4xl max-h-[90svh] overflow-y-auto overscroll-contain custom-scrollbar p-6 sm:p-8 gap-5"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <UserCheck className="size-5 text-primary" />
            Select Client Account
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant={mode === 'existing' ? 'default' : 'outline'}
              onClick={() => onModeChange?.('existing')}
              className="flex-1 h-11"
            >
              Existing Client
            </Button>
            <Button
              type="button"
              variant={mode === 'new' ? 'default' : 'outline'}
              onClick={() => onModeChange?.('new')}
              className="flex-1 h-11"
            >
              <UserPlus className="size-4 mr-1.5" />
              Create New Client
            </Button>
          </div>

          {mode === 'existing' ? (
            <div className="flex flex-col gap-4">
              <div className="relative">
                <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search client by name, email, or phone..."
                  className="pl-10 h-11 text-base"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-112 overflow-y-auto pr-1">
                {filtered.map((client) => {
                  const isSelected = String(client.id) === String(selectedClientId);
                  return (
                    <Button
                      key={client.id}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        onSelectExisting?.(client);
                        onOpenChange?.(false);
                      }}
                      className={`h-auto p-4 justify-start items-center gap-3.5 text-left whitespace-normal ${
                        isSelected
                          ? 'border-primary bg-primary/5 ring-2 ring-primary'
                          : 'border-outline bg-surface hover:bg-surface-variant/40'
                      }`}
                    >
                      <Avatar className="size-11 shrink-0">
                        <AvatarFallback className="text-sm font-medium bg-surface-variant text-on-surface">
                          {getInitials(client.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-base font-medium text-on-surface truncate">
                            {client.full_name}
                          </span>
                          {isSelected && <Check className="size-4 text-primary shrink-0" />}
                        </div>
                        <span className="text-xs text-on-surface-variant block truncate">
                          {client.email}
                        </span>
                        {client.phone && (
                          <span className="text-xs text-on-surface-variant block truncate tabular-nums">
                            {client.phone}
                          </span>
                        )}
                      </div>
                    </Button>
                  );
                })}

                {filtered.length === 0 && (
                  <div className="col-span-full py-6 text-center flex flex-col items-center gap-2">
                    <p className="text-sm text-on-surface-variant">
                      No existing client found for &ldquo;{query}&rdquo;.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onChangeNewClient?.({ ...newClient, full_name: query });
                        onModeChange?.('new');
                      }}
                    >
                      <UserPlus className="size-4 mr-1.5" />
                      Create &ldquo;{query}&rdquo; as New Client
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="modal-new-client-name">Full Name</Label>
                <Input
                  id="modal-new-client-name"
                  value={newClient.full_name}
                  onChange={(e) => onChangeNewClient?.({ ...newClient, full_name: e.target.value })}
                  placeholder="e.g., Maria Clara Santos"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="modal-new-client-email">Email Address</Label>
                  <Input
                    id="modal-new-client-email"
                    type="email"
                    value={newClient.email}
                    onChange={(e) => onChangeNewClient?.({ ...newClient, email: e.target.value })}
                    placeholder="maria@example.com"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="modal-new-client-phone">Mobile Number</Label>
                  <PhoneNumberInput
                    id="modal-new-client-phone"
                    value={newClient.phone}
                    onChange={(phone) => onChangeNewClient?.({ ...newClient, phone })}
                    required
                  />
                </div>
              </div>
              <p className="text-xs text-on-surface-variant">
                We will hold the slot as Pending Client Approval and email this client a 1-click approval link (where they can set their password).
              </p>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={!canConfirmNew}
                  onClick={() => {
                    onConfirmNewClient?.();
                    onOpenChange?.(false);
                  }}
                >
                  Use New Client
                </Button>
              </DialogFooter>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
