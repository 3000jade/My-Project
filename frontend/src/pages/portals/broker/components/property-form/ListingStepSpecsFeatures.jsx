import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from 'cn';
import {
  Maximize2,
  Ruler,
  BedDouble,
  Bath,
  Car,
  Sofa,
  Sparkles,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { isLandFamily } from './propertyTypeConfig';

const BEDROOM_CHIPS = [
  { label: 'None', value: 'none' },
  { label: 'Studio', value: '0' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '4', value: '4' },
  { label: '5+', value: '5' },
];

const BATHROOM_CHIPS = [
  { label: 'None', value: '0' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '4+', value: '4' },
];

const PARKING_CHIPS = [
  { label: 'None', value: '0' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3+', value: '3' },
];

const FURNISHING_OPTIONS = ['None', 'Semi-Furnished', 'Fully Furnished'];

const SECURITY_OPTIONS = [
  '24/7 Security',
  'Gated Community',
  'CCTV Cameras',
  'Keycard Access',
  'Roving Guard',
  'Intercom',
];

const AMENITY_OPTIONS = [
  'Swimming Pool',
  'Clubhouse',
  'Gym',
  'Playground',
  'Basketball Court',
  'Function Hall',
  'Jogging Path',
  'Landscaped Park',
  'Pet Friendly',
  'Elevator',
];

const UTILITY_OPTIONS = [
  'Fiber Internet Ready',
  'Backup Generator',
  'Deep Well Water',
  'Maynilad / Manila Water',
  'Meralco Power',
  'Solar Panels',
  'Water Heater',
];

const DEFAULT_FEATURE_CATEGORIES = [
  { id: 'security', name: 'Security', field: 'securityFeatures', options: SECURITY_OPTIONS },
  { id: 'amenities', name: 'Amenities', field: 'amenities', options: AMENITY_OPTIONS },
  { id: 'utilities', name: 'Utilities', field: 'utilities', options: UTILITY_OPTIONS },
];

function resolveFeatureCategories(formData) {
  if (Array.isArray(formData.featureCategories)) {
    return formData.featureCategories.map((cat) => ({
      ...cat,
      options: Array.isArray(cat.options) ? cat.options : [],
      selected: Array.isArray(cat.selected) ? cat.selected : [],
    }));
  }
  return DEFAULT_FEATURE_CATEGORIES.map((cat) => {
    const selected = Array.isArray(formData[cat.field]) ? formData[cat.field] : [];
    const mergedOptions = [...cat.options];
    selected.forEach((item) => {
      if (!mergedOptions.includes(item)) mergedOptions.push(item);
    });
    return { ...cat, options: mergedOptions, selected };
  });
}

// High-contrast ToggleGroupItem styling overriding toggle.jsx aria-pressed:bg-muted
const TOGGLE_CHIP_CLASS = cn(
  'min-h-11 rounded-lg border text-sm font-semibold cursor-pointer transition-colors',
  'bg-white border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#1E293B]',
  'aria-pressed:bg-[#0F766E] aria-pressed:border-[#0F766E] aria-pressed:text-white',
  'aria-pressed:hover:bg-[#115E59] aria-pressed:hover:text-white',
  'data-[state=on]:bg-[#0F766E] data-[state=on]:border-[#0F766E] data-[state=on]:text-white'
);

const Req = () => <span className="text-[#F68E61]" aria-hidden="true">*</span>;

/**
 * Step 3: Property Specs & Features
 */
export default function ListingStepSpecsFeatures({
  formData,
  setFormData,
  setIsDirty,
}) {
  const isVacantLot = isLandFamily(formData.property_type);

  const updateField = (patch) => {
    setIsDirty?.(true);
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  const categories = resolveFeatureCategories(formData);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [addingOptionCatId, setAddingOptionCatId] = useState(null);
  const [newOptionValue, setNewOptionValue] = useState('');
  const [editingOption, setEditingOption] = useState(null); // { catId, index, value }

  const commitCategories = (nextCategories) => {
    const patch = { featureCategories: nextCategories };
    for (const def of DEFAULT_FEATURE_CATEGORIES) {
      const match = nextCategories.find((c) => c.field === def.field);
      patch[def.field] = match ? match.selected : [];
    }
    updateField(patch);
  };

  const handleToggleOption = (catId, option) => {
    commitCategories(
      categories.map((cat) => {
        if (cat.id !== catId) return cat;
        const selected = cat.selected.includes(option)
          ? cat.selected.filter((x) => x !== option)
          : [...cat.selected, option];
        return { ...cat, selected };
      })
    );
  };

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'category';
    let id = `cat-${baseSlug}`;
    let suffix = 2;
    while (categories.some((c) => c.id === id)) {
      id = `cat-${baseSlug}-${suffix++}`;
    }
    commitCategories([
      ...categories,
      { id, name, field: null, options: [], selected: [] },
    ]);
    setNewCategoryName('');
  };

  const handleSaveCategoryName = (catId) => {
    const name = editingCategoryName.trim();
    if (!name) return;
    if (categories.some((c) => c.id !== catId && c.name.toLowerCase() === name.toLowerCase())) return;
    commitCategories(categories.map((c) => (c.id === catId ? { ...c, name } : c)));
    setEditingCategoryId(null);
    setEditingCategoryName('');
  };

  const handleDeleteCategory = (catId) => {
    commitCategories(categories.filter((c) => c.id !== catId));
    if (editingCategoryId === catId) setEditingCategoryId(null);
    if (addingOptionCatId === catId) setAddingOptionCatId(null);
    if (editingOption?.catId === catId) setEditingOption(null);
  };

  const handleAddOption = (catId) => {
    const value = newOptionValue.trim();
    if (!value) return;
    commitCategories(
      categories.map((cat) => {
        if (cat.id !== catId) return cat;
        if (cat.options.some((o) => o.toLowerCase() === value.toLowerCase())) return cat;
        return {
          ...cat,
          options: [...cat.options, value],
          selected: [...cat.selected, value],
        };
      })
    );
    setNewOptionValue('');
    setAddingOptionCatId(null);
  };

  const handleSaveOption = () => {
    if (!editingOption) return;
    const nextVal = editingOption.value.trim();
    if (!nextVal) return;
    commitCategories(
      categories.map((cat) => {
        if (cat.id !== editingOption.catId) return cat;
        const oldVal = cat.options[editingOption.index];
        if (
          cat.options.some(
            (o, i) => i !== editingOption.index && o.toLowerCase() === nextVal.toLowerCase()
          )
        ) {
          return cat;
        }
        return {
          ...cat,
          options: cat.options.map((o, i) => (i === editingOption.index ? nextVal : o)),
          selected: cat.selected.map((s) => (s === oldVal ? nextVal : s)),
        };
      })
    );
    setEditingOption(null);
  };

  const handleDeleteOption = (catId, optionIndex) => {
    commitCategories(
      categories.map((cat) => {
        if (cat.id !== catId) return cat;
        const removed = cat.options[optionIndex];
        return {
          ...cat,
          options: cat.options.filter((_, i) => i !== optionIndex),
          selected: cat.selected.filter((s) => s !== removed),
        };
      })
    );
    if (editingOption?.catId === catId && editingOption?.index === optionIndex) {
      setEditingOption(null);
    }
  };

  const renderCategoryOptions = (cat) => (
    <div className="flex flex-wrap items-center gap-2">
      {cat.options.map((item, idx) => {
        const isEditingThis = editingOption?.catId === cat.id && editingOption?.index === idx;
        if (isEditingThis) {
          return (
            <div key={`${cat.id}-edit-${idx}`} className="inline-flex items-center gap-1">
              <Input
                value={editingOption.value}
                onChange={(e) => setEditingOption({ ...editingOption, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveOption();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setEditingOption(null);
                  }
                }}
                aria-label={`Edit ${item}`}
                className="h-10 w-44 text-sm"
                autoFocus
              />
              <Button
                type="button"
                size="icon-sm"
                onClick={handleSaveOption}
                disabled={!editingOption.value.trim()}
                aria-label="Save specification"
                className="size-9"
              >
                <Check className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setEditingOption(null)}
                aria-label="Cancel edit specification"
                className="size-9"
              >
                <X className="size-4" />
              </Button>
            </div>
          );
        }

        const active = cat.selected.includes(item);
        return (
          <div
            key={`${cat.id}-${item}-${idx}`}
            className={cn(
              'inline-flex items-center min-h-11 rounded-lg border text-sm font-medium transition-colors',
              active
                ? 'bg-tertiary-container/40 border-primary text-primary'
                : 'bg-surface border-outline text-on-surface-variant hover:border-outline-variant'
            )}
          >
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleToggleOption(cat.id, item)}
              aria-pressed={active}
              className="min-h-11 h-auto pl-3.5 pr-2 py-2 rounded-r-none font-medium text-current hover:bg-transparent hover:text-current flex items-center gap-1.5"
            >
              {active && <Check className="size-4 text-primary" />}
              <span>{item}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setEditingOption({ catId: cat.id, index: idx, value: item })}
              aria-label={`Edit ${item}`}
              className="size-7 rounded-md text-on-surface-variant hover:text-primary hover:bg-primary/10"
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => handleDeleteOption(cat.id, idx)}
              aria-label={`Delete ${item}`}
              className="size-7 mr-1 rounded-md text-on-surface-variant hover:text-destructive hover:bg-destructive/10"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        );
      })}

      {addingOptionCatId === cat.id ? (
        <div className="inline-flex items-center gap-1">
          <Input
            value={newOptionValue}
            onChange={(e) => setNewOptionValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddOption(cat.id);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setAddingOptionCatId(null);
                setNewOptionValue('');
              }
            }}
            placeholder={`Add ${cat.name.toLowerCase()} item...`}
            aria-label={`New ${cat.name} specification`}
            className="h-10 w-44 text-sm"
            autoFocus
          />
          <Button
            type="button"
            size="icon-sm"
            onClick={() => handleAddOption(cat.id)}
            disabled={!newOptionValue.trim()}
            aria-label={`Confirm add ${cat.name} item`}
            className="size-9"
          >
            <Check className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => {
              setAddingOptionCatId(null);
              setNewOptionValue('');
            }}
            aria-label="Cancel add item"
            className="size-9"
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setAddingOptionCatId(cat.id);
            setNewOptionValue('');
          }}
          className="min-h-11 px-3 border-dashed text-sm text-on-surface-variant hover:text-primary"
        >
          <Plus className="size-4" />
          <span>Add Item</span>
        </Button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Card 1: Size & Rooms */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
              <Maximize2 className="size-4" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-[#1E293B]">
                Size & Rooms
              </CardTitle>
              <CardDescription className="text-sm text-[#64748B]">
                {isVacantLot
                  ? 'Enter the land dimensions for this lot.'
                  : 'Enter the floor size, lot size, and room counts.'}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5">
          <FieldGroup className="gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="lot-area" className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                  <Ruler className="size-3.5 text-[#0F766E]" />
                  Lot Area (sqm) {isVacantLot ? <Req /> : null}
                </FieldLabel>
                <Input
                  id="lot-area"
                  type="number"
                  min="0"
                  placeholder="e.g. 240"
                  value={formData.lot_size_area || ''}
                  onChange={(e) => updateField({ lot_size_area: e.target.value })}
                  className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
                />
              </Field>

              {!isVacantLot && (
                <Field>
                  <FieldLabel htmlFor="floor-area" className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                    <Maximize2 className="size-3.5 text-[#0F766E]" />
                    Floor Area (sqm) <Req />
                  </FieldLabel>
                  <Input
                    id="floor-area"
                    type="number"
                    min="0"
                    placeholder="e.g. 180"
                    value={formData.living_area || ''}
                    onChange={(e) => updateField({ living_area: e.target.value })}
                    className="h-11 bg-white border-[#E2E8F0] rounded-lg text-sm"
                  />
                </Field>
              )}
            </div>

            <AnimatePresence initial={false}>
              {!isVacantLot && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-5 overflow-hidden"
                >
                  {/* Bedrooms */}
                  <Field>
                    <FieldLabel className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                      <BedDouble className="size-3.5 text-[#0F766E]" />
                      Bedrooms
                    </FieldLabel>
                    <ToggleGroup
                      value={
                        formData.bedrooms_total === '' || formData.bedrooms_total == null
                          ? ['none']
                          : [String(formData.bedrooms_total)]
                      }
                      onValueChange={(vals) => {
                        if (vals.length > 0) {
                          const next = vals[vals.length - 1];
                          updateField({ bedrooms_total: next === 'none' ? '' : next });
                        }
                      }}
                      className="grid grid-cols-4 sm:grid-cols-7 gap-2 w-full"
                    >
                      {BEDROOM_CHIPS.map((opt) => (
                        <ToggleGroupItem
                          key={opt.value}
                          value={opt.value}
                          className={TOGGLE_CHIP_CLASS}
                        >
                          {opt.label}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </Field>

                  {/* Bathrooms & Parking */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                        <Bath className="size-3.5 text-[#0F766E]" />
                        Bathrooms
                      </FieldLabel>
                      <ToggleGroup
                        value={
                          formData.bathrooms_total_integer !== undefined &&
                            formData.bathrooms_total_integer !== ''
                            ? [String(formData.bathrooms_total_integer)]
                            : ['0']
                        }
                        onValueChange={(vals) => {
                          if (vals.length > 0)
                            updateField({ bathrooms_total_integer: vals[vals.length - 1] });
                        }}
                        className="grid grid-cols-5 gap-2 w-full"
                      >
                        {BATHROOM_CHIPS.map((opt) => (
                          <ToggleGroupItem
                            key={opt.value}
                            value={opt.value}
                            className={TOGGLE_CHIP_CLASS}
                          >
                            {opt.label}
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </Field>

                    <Field>
                      <FieldLabel className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                        <Car className="size-3.5 text-[#0F766E]" />
                        Parking Slots
                      </FieldLabel>
                      <ToggleGroup
                        value={
                          formData.parking_total !== undefined
                            ? [String(formData.parking_total)]
                            : ['0']
                        }
                        onValueChange={(vals) => {
                          if (vals.length > 0) updateField({ parking_total: vals[vals.length - 1] });
                        }}
                        className="grid grid-cols-4 gap-2 w-full"
                      >
                        {PARKING_CHIPS.map((opt) => (
                          <ToggleGroupItem
                            key={opt.value}
                            value={opt.value}
                            className={TOGGLE_CHIP_CLASS}
                          >
                            {opt.label}
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </Field>
                  </div>

                  {/* Furnishing */}
                  <Field>
                    <FieldLabel className="text-sm font-semibold text-[#1E293B] flex items-center gap-1.5">
                      <Sofa className="size-3.5 text-[#0F766E]" />
                      Furnishing
                    </FieldLabel>
                    <ToggleGroup
                      value={formData.furnishing ? [formData.furnishing] : []}
                      onValueChange={(vals) => {
                        if (vals.length > 0) updateField({ furnishing: vals[vals.length - 1] });
                      }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full"
                    >
                      {FURNISHING_OPTIONS.map((opt) => (
                        <ToggleGroupItem
                          key={opt}
                          value={opt}
                          className={TOGGLE_CHIP_CLASS}
                        >
                          {opt}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </Field>
                </motion.div>
              )}
            </AnimatePresence>
          </FieldGroup>
        </CardContent>
      </Card>

      {/* Card 3: Security, Amenities & Utilities */}
      <Card className="bg-white border-[#E2E8F0] rounded-xl shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
              <Sparkles className="size-4" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-[#1E293B]">
                Features & Utilities
              </CardTitle>
              <CardDescription className="text-sm text-[#64748B]">
                Tap any features that come with this property or community.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <Separator className="bg-[#E2E8F0]" />

        <CardContent className="pt-5">
          <FieldGroup className="gap-5">
            {categories.map((cat) => (
              <Field key={cat.id} data-testid={`feature-category-${cat.id}`}>
                <div className="flex items-center justify-between gap-2">
                  {editingCategoryId === cat.id ? (
                    <div className="flex items-center gap-2 flex-1 max-w-sm">
                      <Input
                        value={editingCategoryName}
                        onChange={(e) => setEditingCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveCategoryName(cat.id);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingCategoryId(null);
                            setEditingCategoryName('');
                          }
                        }}
                        aria-label={`Edit category ${cat.name}`}
                        className="h-9 text-sm"
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="icon-sm"
                        onClick={() => handleSaveCategoryName(cat.id)}
                        disabled={!editingCategoryName.trim()}
                        aria-label="Save category name"
                      >
                        <Check className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => {
                          setEditingCategoryId(null);
                          setEditingCategoryName('');
                        }}
                        aria-label="Cancel edit category"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <FieldLabel className="text-sm font-semibold text-on-surface uppercase tracking-wider">
                        {cat.name}
                      </FieldLabel>
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setEditingCategoryName(cat.name);
                          }}
                          aria-label={`Edit category ${cat.name}`}
                          className="size-8 text-on-surface-variant hover:text-primary"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleDeleteCategory(cat.id)}
                          aria-label={`Delete category ${cat.name}`}
                          className="size-8 text-on-surface-variant hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
                {renderCategoryOptions(cat)}
              </Field>
            ))}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategory();
                  }
                }}
                placeholder="New category name (e.g. Smart Home, Outdoor)"
                aria-label="New category name"
                className="h-11 flex-1 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleAddCategory}
                disabled={!newCategoryName.trim()}
                className="h-11 px-4 shrink-0"
              >
                <Plus data-icon="inline-start" />
                <span>Add Category</span>
              </Button>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  );
}
