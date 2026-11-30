import React, { useState } from 'react';
import {
  Palette,
  Type,
  Sliders,
  Plus,
  Sparkles,
  HelpCircle,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import BannerControlsPanel from '@/components/cms/BannerControlsPanel';
import {
  CMS_COLOR_PRESETS,
  CMS_FONT_OPTIONS,
  resolveCmsElementStyle,
} from '@/components/cms/cmsStyleUtils';

const FONT_SIZE_OPTIONS = [
  { value: 'sm', label: 'Small' },
  { value: 'base', label: 'Medium' },
  { value: 'lg', label: 'Large' },
  { value: 'xl', label: 'XL' },
];

const RADIUS_OPTIONS = [
  { value: 'sharp', label: 'Sharp' },
  { value: 'soft', label: 'Rounded' },
  { value: 'pill', label: 'Pill' },
];

const PADDING_OPTIONS = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Normal' },
  { value: 'spacious', label: 'Spacious' },
];

const SHADOW_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'elevated', label: 'Elevated' },
];

const ALIGN_OPTIONS = [
  { value: 'left', label: 'Left', icon: AlignLeft },
  { value: 'center', label: 'Center', icon: AlignCenter },
  { value: 'right', label: 'Right', icon: AlignRight },
];

export default function VisualInspectorPanel({
  items = [],
  activePage = 'home',
  selectedItemId = null,
  onSelectItem,
  onCreateBanner,
  onUpdateItem,
  onTogglePublish,
  onRequestDelete,
}) {
  const [inspectorTab, setInspectorTab] = useState('style');

  const editableItems = items.filter(
    (item) =>
      item.status !== 'ARCHIVED' &&
      (item.content_type === 'banner' || item.content_type === 'faq')
  );

  const selectedItem =
    editableItems.find((item) => item.id === selectedItemId) || editableItems[0] || null;

  const updateStyle = (stylePatch) => {
    if (!selectedItem) return;
    const currentPayload = selectedItem.payload || {};
    const currentStyle = currentPayload.style || {};
    onUpdateItem(selectedItem.id, {
      payload: {
        ...currentPayload,
        style: {
          ...currentStyle,
          ...stylePatch,
        },
      },
    });
  };

  const applyColorPreset = (preset) => {
    if (!selectedItem) return;
    const currentPayload = selectedItem.payload || {};
    onUpdateItem(selectedItem.id, {
      payload: {
        ...currentPayload,
        theme: preset.id === 'teal' || preset.id === 'slate' || preset.id === 'coral'
          ? preset.id
          : currentPayload.theme || 'teal',
        style: {
          ...(currentPayload.style || {}),
          backgroundColor: preset.bg,
          textColor: preset.text,
          buttonColor: preset.accent,
        },
      },
    });
  };

  const resolvedStyle = selectedItem ? resolveCmsElementStyle(selectedItem.payload).resolved : null;

  return (
    <aside
      aria-label="Visual Inspector"
      className="w-full xl:w-96 shrink-0 rounded-xl border border-[#E2E8F0] bg-white shadow-xs flex flex-col overflow-hidden"
    >
      {/* Element Selector List */}
      <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Page Elements
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() =>
              onCreateBanner({
                content_type: 'banner',
                title: 'New Announcement Banner',
                summary: 'Highlight a promo, open house, or update.',
                payload: {
                  placement: 'top_bar',
                  target_pages: [activePage],
                  theme: 'teal',
                  cta_label: 'Explore Listings',
                  cta_url: '/properties',
                },
                status: 'DRAFT',
              })
            }
            className="h-8 px-2.5 gap-1 bg-[#0F766E] hover:bg-[#115E59] text-white text-xs"
          >
            <Plus className="size-3.5" />
            <span>Add Banner</span>
          </Button>
        </div>

        {editableItems.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No banners or FAQ items yet. Click Add Banner to create one.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-0.5">
            {editableItems.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const Icon = item.content_type === 'banner' ? Sparkles : HelpCircle;
              return (
                <Button
                  key={item.id}
                  type="button"
                  variant="outline"
                  onClick={() => onSelectItem(item.id)}
                  className={`flex h-auto items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#1E293B] font-semibold'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className="size-3.5 shrink-0 text-[#0F766E]" />
                    <span className="truncate">{item.title}</span>
                  </span>
                  <Badge variant={item.status === 'PUBLISHED' ? 'default' : 'warning'}>
                    {item.status === 'PUBLISHED' ? 'Live' : 'Draft'}
                  </Badge>
                </Button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Element Visual Controls */}
      {selectedItem && resolvedStyle && (
        <div className="p-4 flex-1 flex flex-col gap-4 overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#1E293B] truncate">
              {selectedItem.title}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={selectedItem.status === 'PUBLISHED' ? 'Unpublish item' : 'Publish item'}
                onClick={() => onTogglePublish(selectedItem)}
                className="h-8 w-8 border-[#E2E8F0] text-[#64748B]"
              >
                {selectedItem.status === 'PUBLISHED' ? (
                  <Eye className="size-3.5 text-[#0F766E]" />
                ) : (
                  <EyeOff className="size-3.5" />
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Delete selected item"
                onClick={() => onRequestDelete(selectedItem)}
                className="h-8 w-8 border-[#E2E8F0] text-red-600 hover:bg-red-50"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>

          <Tabs value={inspectorTab} onValueChange={setInspectorTab} className="w-full">
            <TabsList className="grid grid-cols-3 w-full bg-[#F1F5F9] border border-[#E2E8F0] p-1 h-auto">
              <TabsTrigger value="style" className="gap-1.5 text-xs h-8">
                <Palette className="size-3.5" />
                <span>Style</span>
              </TabsTrigger>
              <TabsTrigger value="content" className="gap-1.5 text-xs h-8">
                <Type className="size-3.5" />
                <span>Content</span>
              </TabsTrigger>
              <TabsTrigger value="layout" className="gap-1.5 text-xs h-8">
                <Sliders className="size-3.5" />
                <span>Layout</span>
              </TabsTrigger>
            </TabsList>

            {/* STYLE TAB: Colors, Font, Shape */}
            <TabsContent value="style" className="space-y-4 pt-3">
              {/* Brand Color Presets */}
              <div className="space-y-2">
                <Label className="text-xs font-medium text-[#64748B]">Color Presets</Label>
                <div className="flex flex-wrap gap-2">
                  {CMS_COLOR_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => applyColorPreset(preset)}
                      aria-label={`Apply ${preset.label} color preset`}
                      className="h-7 rounded-full border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#1E293B] hover:border-[#0F766E] gap-1.5"
                    >
                      <span
                        className="size-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: preset.bg }}
                      />
                      <span>{preset.label}</span>
                    </Button>
                  ))}
                </div>
              </div>

              {/* Custom Color Pickers */}
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="cms-bg-color" className="text-xs text-[#64748B]">
                    Background
                  </Label>
                  <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] p-1">
                    <Input
                      id="cms-bg-color"
                      type="color"
                      value={resolvedStyle.backgroundColor}
                      onChange={(e) => updateStyle({ backgroundColor: e.target.value })}
                      className="size-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-mono text-[#64748B] truncate">
                      {resolvedStyle.backgroundColor}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="cms-text-color" className="text-xs text-[#64748B]">
                    Text
                  </Label>
                  <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] p-1">
                    <Input
                      id="cms-text-color"
                      type="color"
                      value={resolvedStyle.textColor}
                      onChange={(e) => updateStyle({ textColor: e.target.value })}
                      className="size-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-mono text-[#64748B] truncate">
                      {resolvedStyle.textColor}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="cms-btn-color" className="text-xs text-[#64748B]">
                    Button Color
                  </Label>
                  <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] p-1">
                    <Input
                      id="cms-btn-color"
                      type="color"
                      value={resolvedStyle.buttonColor}
                      onChange={(e) => updateStyle({ buttonColor: e.target.value })}
                      className="size-6 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-mono text-[#64748B] truncate">
                      {resolvedStyle.buttonColor}
                    </span>
                  </div>
                </div>
              </div>

              {/* Font Family */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#64748B]">Font Family</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  {CMS_FONT_OPTIONS.map((font) => {
                    const active = resolvedStyle.fontFamily === font.value;
                    return (
                      <Button
                        key={font.value}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => updateStyle({ fontFamily: font.value })}
                        style={{ fontFamily: font.fontFamily }}
                        className={
                          active
                            ? 'h-8 text-xs bg-[#0F766E] hover:bg-[#115E59] text-white justify-start'
                            : 'h-8 text-xs border-[#E2E8F0] text-[#1E293B] justify-start'
                        }
                      >
                        {font.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size & Alignment */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#64748B]">Text Size</Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {FONT_SIZE_OPTIONS.map((opt) => {
                    const active = resolvedStyle.fontSize === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => updateStyle({ fontSize: opt.value })}
                        className={
                          active
                            ? 'h-8 text-xs bg-[#0F766E] hover:bg-[#115E59] text-white'
                            : 'h-8 text-xs border-[#E2E8F0] text-[#1E293B]'
                        }
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#64748B]">Alignment</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {ALIGN_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = resolvedStyle.alignment === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => updateStyle({ alignment: opt.value })}
                        className={
                          active
                            ? 'h-8 text-xs gap-1 bg-[#0F766E] hover:bg-[#115E59] text-white'
                            : 'h-8 text-xs gap-1 border-[#E2E8F0] text-[#1E293B]'
                        }
                      >
                        <Icon className="size-3.5" />
                        <span>{opt.label}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Shape: Corner Radius */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#64748B]">Shape (Corners)</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {RADIUS_OPTIONS.map((opt) => {
                    const active = resolvedStyle.borderRadius === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => updateStyle({ borderRadius: opt.value })}
                        className={
                          active
                            ? 'h-8 text-xs bg-[#0F766E] hover:bg-[#115E59] text-white'
                            : 'h-8 text-xs border-[#E2E8F0] text-[#1E293B]'
                        }
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Spacing & Shadow */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-[#64748B]">Spacing</Label>
                  <div className="flex flex-col gap-1">
                    {PADDING_OPTIONS.map((opt) => {
                      const active = resolvedStyle.padding === opt.value;
                      return (
                        <Button
                          key={opt.value}
                          type="button"
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          onClick={() => updateStyle({ padding: opt.value })}
                          className={
                            active
                              ? 'h-7 text-xs bg-[#0F766E] hover:bg-[#115E59] text-white'
                              : 'h-7 text-xs border-[#E2E8F0] text-[#1E293B]'
                          }
                        >
                          {opt.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-[#64748B]">Shadow</Label>
                  <div className="flex flex-col gap-1">
                    {SHADOW_OPTIONS.map((opt) => {
                      const active = resolvedStyle.shadow === opt.value;
                      return (
                        <Button
                          key={opt.value}
                          type="button"
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          onClick={() => updateStyle({ shadow: opt.value })}
                          className={
                            active
                              ? 'h-7 text-xs bg-[#0F766E] hover:bg-[#115E59] text-white'
                              : 'h-7 text-xs border-[#E2E8F0] text-[#1E293B]'
                          }
                        >
                          {opt.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* CONTENT TAB: Headline, Summary/Body */}
            <TabsContent value="content" className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="cms-visual-title" className="text-xs font-medium text-[#64748B]">
                  Headline
                </Label>
                <Input
                  id="cms-visual-title"
                  value={selectedItem.title || ''}
                  onChange={(e) => onUpdateItem(selectedItem.id, { title: e.target.value })}
                  className="h-9 text-sm bg-white border-[#E2E8F0]"
                />
              </div>

              {selectedItem.content_type === 'banner' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="cms-visual-summary" className="text-xs font-medium text-[#64748B]">
                    Short Description
                  </Label>
                  <Textarea
                    id="cms-visual-summary"
                    rows={3}
                    value={selectedItem.summary || ''}
                    onChange={(e) => onUpdateItem(selectedItem.id, { summary: e.target.value })}
                    className="text-sm bg-white border-[#E2E8F0]"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="cms-visual-body" className="text-xs font-medium text-[#64748B]">
                    Answer
                  </Label>
                  <Textarea
                    id="cms-visual-body"
                    rows={4}
                    value={selectedItem.body || ''}
                    onChange={(e) => onUpdateItem(selectedItem.id, { body: e.target.value })}
                    className="text-sm bg-white border-[#E2E8F0]"
                  />
                </div>
              )}
            </TabsContent>

            {/* LAYOUT / PLACEMENT TAB */}
            <TabsContent value="layout" className="pt-3">
              {selectedItem.content_type === 'banner' ? (
                <BannerControlsPanel
                  banner={selectedItem}
                  onChange={(patch) => onUpdateItem(selectedItem.id, patch)}
                />
              ) : (
                <p className="text-xs text-[#64748B]">
                  FAQs appear automatically in the Homepage FAQ section. Switch to Content List to reorder items.
                </p>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </aside>
  );
}
