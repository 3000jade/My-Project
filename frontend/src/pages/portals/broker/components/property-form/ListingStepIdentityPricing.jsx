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
  Plus,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group';
import {
  DOWNPAYMENT_TERM_OPTIONS,
  createManualFinancingRow,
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

  const handleAddFinancingRow = () => {
    updateField({
      financingPlans: [...financingPlans, createManualFinancingRow()],
    });
  };

  const handleUpdateFinancingRow = (rowIndex, patch) => {
    updateField({
      financingPlans: financingPlans.map((row, idx) =>
        idx === rowIndex ? { ...row, isManual: true, ...patch } : row
      ),
    });
  };

  const handleRemoveFinancingRow = (rowIndex) => {
    updateField({
      financingPlans: financingPlans.filter((_, idx) => idx !== rowIndex),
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

            {/* Manual Financing Plans & Amortization Rows */}
            <div className="flex flex-col gap-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-tertiary-container text-primary flex items-center justify-center shrink-0">
                    <Calculator className="size-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      Financing Plans &amp; Amortization
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Add one or more manual financing rows. Values are shown exactly as entered on the public listing.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddFinancingRow}
                  className="min-h-10 px-3.5"
                >
                  <Plus data-icon="inline-start" />
                  <span>Add Financing Row</span>
                </Button>
              </div>

              {financingPlans.length === 0 ? (
                <div className="rounded-xl border border-dashed border-outline bg-surface-variant/40 p-5 text-center flex flex-col items-center gap-2">
                  <p className="text-sm text-on-surface-variant">
                    No financing rows added yet. Click &ldquo;Add Financing Row&rdquo; to enter Bank Financing, Pag-IBIG, In-House, or custom payment terms.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-4" data-testid="manual-financing-rows">
                  {financingPlans.map((row, idx) => (
                    <div
                      key={row.id || `financing-row-${idx}`}
                      className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-4"
                      data-testid={`financing-row-${idx}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                          Financing Option {idx + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveFinancingRow(idx)}
                          aria-label={`Remove financing row ${idx + 1}`}
                          className="min-h-9 px-2.5 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                          <span>Remove</span>
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <Field className="sm:col-span-2">
                          <FieldLabel
                            htmlFor={`fin-label-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Financing Plan Name
                          </FieldLabel>
                          <Input
                            id={`fin-label-${idx}`}
                            value={row.label || ''}
                            onChange={(e) =>
                              handleUpdateFinancingRow(idx, { label: e.target.value })
                            }
                            placeholder="e.g. Bank Financing, Pag-IBIG, In-House"
                            className="h-11 bg-surface border-outline rounded-lg text-sm"
                          />
                        </Field>

                        <Field>
                          <FieldLabel
                            htmlFor={`fin-dp-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Downpayment
                          </FieldLabel>
                          <Input
                            id={`fin-dp-${idx}`}
                            value={row.downpaymentAmount ?? ''}
                            onChange={(e) =>
                              handleUpdateFinancingRow(idx, { downpaymentAmount: e.target.value })
                            }
                            placeholder="e.g. ₱600,000 or 20%"
                            className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                          />
                        </Field>

                        <Field>
                          <FieldLabel
                            htmlFor={`fin-dp-term-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Downpayment Term
                          </FieldLabel>
                          <FormSelect
                            id={`fin-dp-term-${idx}`}
                            value={row.downpaymentTerm || ''}
                            options={DOWNPAYMENT_TERM_OPTIONS}
                            placeholder="Optional"
                            allowClear
                            onValueChange={(val) =>
                              handleUpdateFinancingRow(idx, { downpaymentTerm: val })
                            }
                          />
                        </Field>

                        <Field>
                          <FieldLabel
                            htmlFor={`fin-loanable-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Loanable Amount
                          </FieldLabel>
                          <Input
                            id={`fin-loanable-${idx}`}
                            value={row.loanableAmount ?? ''}
                            onChange={(e) =>
                              handleUpdateFinancingRow(idx, { loanableAmount: e.target.value })
                            }
                            placeholder="e.g. ₱2,400,000"
                            className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                          />
                        </Field>

                        <Field>
                          <FieldLabel
                            htmlFor={`fin-rate-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Interest Rate (% / yr)
                          </FieldLabel>
                          <Input
                            id={`fin-rate-${idx}`}
                            value={row.interestRate ?? ''}
                            onChange={(e) =>
                              handleUpdateFinancingRow(idx, { interestRate: e.target.value })
                            }
                            placeholder="e.g. 7.5%"
                            className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                          />
                        </Field>

                        <Field>
                          <FieldLabel
                            htmlFor={`fin-term-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Loan Term (Years)
                          </FieldLabel>
                          <Input
                            id={`fin-term-${idx}`}
                            value={row.termYears ?? ''}
                            onChange={(e) =>
                              handleUpdateFinancingRow(idx, { termYears: e.target.value })
                            }
                            placeholder="e.g. 15"
                            className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                          />
                        </Field>

                        <Field>
                          <FieldLabel
                            htmlFor={`fin-monthly-${idx}`}
                            className="text-xs font-semibold text-on-surface"
                          >
                            Monthly Amortization
                          </FieldLabel>
                          <Input
                            id={`fin-monthly-${idx}`}
                            value={row.monthlyAmortization ?? ''}
                            onChange={(e) =>
                              handleUpdateFinancingRow(idx, { monthlyAmortization: e.target.value })
                            }
                            placeholder="e.g. ₱22,248 / mo"
                            className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
                          />
                        </Field>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
