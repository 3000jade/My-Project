import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const PLACEMENT_OPTIONS = [
  { value: 'top_bar', label: 'Top Bar' },
  { value: 'hero', label: 'Hero' },
  { value: 'mid_page', label: 'Mid-Page' },
];

const TARGET_PAGE_OPTIONS = [
  { value: 'all', label: 'All Pages' },
  { value: 'home', label: 'Homepage' },
  { value: 'properties', label: 'Properties' },
  { value: 'about', label: 'About' },
  { value: 'contact', label: 'Contact' },
  { value: 'guides', label: 'Guides' },
];

const THEME_OPTIONS = [
  { value: 'teal', label: 'Teal', swatchClass: 'bg-[#0F766E]' },
  { value: 'slate', label: 'Slate', swatchClass: 'bg-[#1E293B]' },
  { value: 'coral', label: 'Coral', swatchClass: 'bg-[#FF6B6B]' },
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

function toLocalInputValue(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function fromLocalInputValue(localValue) {
  if (!localValue) return null;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export default function BannerControlsPanel({ banner, onChange }) {
  const payload = banner?.payload || {};
  const currentPlacement = payload.placement || 'top_bar';
  const currentTheme = payload.theme || 'teal';
  const targetPages = Array.isArray(payload.target_pages) ? payload.target_pages : [];

  const updatePayload = (updatedFields) => {
    onChange?.({
      payload: {
        ...payload,
        ...updatedFields,
      },
    });
  };

  const handleTogglePage = (pageKey) => {
    if (pageKey === 'all') {
      const nextPages = targetPages.includes('all') ? [] : ['all'];
      updatePayload({ target_pages: nextPages });
      return;
    }

    const withoutAll = targetPages.filter((p) => p !== 'all');
    const nextPages = withoutAll.includes(pageKey)
      ? withoutAll.filter((p) => p !== pageKey)
      : [...withoutAll, pageKey];

    updatePayload({ target_pages: nextPages });
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      <div className="space-y-2">
        <Label>Placement</Label>
        <div className="flex flex-wrap gap-2">
          {PLACEMENT_OPTIONS.map((opt) => {
            const isSelected = currentPlacement === opt.value;
            return (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={isSelected ? 'default' : 'outline'}
                aria-pressed={isSelected}
                onClick={() => updatePayload({ placement: opt.value })}
                className={
                  isSelected
                    ? 'bg-[#0F766E] text-white hover:bg-[#115E59]'
                    : 'border-[#E2E8F0] bg-white text-[#1E293B]'
                }
              >
                {opt.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Target Pages</Label>
        <div className="flex flex-wrap gap-2">
          {TARGET_PAGE_OPTIONS.map((opt) => {
            const isSelected = targetPages.includes(opt.value);
            return (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={isSelected ? 'default' : 'outline'}
                aria-pressed={isSelected}
                onClick={() => handleTogglePage(opt.value)}
                className={
                  isSelected
                    ? 'bg-[#0F766E] text-white hover:bg-[#115E59]'
                    : 'border-[#E2E8F0] bg-white text-[#1E293B]'
                }
              >
                {opt.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Theme</Label>
        <div className="flex flex-wrap gap-2">
          {THEME_OPTIONS.map((opt) => {
            const isSelected = currentTheme === opt.value;
            return (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={isSelected ? 'default' : 'outline'}
                aria-pressed={isSelected}
                onClick={() => updatePayload({ theme: opt.value })}
                className={
                  isSelected
                    ? 'bg-[#1E293B] text-white hover:bg-[#0F766E]'
                    : 'border-[#E2E8F0] bg-white text-[#1E293B]'
                }
              >
                <span className={`size-2.5 rounded-full ${opt.swatchClass}`} />
                {opt.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="banner-cta-label">CTA Label</Label>
          <Input
            id="banner-cta-label"
            value={payload.cta_label || ''}
            placeholder="Learn more"
            onChange={(e) => updatePayload({ cta_label: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="banner-cta-url">CTA Link</Label>
          <Input
            id="banner-cta-url"
            value={payload.cta_url || ''}
            placeholder="/properties"
            onChange={(e) => updatePayload({ cta_url: e.target.value })}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="banner-starts-at">Starts At</Label>
          <Input
            id="banner-starts-at"
            type="datetime-local"
            value={toLocalInputValue(payload.starts_at)}
            onChange={(e) => updatePayload({ starts_at: fromLocalInputValue(e.target.value) })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="banner-ends-at">Ends At</Label>
          <Input
            id="banner-ends-at"
            type="datetime-local"
            value={toLocalInputValue(payload.ends_at)}
            onChange={(e) => updatePayload({ ends_at: fromLocalInputValue(e.target.value) })}
          />
        </div>
      </div>
    </div>
  );
}
