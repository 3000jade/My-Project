import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from 'cn';
import {
  MapPin,
  Search,
  CheckCircle2,
  Globe,
  Map,
  Building,
  Navigation,
  Compass,
  Sparkles,
  Loader2,
  TrainFront,
  GraduationCap,
  Hospital,
  ShoppingBag,
  Building2,
  Trees,
  Plus,
  Pencil,
  Trash2,
  Car,
  Footprints,
  Info,
  X,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group';
import {
  MAX_PLACES_PER_CATEGORY,
  groupNearbyPlaceItems,
  normalizeNearbyPlaceItems,
  syncNearbyPinsFromItems,
} from '@/lib/nearbyPlaces';
import CondoLocationFields from './CondoLocationFields';
import FormSelect from './FormSelect';
import NearbyPlacePinModal from './NearbyPlacePinModal';
import { isStrataFamily } from './propertyTypeConfig';

const CATEGORY_ICONS = {
  school: GraduationCap,
  hospital: Hospital,
  mall_grocery: ShoppingBag,
  transit_highway: TrainFront,
  workplace_cbd: Building2,
  park_lifestyle: Trees,
  custom: MapPin,
};

const ADDRESS_MAX = 160;
const SHOW_ON_MAP_OPTIONS = [
  {
    value: 'Exact Location',
    label: 'Exact Pin & Street',
    effect: 'Buyers see the exact map pin and full street address on the public listing.',
  },
  {
    value: 'General Area Only',
    label: 'Neighborhood Only (Hide Street)',
    effect: 'Hides the actual street address from buyers and guests (visible only to brokers and agents); public visitors see only the barangay, city, and approximate area.',
  },
];

const Req = () => <span className="text-[#F68E61]" aria-hidden="true">*</span>;

/**
 * Step 2: Location (Cascading PSGC shadcn Selects, Street, Subdivision/Condo, Google Maps Pin & Show on Map)
 */
export default function ListingStepLocation({
  formData,
  setFormData,
  setIsDirty,
  geoRegions = [],
  geoProvinces = [],
  geoCities = [],
  geoBarangays = [],
  isGeoLoading = {},
  locationNotice = null,
  onRegionSelect,
  onProvinceSelect,
  onCitySelect,
  onBarangaySelect,
  mapSearchQuery,
  setMapSearchQuery,
  onGeocode,
  isGeocoding,
  addressSuggestions = [],
  onSelectAddressSuggestion,
  streetSuggestions = [],
  isStreetSearching = false,
  onStreetInputChange,
  onSelectStreetSuggestion,
  pinnedAddressSuggestion = '',
  onApplyPinnedAddress,
  onDismissPinnedAddress,
  onSuggestNearbyPlaces,
  onToast,
  renderMap,
}) {
  const [isSuggestingNearby, setIsSuggestingNearby] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState(null);
  const [mapFocusTarget, setMapFocusTarget] = useState(null);
  const [activeFocusKey, setActiveFocusKey] = useState(null);
  const mapContainerRef = useRef(null);
  const focusNonceRef = useRef(0);
  const isCondoType = isStrataFamily(formData.property_type);
  const updateField = (patch) => {
    setIsDirty?.(true);
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  const nearbyItems = normalizeNearbyPlaceItems(formData.nearbyPlacesItems);
  const groupedNearby = groupNearbyPlaceItems(nearbyItems);

  const handleFocusPinsOnMap = (items, focusKey = null) => {
    const pins = (items || [])
      .filter(
        (item) =>
          item?.lat != null &&
          item?.lng != null &&
          !Number.isNaN(Number(item.lat)) &&
          !Number.isNaN(Number(item.lng))
      )
      .map((item) => ({ lat: Number(item.lat), lng: Number(item.lng) }));
    focusNonceRef.current += 1;
    setActiveFocusKey(focusKey);
    setMapFocusTarget({ pins, nonce: focusNonceRef.current });
    mapContainerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  };

  const commitNearbyItems = (nextItems) => {
    const normalized = normalizeNearbyPlaceItems(nextItems);
    updateField({
      nearbyPlacesItems: normalized,
      nearbyPlacesPins: syncNearbyPinsFromItems(normalized),
    });
  };

  const handleSaveNearbyPlace = (savedPlace) => {
    const exists = nearbyItems.some((item) => item.id === savedPlace.id);
    if (exists) {
      commitNearbyItems(
        nearbyItems.map((item) => (item.id === savedPlace.id ? savedPlace : item))
      );
      return;
    }

    const catCount = nearbyItems.filter((item) => item.category === savedPlace.category).length;
    if (catCount >= MAX_PLACES_PER_CATEGORY) {
      onToast?.({
        title: 'Category limit reached',
        description: `You can add up to ${MAX_PLACES_PER_CATEGORY} places per category.`,
        variant: 'warning',
      });
      return;
    }

    commitNearbyItems([...nearbyItems, savedPlace]);
  };

  const handleRemoveNearbyPlace = (placeId) => {
    commitNearbyItems(nearbyItems.filter((item) => item.id !== placeId));
  };

  const handleAiFillNearby = async () => {
    if (!onSuggestNearbyPlaces) return;
    setIsSuggestingNearby(true);
    try {
      await onSuggestNearbyPlaces();
    } finally {
      setIsSuggestingNearby(false);
    }
  };

  const nearbyMapCenter = [
    Number(formData.latitude) || 14.5547,
    Number(formData.longitude) || 121.0244,
  ];

  // Map legacy stored value cleanly to plain-English label
  const rawPrivacy = formData.mapPinPrivacy || 'Exact Location';
  const showOnMapMode =
    rawPrivacy === 'General Area Only' || rawPrivacy === 'Approximate Area (250m)'
      ? 'General Area Only'
      : 'Exact Location';

  const addressValue = formData.address || '';
  const addressNearLimit = addressValue.length >= Math.floor(ADDRESS_MAX * 0.9);

  return (
    <div className="flex flex-col gap-6">
      {/* Card 1: Philippine Address */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
              <MapPin className="size-4" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-[#1E293B]">
                Property Location
              </CardTitle>
              <CardDescription className="text-sm text-[#64748B]">
                {formData.title?.trim() || 'Untitled Listing'}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5">
          <FieldGroup className="gap-5">
            {locationNotice?.message && (
              <Alert className="bg-[#F0FDFA] border-[#0F766E]/20 text-[#0F766E]">
                <AlertDescription>{locationNotice.message}</AlertDescription>
              </Alert>
            )}

            {/* Street Address with Google Maps Autocomplete & Text Limiter */}
            <Field>
              <FieldLabel htmlFor="street-address" className="text-sm font-semibold text-[#1E293B]">
                Street Address <Req />
              </FieldLabel>
              <InputGroup className="h-11 bg-white border-[#E2E8F0] rounded-lg">
                <InputGroupAddon align="inline-start">
                  <MapPin className="text-[#64748B]" />
                </InputGroupAddon>
                <InputGroupInput
                  id="street-address"
                  type="text"
                  maxLength={ADDRESS_MAX}
                  placeholder="e.g. 24 Acacia Avenue"
                  value={addressValue}
                  onChange={(e) => {
                    if (onStreetInputChange) {
                      onStreetInputChange(e.target.value);
                    } else {
                      updateField({ address: e.target.value });
                    }
                  }}
                  className="text-sm text-[#1E293B]"
                />
                <InputGroupAddon align="inline-end">
                  {isStreetSearching && (
                    <Loader2 className="size-3.5 motion-safe:animate-spin text-primary mr-1" aria-hidden="true" />
                  )}
                  <InputGroupText
                    className={cn(
                      'text-xs tabular-nums',
                      addressNearLimit ? 'text-[#F68E61] font-semibold' : 'text-[#64748B]'
                    )}
                  >
                    {addressValue.length} / {ADDRESS_MAX}
                  </InputGroupText>
                </InputGroupAddon>
              </InputGroup>

              {streetSuggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Google Maps address suggestions"
                  className="mt-1.5 border border-[#E2E8F0] rounded-lg bg-white divide-y divide-[#E2E8F0] shadow-xs"
                >
                  {streetSuggestions.slice(0, 5).map((item, idx) => (
                    <Button
                      key={item.placeId || idx}
                      type="button"
                      variant="ghost"
                      onClick={() => onSelectStreetSuggestion?.(item)}
                      className="w-full min-h-11 h-auto px-3 py-2 text-left justify-start rounded-none hover:bg-background flex items-center gap-2.5 cursor-pointer font-normal"
                    >
                      <MapPin className="size-4 text-primary shrink-0" aria-hidden="true" />
                      <div className="min-w-0 text-left">
                        <p className="text-sm font-medium text-on-surface truncate">
                          {item.mainText || item.description || item.display_name || item.label}
                        </p>
                        {item.secondaryText && (
                          <p className="text-xs text-on-surface-variant truncate">{item.secondaryText}</p>
                        )}
                      </div>
                    </Button>
                  ))}
                </div>
              )}

              {pinnedAddressSuggestion && (
                <Alert className="mt-2 bg-teal-50 border-primary/20 text-on-surface flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <AlertDescription className="text-xs text-on-surface flex-1 min-w-48">
                    <span className="font-semibold text-primary">Pinned map address:</span>{' '}
                    {pinnedAddressSuggestion}
                  </AlertDescription>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onApplyPinnedAddress}
                      className="min-h-11 border-[#0F766E]/30 text-[#0F766E] hover:bg-[#CCFBF1]/40 font-semibold"
                    >
                      Use pinned address
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Dismiss pinned address"
                      onClick={onDismissPinnedAddress}
                      className="min-h-11 min-w-11 text-[#64748B] hover:text-[#1E293B]"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </Alert>
              )}
            </Field>

            {/* Cascading Region / Province / City / Barangay */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="region-select" className="text-sm font-semibold text-[#1E293B]">
                  Region <Req />
                </FieldLabel>
                <FormSelect
                  id="region-select"
                  value={formData.region_psgc_code || ''}
                  icon={Globe}
                  placeholder={isGeoLoading.regions ? 'Loading regions...' : 'Select Region'}
                  options={geoRegions.map((reg) => ({
                    value: reg.regionCode,
                    label: reg.regionName,
                  }))}
                  onValueChange={onRegionSelect}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="province-select" className="text-sm font-semibold text-[#1E293B]">
                  Province
                </FieldLabel>
                <FormSelect
                  id="province-select"
                  value={formData.province_psgc_code || ''}
                  icon={Map}
                  disabled={!formData.region_psgc_code || geoProvinces.length === 0}
                  placeholder={
                    isGeoLoading.provinces
                      ? 'Loading provinces...'
                      : geoProvinces.length === 0 && formData.region_psgc_code
                        ? 'Metro Manila (No Province)'
                        : 'Select Province'
                  }
                  options={geoProvinces.map((prov) => ({
                    value: prov.provinceCode,
                    label: prov.provinceName,
                  }))}
                  onValueChange={onProvinceSelect}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="city-select" className="text-sm font-semibold text-[#1E293B]">
                  City <Req />
                </FieldLabel>
                <FormSelect
                  id="city-select"
                  value={formData.city_psgc_code || ''}
                  icon={Building}
                  disabled={!formData.region_psgc_code}
                  placeholder={isGeoLoading.cities ? 'Loading cities...' : 'Select City'}
                  options={geoCities.map((city) => ({
                    value: city.cityCode,
                    label: city.cityName,
                  }))}
                  onValueChange={onCitySelect}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="barangay-select" className="text-sm font-semibold text-[#1E293B]">
                  Barangay
                </FieldLabel>
                <FormSelect
                  id="barangay-select"
                  value={formData.barangay_psgc_code || ''}
                  icon={Navigation}
                  disabled={!formData.city_psgc_code}
                  placeholder={isGeoLoading.barangays ? 'Loading barangays...' : 'Select Barangay'}
                  options={geoBarangays.map((brgy) => ({
                    value: brgy.barangayCode,
                    label: brgy.barangayName,
                  }))}
                  onValueChange={onBarangaySelect}
                />
              </Field>
            </div>

            {/* Building Name (Condo / Strata) */}
            {isCondoType && (
              <CondoLocationFields
                formData={formData}
                setFormData={setFormData}
                setIsDirty={setIsDirty}
              />
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      {/* Card 2: Map Location */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
                <MapPin className="size-4" />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold text-[#1E293B]">
                  Map Location
                </CardTitle>
                <CardDescription className="text-sm text-[#64748B]">
                  Search Google Maps or click the map to drop the pin.
                </CardDescription>
              </div>
            </div>
            {formData.latitude && formData.longitude && (
              <Badge className="bg-[#F0FDFA] text-[#0F766E] border border-[#0F766E]/20 font-semibold">
                <CheckCircle2 data-icon="inline-start" />
                Pin Set
              </Badge>
            )}
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5">
          <FieldGroup className="gap-5">
            {/* Google Maps Address Search Bar */}
            <div className="flex flex-col sm:flex-row gap-2">
              <InputGroup className="h-11 flex-1 bg-white border-[#E2E8F0] rounded-lg">
                <InputGroupAddon align="inline-start">
                  <Search className="text-[#64748B]" />
                </InputGroupAddon>
                <InputGroupInput
                  type="text"
                  placeholder="Search Google Maps by street, subdivision, or landmark..."
                  value={mapSearchQuery || ''}
                  onChange={(e) => setMapSearchQuery?.(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onGeocode?.(e);
                    }
                  }}
                  className="text-sm"
                />
              </InputGroup>
              <Button
                type="button"
                variant="outline"
                onClick={onGeocode}
                disabled={isGeocoding}
                className="h-11 px-4 border-[#E2E8F0] text-[#1E293B] font-semibold rounded-lg cursor-pointer"
              >
                <Search data-icon="inline-start" />
                {isGeocoding ? 'Searching...' : 'Find on Map'}
              </Button>
            </div>

            {addressSuggestions.length > 0 && (
              <div className="border border-[#E2E8F0] rounded-lg bg-white divide-y divide-[#E2E8F0]">
                {addressSuggestions.slice(0, 5).map((item, idx) => (
                  <button
                    key={item.placeId || idx}
                    type="button"
                    onClick={() => onSelectAddressSuggestion?.(item)}
                    className="w-full min-h-11 px-3 py-2 text-left hover:bg-[#F8FAFC] flex items-center gap-2.5 cursor-pointer"
                  >
                    <MapPin className="size-4 text-[#0F766E] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1E293B] truncate">
                        {item.mainText || item.description || item.display_name || item.label}
                      </p>
                      {item.secondaryText && (
                        <p className="text-xs text-[#64748B] truncate">{item.secondaryText}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Isolated Map Container (z-index: 0 per DESIGN.md) */}
            <div
              ref={mapContainerRef}
              className={cn(
                'rounded-xl overflow-hidden border isolate z-0 relative transition-colors',
                activeFocusKey
                  ? 'border-accent ring-2 ring-accent/40'
                  : 'border-[#E2E8F0]'
              )}
            >
              <div
                aria-live="polite"
                className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#1E293B] border border-[#E2E8F0] shadow-xs"
              >
                <span
                  className={cn(
                    'size-2.5 rounded-full shrink-0',
                    showOnMapMode === 'General Area Only'
                      ? 'border-2 border-[#0F766E] bg-[#CCFBF1]'
                      : 'bg-[#0F766E]'
                  )}
                />
                <span>
                  {showOnMapMode === 'General Area Only'
                    ? 'Approximate Area (250m)'
                    : 'Exact Pin'}
                </span>
              </div>
              {renderMap?.(mapFocusTarget)}
            </div>

            {/* Manual Coordinates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="latitude-input" className="text-sm font-semibold text-[#1E293B]">
                  Latitude
                </FieldLabel>
                <Input
                  id="latitude-input"
                  type="text"
                  placeholder="Auto-filled from map pin (e.g. 14.5547)"
                  value={formData.latitude || ''}
                  onChange={(e) => updateField({ latitude: e.target.value })}
                  className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="longitude-input" className="text-sm font-semibold text-[#1E293B]">
                  Longitude
                </FieldLabel>
                <Input
                  id="longitude-input"
                  type="text"
                  placeholder="Auto-filled from map pin (e.g. 121.0244)"
                  value={formData.longitude || ''}
                  onChange={(e) => updateField({ longitude: e.target.value })}
                  className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
                />
              </Field>
            </div>

            {/* Show on Map */}
            <Field>
              <FieldLabel className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                <MapPin className="size-4 text-[#0F766E]" />
                Public Map Visibility
              </FieldLabel>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
                {SHOW_ON_MAP_OPTIONS.map((option) => {
                  const active = showOnMapMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => updateField({ mapPinPrivacy: option.value })}
                      className={cn(
                        'relative min-h-11 px-3 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer',
                        active ? 'text-white' : 'text-[#475569] hover:text-[#1E293B]'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="map-privacy-pill"
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          className="absolute inset-0 rounded-lg bg-[#0F766E] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{option.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#64748B] flex items-start gap-1.5">
                <Info className="size-3.5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {SHOW_ON_MAP_OPTIONS.find((o) => o.value === showOnMapMode)?.effect}
                </span>
              </p>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      {/* Card 3: Nearby Places with Google Places AI Auto-Fill + Custom Pin Modal */}
      <Card className="bg-surface border-outline rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-tertiary-container text-primary flex items-center justify-center shrink-0">
                <Compass className="size-4" aria-hidden="true" />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold text-on-surface">
                  Nearby Places
                </CardTitle>
                <CardDescription className="text-sm text-on-surface-variant">
                  Add verified landmarks with distance, travel time, and exact map pins (up to {MAX_PLACES_PER_CATEGORY} per category).
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSuggestingNearby}
                onClick={handleAiFillNearby}
                className="min-h-11 px-4 border-outline hover:border-primary text-primary font-semibold rounded-lg cursor-pointer"
              >
                {isSuggestingNearby ? (
                  <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Sparkles data-icon="inline-start" aria-hidden="true" />
                )}
                {isSuggestingNearby ? 'Searching Places...' : 'AI Auto-Fill'}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingPlace(null);
                  setPinModalOpen(true);
                }}
                className="min-h-11 px-4 border-outline bg-surface text-on-surface font-semibold rounded-lg cursor-pointer"
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add Place
              </Button>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-outline" />

        <CardContent className="pt-6 flex flex-col gap-4">
          {groupedNearby.length === 0 ? (
            <div className="rounded-xl border border-dashed border-outline bg-surface-variant/60 p-6 text-center flex flex-col items-center gap-2">
              <MapPin className="size-6 text-on-surface-variant" aria-hidden="true" />
              <p className="text-sm font-semibold text-on-surface">
                No nearby places added yet
              </p>
              <p className="text-xs text-on-surface-variant max-w-md">
                Click &quot;AI Auto-Fill&quot; to pull real landmarks from Google Places around your property pin, or click &quot;Add Place&quot; to drop a custom pin.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {groupedNearby.map((group) => {
                const GroupIcon = CATEGORY_ICONS[group.value] || MapPin;
                return (
                  <div key={group.value} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-pressed={activeFocusKey === `cat:${group.value}`}
                        onClick={() => handleFocusPinsOnMap(group.items, `cat:${group.value}`)}
                        title={`Position map on ${group.groupLabel}`}
                        className={cn(
                          'h-auto px-2 py-1 -ml-1.5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider rounded-md border',
                          activeFocusKey === `cat:${group.value}`
                            ? 'border-accent bg-accent/10 text-accent hover:bg-accent/15 hover:text-accent'
                            : 'border-transparent text-on-surface-variant hover:text-primary'
                        )}
                      >
                        <span
                          className={cn(
                            'size-6 rounded-md border inline-flex items-center justify-center shrink-0',
                            group.badgeClass
                          )}
                        >
                          <GroupIcon className="size-3.5" aria-hidden="true" />
                        </span>
                        {group.groupLabel}
                      </Button>
                      <span className="text-xs text-on-surface-variant tabular-nums">
                        {group.items.length} / {MAX_PLACES_PER_CATEGORY}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {group.items.map((place) => {
                        const ModeIcon = place.travelMode === 'walk' ? Footprints : Car;
                        return (
                          <div
                            key={place.id}
                            className={cn(
                              'rounded-lg border p-4 flex flex-wrap items-center justify-between gap-4 transition-colors',
                              activeFocusKey === `place:${place.id}`
                                ? 'border-accent bg-accent/10 ring-1 ring-accent'
                                : 'border-outline bg-surface'
                            )}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              aria-pressed={activeFocusKey === `place:${place.id}`}
                              onClick={() => handleFocusPinsOnMap([place], `place:${place.id}`)}
                              title={`Position map on ${place.name}`}
                              className="min-w-0 flex-1 h-auto p-0 flex flex-col items-start justify-start gap-1 text-left font-normal hover:bg-transparent group"
                            >
                              <span
                                className={cn(
                                  'text-sm font-semibold truncate max-w-full',
                                  activeFocusKey === `place:${place.id}`
                                    ? 'text-accent'
                                    : 'text-on-surface group-hover:text-primary'
                                )}
                              >
                                {place.name}
                              </span>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant tabular-nums">
                                <Badge variant="outline" className="bg-surface-variant border-outline text-on-surface font-medium">
                                  {place.distanceKm} km
                                </Badge>
                                <Badge variant="outline" className="bg-surface border-outline text-primary font-medium gap-1">
                                  <ModeIcon className="size-3" aria-hidden="true" />
                                  {place.travelMins} mins {place.travelMode === 'walk' ? 'walk' : 'drive'}
                                </Badge>
                                {place.lat != null && place.lng != null && (
                                  <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
                                    <MapPin className="size-3 text-primary" aria-hidden="true" />
                                    Pinned
                                  </span>
                                )}
                              </div>
                            </Button>

                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingPlace(place);
                                  setPinModalOpen(true);
                                }}
                                className="min-h-9 rounded-lg border-outline bg-surface text-on-surface cursor-pointer"
                              >
                                <Pencil className="size-3.5 text-primary" aria-hidden="true" />
                                Edit Pin
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${place.name}`}
                                onClick={() => handleRemoveNearbyPlace(place.id)}
                                className="size-9 text-on-surface-variant hover:text-accent cursor-pointer"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <NearbyPlacePinModal
        open={pinModalOpen}
        onOpenChange={setPinModalOpen}
        initialPlace={editingPlace}
        propertyCoords={nearbyMapCenter}
        propertyTitle={formData.title || 'Property Location'}
        onSave={handleSaveNearbyPlace}
      />
    </div>
  );
}
