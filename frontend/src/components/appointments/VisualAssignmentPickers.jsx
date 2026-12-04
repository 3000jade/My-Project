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

        <span className="inline-flex items-center gap-1 text-sm font-medium text-primary shrink-0">
          {hasValue ? 'Change' : 'Select'}
          <ChevronRight className="size-4" />
        </span>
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
  onSelect,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((p) =>
      `${p.title} ${p.location} ${p.property_type || ''}`.toLowerCase().includes(q)
    );
  }, [properties, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-11/12 max-w-7xl max-h-svh overflow-y-auto p-6 sm:p-8 gap-6">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Building2 className="size-5 text-primary" />
              Select Property
            </DialogTitle>
            <span className="text-sm text-on-surface-variant tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'listing' : 'listings'}
            </span>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-6">
          <div className="relative">
            <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search property by name, location, or type..."
              className="pl-10 h-11 text-base"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 lg:gap-8 max-h-160 overflow-y-auto p-1">
            {filtered.map((prop) => {
              const isSelected = String(prop.id) === String(selectedPropertyId);
              const propertyStatus =
                prop.standard_status ||
                prop.standardStatus ||
                (prop.status === 'AVAILABLE'
                  ? 'Available'
                  : prop.status === 'SOLD'
                    ? 'Sold'
                    : prop.status === 'RESERVED'
                      ? 'Reserved'
                      : prop.status || 'Active');
              const imageUrl = getPropertyThumbnail(prop);
              const areaValue = prop.living_area ?? prop.lot_size_area ?? prop.sqm;
              const areaUnit =
                prop.living_area != null
                  ? prop.living_area_units || 'sqm'
                  : prop.lot_size_area != null
                    ? prop.lot_size_units || 'sqm'
                    : 'sqm';
              const priceLabel = formatPesoShort(prop.price_raw ?? prop.price);
              return (
                <Button
                  key={prop.id}
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onSelect?.(prop);
                    onOpenChange?.(false);
                  }}
                  className={`group h-full w-full p-4 rounded-3xl flex-col items-stretch justify-between gap-4 text-left whitespace-normal transition-all duration-200 ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary/30 bg-surface shadow-lg'
                      : 'border-outline bg-surface shadow-xs hover:shadow-md hover:border-primary/50'
                  }`}
                >
                  <div className="flex flex-col gap-3.5 w-full">
                    {/* Square Photo inside padded card (matching PropertyCard UI) */}
                    <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-surface-variant border border-outline/60 shrink-0">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={prop.title}
                          className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="size-full flex items-center justify-center">
                          <Building2 className="size-8 text-on-surface-variant" />
                        </div>
                      )}

                      <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap max-w-[80%]">
                        <Badge
                          variant="outline"
                          className="bg-surface/95 text-on-surface border-outline/60 text-xs font-medium rounded-full px-2.5 py-0.5 shadow-xs gap-1"
                        >
                          <Tag className="size-3 text-primary" />
                          For Sale
                        </Badge>
                        <StatusBadge status={propertyStatus} className="shadow-xs" />
                      </div>

                      {isSelected && (
                        <span className="absolute top-3 right-3 size-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
                          <Check className="size-4" />
                        </span>
                      )}
                    </div>

                    {/* Body matching PropertyCard UI */}
                    <div className="flex flex-col gap-2 px-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-600">
                        <span className="w-4 h-0.5 bg-orange-500 rounded-full shrink-0" />
                        <span className="truncate">
                          {prop.property_type || prop.property_sub_type || prop.property_category || 'Residential'}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1">
                        <h4 className="text-xl font-bold text-on-surface group-hover:text-primary tracking-tight line-clamp-2 leading-tight transition-colors">
                          {prop.title}
                          <span className="text-secondary">.</span>
                        </h4>
                        <span className="text-xs font-medium text-on-surface-variant flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-primary shrink-0" />
                          <span className="truncate">{prop.location}</span>
                        </span>
                      </div>

                      {/* Specs Row: beds, baths, floor area */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-on-surface-variant pt-0.5 tabular-nums">
                        {prop.beds != null && (
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="size-3.5 text-on-surface-variant" />
                            <strong className="font-medium text-on-surface">{prop.beds}</strong> beds
                          </span>
                        )}
                        {prop.baths != null && (
                          <span className="inline-flex items-center gap-1">
                            <Bath className="size-3.5 text-on-surface-variant" />
                            <strong className="font-medium text-on-surface">{prop.baths}</strong> baths
                          </span>
                        )}
                        {areaValue != null && (
                          <span className="inline-flex items-center gap-1">
                            <Maximize2 className="size-3.5 text-on-surface-variant" />
                            <strong className="font-medium text-on-surface">{areaValue}</strong> {areaUnit}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer Price + Selection Status */}
                  <div className="w-full pt-3 border-t border-outline/60 px-1 flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-primary tabular-nums">
                      {priceLabel.startsWith('₱') ? (
                        <>
                          <span className="text-black mr-0.5">₱</span>
                          {priceLabel.slice(1)}
                        </>
                      ) : (
                        priceLabel
                      )}
                    </span>
                    <Badge
                      variant={isSelected ? 'default' : 'outline'}
                      className="rounded-full text-xs font-medium"
                    >
                      {isSelected ? 'Selected' : 'Select'}
                    </Badge>
                  </div>
                </Button>
              );
            })}

            {filtered.length === 0 && (
              <p className="text-sm text-on-surface-variant col-span-full py-8 text-center">
                No properties match &ldquo;{query}&rdquo;.
              </p>
            )}
          </div>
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
      <DialogContent className="w-11/12 max-w-4xl max-h-svh overflow-y-auto p-8 gap-5">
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
      <DialogContent className="w-11/12 max-w-4xl max-h-svh overflow-y-auto p-8 gap-5">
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
