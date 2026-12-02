import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from 'cn';
import {
  Tag,
  Landmark,
  Banknote,
  Calculator,
  Home,
  Building2,
  Trees,
  Factory,
  Clock,
  CheckCircle2,
  Hammer,
  Repeat,
  BadgeCheck,
  Upload,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group';
import {
  FINANCING_PLAN_PRESETS,
  DOWNPAYMENT_TERM_OPTIONS,
  calculateAmortization,
  createDefaultFinancingPlan,
} from '@/lib/amortization';
import { COMMON_PROPERTY_TYPES } from './propertyTypeConfig';
import FormSelect from './FormSelect';
import PartneredBankMultiSelect from './PartneredBankMultiSelect';
import DescriptionEditorModal, { stripHtml } from './DescriptionEditorModal';

const TITLE_MAX = 120;
const DESCRIPTION_MAX = 3000;

const PROPERTY_CATEGORIES = [
  { value: 'Residential', label: 'Residential', icon: Home },
  { value: 'Commercial', label: 'Commercial', icon: Building2 },
  { value: 'Land', label: 'Land', icon: Trees },
  { value: 'Industrial', label: 'Industrial', icon: Factory },
];

const CATEGORY_TO_TYPES = {
  Residential: [
    'House & Lot',
    'Condominium',
    'Townhouse',
    'Apartment',
    'Duplex',
    'Studio',
    'Penthouse',
    'Villa',
  ],
  Commercial: [
    'Commercial Space',
    'Office Space',
    'Retail Space',
    'Building',
    'Shophouse',
  ],
  Land: [
    'Vacant Lot',
    'Residential Lot',
    'Commercial Lot',
    'Agricultural Lot',
    'Beach Lot',
  ],
  Industrial: ['Warehouse', 'Factory', 'Industrial Lot'],
};

const PROPERTY_STATUSES = [
  { value: 'Pre-Selling', label: 'Pre-Selling', icon: Clock },
  { value: 'Ready for Occupancy', label: 'Ready for Occupancy', icon: CheckCircle2 },
  { value: 'Under Construction', label: 'Under Construction', icon: Hammer },
  { value: 'Resale', label: 'Resale', icon: Repeat },
  { value: 'Sold', label: 'Sold', icon: BadgeCheck },
];

const Req = () => <span className="text-[#FF8559]" aria-hidden="true">*</span>;

/**
 * Step 1: Basic Details & Pricing
 */
export default function ListingStepIdentityPricing({
  formData,
  setFormData,
  setIsDirty,
  propertyTypes = [],
  onPriceChange,
  onPriceFocus,
  onPriceBlur,
  onUploadBankLogo,
}) {
  const [descEditorOpen, setDescEditorOpen] = useState(false);

  const updateField = (patch) => {
    setIsDirty?.(true);
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  const updateBreakdown = (patch) => {
    setIsDirty?.(true);
    setFormData((prev) => ({
      ...prev,
      paymentBreakdown: {
        ...(prev.paymentBreakdown || {}),
        ...patch,
      },
    }));
  };

  const selectedCategory = formData.propertyCategory || 'Residential';

  const filteredPropertyTypes = useMemo(() => {
    const categoryDefaults = CATEGORY_TO_TYPES[selectedCategory] || [];
    const apiNames = Array.isArray(propertyTypes)
      ? propertyTypes.map((pt) => pt.name || pt.property_type).filter(Boolean)
      : [];
    const commonNames = Array.isArray(COMMON_PROPERTY_TYPES)
      ? COMMON_PROPERTY_TYPES.map((pt) =>
        typeof pt === 'string' ? pt : pt.label || pt.value
      ).filter(Boolean)
      : [];

    const merged = Array.from(new Set([...categoryDefaults, ...apiNames, ...commonNames]));
    if (selectedCategory === 'Land') {
      return merged.filter((name) => /lot|land|farm|beach/i.test(name));
    }
    if (selectedCategory === 'Commercial') {
      return merged.filter((name) => /commercial|office|retail|building|shop/i.test(name));
    }
    if (selectedCategory === 'Industrial') {
      return merged.filter((name) => /warehouse|factory|industrial/i.test(name));
    }
    return categoryDefaults.length > 0 ? categoryDefaults : merged;
  }, [selectedCategory, propertyTypes]);

  const financingPlans = Array.isArray(formData.financingPlans)
    ? formData.financingPlans
    : [];

  const handleToggleFinancingPlan = (planType, enabled) => {
    if (enabled) {
      if (financingPlans.some((p) => p.type === planType)) return;
      updateField({
        financingPlans: [...financingPlans, createDefaultFinancingPlan(planType)],
      });
    } else {
      updateField({
        financingPlans: financingPlans.filter((p) => p.type !== planType),
      });
    }
  };

  const handleUpdateFinancingPlan = (planType, patch) => {
    updateField({
      financingPlans: financingPlans.map((p) =>
        p.type === planType ? { ...p, ...patch } : p
      ),
    });
  };

  const partneredBanks = Array.isArray(formData.partneredBanks)
    ? formData.partneredBanks
    : [];

  const handleTogglePartneredBank = (bankName) => {
    if (!bankName) return;
    const alreadyAdded = partneredBanks.some((b) => b.bankName === bankName);
    if (alreadyAdded) {
      updateField({
        partneredBanks: partneredBanks.filter((b) => b.bankName !== bankName),
      });
    } else {
      updateField({
        partneredBanks: [
          ...partneredBanks,
          {
            bankName,
            logoUrl: '',
          },
        ],
      });
    }
  };

  const handleClearAllPartneredBanks = () => {
    updateField({ partneredBanks: [] });
  };

  const handleRemovePartneredBank = (bankName) => {
    updateField({
      partneredBanks: partneredBanks.filter((b) => b.bankName !== bankName),
    });
  };

  const titleValue = formData.title || '';
  const titleNearLimit = titleValue.length >= Math.floor(TITLE_MAX * 0.9);
  const descriptionPlain = stripHtml(formData.description || '');
  const activeCategoryMeta = PROPERTY_CATEGORIES.find((c) => c.value === selectedCategory);
  const activeStatusMeta = PROPERTY_STATUSES.find(
    (s) => s.value === (formData.propertyStatus || 'Ready for Occupancy')
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Card 1: Basic Details */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
              <Tag className="size-4" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-[#1E293B]">
                Basic Details
              </CardTitle>
              <CardDescription className="text-sm text-[#64748B]">
                Give your listing a clear title, category, and current availability.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5">
          <FieldGroup className="gap-5">
            {/* Listing Title */}
            <Field>
              <FieldLabel htmlFor="listing-title" className="text-sm font-semibold text-[#1E293B]">
                Listing Title <Req />
              </FieldLabel>
              <InputGroup className="h-11 bg-white border-[#E2E8F0] rounded-lg">
                <InputGroupInput
                  id="listing-title"
                  type="text"
                  maxLength={TITLE_MAX}
                  placeholder="e.g. Modern 3-Bedroom House in Ayala Alabang"
                  value={titleValue}
                  onChange={(e) => updateField({ title: e.target.value })}
                  className="text-sm text-[#1E293B]"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText
                    className={cn(
                      'text-xs tabular-nums',
                      titleNearLimit ? 'text-[#FF8559] font-semibold' : 'text-[#64748B]'
                    )}
                  >
                    {titleValue.length} / {TITLE_MAX}
                  </InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            {/* Property Description (Rich Text Editor Tool) */}
            <Field>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel className="text-sm font-semibold text-on-surface">
                  Property Description
                </FieldLabel>
                {descriptionPlain && (
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Remove property description"
                    onClick={() => updateField({ description: '' })}
                    className="min-h-11 px-3 border-outline bg-surface text-on-surface-variant hover:text-[#FF8559] font-semibold rounded-lg cursor-pointer"
                  >
                    <Trash2 data-icon="inline-start" className="text-[#FF8559]" />
                    Remove
                  </Button>
                )}
              </div>
              <div
                onClick={() => setDescEditorOpen(true)}
                role="button"
                aria-label="Edit property description"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDescEditorOpen(true);
                  }
                }}
                className="min-h-20 p-3.5 rounded-lg border border-outline bg-surface hover:border-outline-variant transition-colors cursor-pointer flex flex-col justify-between gap-2"
              >
                <p
                  className={cn(
                    'text-sm leading-relaxed whitespace-pre-line line-clamp-3',
                    descriptionPlain ? 'text-on-surface' : 'text-on-surface-variant'
                  )}
                >
                  {descriptionPlain ||
                    'Describe the home, layout highlights, and neighborhood perks using headings, bold text, and bullet points...'}
                </p>
                <span className="text-xs tabular-nums text-on-surface-variant self-end">
                  {descriptionPlain.length} / {DESCRIPTION_MAX}
                </span>
              </div>
            </Field>

            {/* Property Category, Property Type, Property Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field>
                <FieldLabel htmlFor="property-category" className="text-sm font-semibold text-[#1E293B]">
                  Property Category
                </FieldLabel>
                <FormSelect
                  id="property-category"
                  value={selectedCategory}
                  icon={activeCategoryMeta?.icon || Home}
                  placeholder="Select category"
                  options={PROPERTY_CATEGORIES}
                  onValueChange={(nextCat) => {
                    const firstType = (CATEGORY_TO_TYPES[nextCat] || [])[0] || 'House & Lot';
                    updateField({
                      propertyCategory: nextCat,
                      property_type: firstType,
                    });
                  }}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="property-type" className="text-sm font-semibold text-[#1E293B]">
                  Property Type <Req />
                </FieldLabel>
                <FormSelect
                  id="property-type"
                  value={formData.property_type || 'House & Lot'}
                  options={filteredPropertyTypes}
                  placeholder="Select property type"
                  onValueChange={(nextName) => {
                    const matched = propertyTypes.find(
                      (pt) => (pt.name || pt.property_type) === nextName
                    );
                    updateField({
                      property_type: nextName,
                      property_type_id: matched?.id || formData.property_type_id || 1,
                    });
                  }}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="property-status" className="text-sm font-semibold text-[#1E293B]">
                  Property Status
                </FieldLabel>
                <FormSelect
                  id="property-status"
                  value={formData.propertyStatus || 'Ready for Occupancy'}
                  icon={activeStatusMeta?.icon || CheckCircle2}
                  placeholder="Select availability status"
                  options={PROPERTY_STATUSES}
                  onValueChange={(nextStatus) =>
                    updateField({
                      propertyStatus: nextStatus,
                      property_condition: nextStatus,
                    })
                  }
                />
              </Field>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      {/* Card 2: Pricing & Partnered Banks */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
                <Banknote className="size-4" />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold text-[#1E293B]">
                  Pricing & Partnered Banks
                </CardTitle>
                <CardDescription className="text-sm text-[#64748B]">
                  Set the price and add any partnered banks or housing lenders.
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5">
          <FieldGroup className="gap-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field>
                <FieldLabel htmlFor="listing-price" className="text-sm font-semibold text-on-surface">
                  Selling Price (PHP) <Req />
                </FieldLabel>
                <Input
                  id="listing-price"
                  type="text"
                  inputMode="decimal"
                  maxLength={18}
                  placeholder="e.g. 12,500,000"
                  value={formData.price || ''}
                  onChange={onPriceChange}
                  onFocus={onPriceFocus}
                  onBlur={onPriceBlur}
                  className="h-11 bg-surface border-outline rounded-lg text-base font-semibold text-on-surface"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="price-per-sqm" className="text-sm font-semibold text-on-surface">
                  Price per Sqm (PHP)
                </FieldLabel>
                <Input
                  id="price-per-sqm"
                  type="text"
                  inputMode="decimal"
                  maxLength={18}
                  placeholder="e.g. 185,000"
                  value={formData.pricePerSqm || ''}
                  onChange={(e) =>
                    updateField({ pricePerSqm: e.target.value.replace(/[^0-9.,]/g, '') })
                  }
                  className="h-11 bg-surface border-outline rounded-lg text-sm font-medium text-on-surface"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="reservation-fee" className="text-sm font-semibold text-on-surface">
                  Reservation Fee (PHP)
                </FieldLabel>
                <Input
                  id="reservation-fee"
                  type="text"
                  inputMode="decimal"
                  maxLength={18}
                  placeholder="e.g. 50,000"
                  value={formData.paymentBreakdown?.reservationFee || ''}
                  onChange={(e) => updateBreakdown({ reservationFee: e.target.value })}
                  className="h-11 bg-surface border-outline rounded-lg text-sm font-medium text-on-surface"
                />
              </Field>
            </div>

            {/* Partnered Banks Selector + Logo Cards */}
            <Field>
              <FieldLabel htmlFor="partnered-bank-picker" className="text-sm font-semibold text-[#1E293B]">
                Partnered Banks
              </FieldLabel>
              <PartneredBankMultiSelect
                id="partnered-bank-picker"
                selectedBankNames={partneredBanks.map((b) => b.bankName)}
                onToggleBank={handleTogglePartneredBank}
                onClearAll={handleClearAllPartneredBanks}
              />

              {partneredBanks.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5 pt-2">
                  <AnimatePresence initial={false}>
                    {partneredBanks.map((bank) => (
                      <motion.div
                        key={bank.bankName}
                        layout
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.18 }}
                        className="p-2.5 px-3 bg-white border border-[#E2E8F0] rounded-xl flex items-center gap-3"
                      >
                        {bank.logoUrl ? (
                          <div className="size-10 rounded-lg border border-[#E2E8F0] bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                            <img
                              src={bank.logoUrl}
                              alt={`${bank.bankName} logo`}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div
                            className="size-10 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center shrink-0 text-[#64748B]"
                            title="No bank logo uploaded"
                          >
                            <Landmark className="size-4 text-[#0F766E]" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-semibold text-[#1E293B] truncate block">
                            {bank.bankName}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <label
                            className="min-h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            title="Upload bank logo"
                          >
                            <Upload className="size-3.5" />
                            <span>{bank.logoUrl ? 'Change' : 'Logo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onUploadBankLogo?.(bank.bankName, file);
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${bank.bankName}`}
                            onClick={() => handleRemovePartneredBank(bank.bankName)}
                            className="size-9 text-[#64748B] hover:text-[#FF8559] cursor-pointer"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </Field>

            {/* Financing Plans & Amortization */}
            <div className="flex flex-col gap-4 pt-2">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-lg bg-tertiary-container text-primary flex items-center justify-center shrink-0">
                  <Calculator className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    Financing Plans &amp; Amortization
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Turn on the payment options buyers can use. Monthly amortization updates automatically from the selling price.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {FINANCING_PLAN_PRESETS.map((preset) => {
                  const activePlan = financingPlans.find((p) => p.type === preset.type);
                  const isEnabled = Boolean(activePlan);
                  const calc = activePlan
                    ? calculateAmortization({
                        price: formData.price,
                        downpaymentPercent: activePlan.downpaymentPercent,
                        interestRate: activePlan.interestRate,
                        termYears: activePlan.termYears,
                      })
                    : null;

                  return (
                    <div
                      key={preset.type}
                      className={cn(
                        'rounded-xl border transition-colors',
                        isEnabled
                          ? 'border-primary/40 bg-surface'
                          : 'border-outline bg-surface-variant/60'
                      )}
                    >
                      <div className="px-4 py-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <label
                            htmlFor={`financing-toggle-${preset.type}`}
                            className="text-sm font-semibold text-on-surface cursor-pointer block"
                          >
                            {preset.label}
                          </label>
                          <p className="text-xs text-on-surface-variant">
                            Default: {preset.defaultDownpaymentPercent}% down, {preset.defaultInterestRate}% interest, {preset.defaultTermYears} yrs
                          </p>
                        </div>
                        <Switch
                          id={`financing-toggle-${preset.type}`}
                          checked={isEnabled}
                          onCheckedChange={(checked) =>
                            handleToggleFinancingPlan(preset.type, Boolean(checked))
                          }
                          aria-label={`Enable ${preset.label}`}
                        />
                      </div>

                      {isEnabled && activePlan && (
                        <>
                          <Separator className="bg-outline" />
                          <div className="p-4 flex flex-col gap-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                              <Field>
                                <FieldLabel
                                  htmlFor={`${preset.type}-dp`}
                                  className="text-xs font-semibold text-on-surface"
                                >
                                  Downpayment (%)
                                </FieldLabel>
                                <Input
                                  id={`${preset.type}-dp`}
                                  type="number"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={activePlan.downpaymentPercent}
                                  onChange={(e) =>
                                    handleUpdateFinancingPlan(preset.type, {
                                      downpaymentPercent: e.target.value === '' ? '' : Number(e.target.value),
                                    })
                                  }
                                  className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                                />
                              </Field>

                              <Field>
                                <FieldLabel
                                  htmlFor={`${preset.type}-rate`}
                                  className="text-xs font-semibold text-on-surface"
                                >
                                  Interest Rate (% / yr)
                                </FieldLabel>
                                <Input
                                  id={`${preset.type}-rate`}
                                  type="number"
                                  min={0}
                                  max={30}
                                  step={0.25}
                                  value={activePlan.interestRate}
                                  onChange={(e) =>
                                    handleUpdateFinancingPlan(preset.type, {
                                      interestRate: e.target.value === '' ? '' : Number(e.target.value),
                                    })
                                  }
                                  className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                                />
                              </Field>

                              <Field>
                                <FieldLabel
                                  htmlFor={`${preset.type}-years`}
                                  className="text-xs font-semibold text-on-surface"
                                >
                                  Loan Term (Years)
                                </FieldLabel>
                                <Input
                                  id={`${preset.type}-years`}
                                  type="number"
                                  min={1}
                                  max={preset.maxTermYears}
                                  step={1}
                                  value={activePlan.termYears}
                                  onChange={(e) =>
                                    handleUpdateFinancingPlan(preset.type, {
                                      termYears: e.target.value === '' ? '' : Number(e.target.value),
                                    })
                                  }
                                  className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                                />
                              </Field>

                              <Field>
                                <FieldLabel
                                  htmlFor={`${preset.type}-dp-term`}
                                  className="text-xs font-semibold text-on-surface"
                                >
                                  Downpayment Term
                                </FieldLabel>
                                <FormSelect
                                  id={`${preset.type}-dp-term`}
                                  value={activePlan.downpaymentTerm || ''}
                                  options={DOWNPAYMENT_TERM_OPTIONS}
                                  placeholder="Optional"
                                  allowClear
                                  onValueChange={(val) =>
                                    handleUpdateFinancingPlan(preset.type, { downpaymentTerm: val })
                                  }
                                />
                              </Field>
                            </div>

                            {/* Live Amortization Preview Strip */}
                            <div className="rounded-lg bg-surface-variant border border-outline p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <div>
                                <span className="text-xs font-medium text-on-surface-variant block">
                                  Downpayment
                                </span>
                                <span className="text-sm font-semibold text-on-surface tabular-nums">
                                  {calc && calc.sellingPrice > 0
                                    ? `₱${calc.downpaymentAmount.toLocaleString('en-PH')}`
                                    : 'Enter selling price'}
                                </span>
                              </div>
                              <div>
                                <span className="text-xs font-medium text-on-surface-variant block">
                                  Loanable Amount
                                </span>
                                <span className="text-sm font-semibold text-on-surface tabular-nums">
                                  {calc && calc.sellingPrice > 0
                                    ? `₱${calc.loanableAmount.toLocaleString('en-PH')}`
                                    : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-xs font-medium text-on-surface-variant block">
                                  Est. Monthly Amortization
                                </span>
                                <span className="text-base font-bold text-primary tabular-nums">
                                  {calc && calc.monthlyAmortization > 0
                                    ? `₱${calc.monthlyAmortization.toLocaleString('en-PH')} / mo`
                                    : '—'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      <DescriptionEditorModal
        open={descEditorOpen}
        onOpenChange={setDescEditorOpen}
        title="Property Description"
        subtitle="Use headings, bold text, and bullet points to highlight the property's story and key perks."
        initialValue={formData.description || ''}
        maxLength={DESCRIPTION_MAX}
        placeholder="Describe the property, layout highlights, and neighborhood perks..."
        onSave={(html) => {
          updateField({ description: html });
          setDescEditorOpen(false);
        }}
      />
    </div>
  );
}
