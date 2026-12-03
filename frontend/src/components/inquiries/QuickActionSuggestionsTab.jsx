import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Check, Search, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  MAX_SUGGESTED_PROPERTIES,
  loadInquirySuggestions,
  saveInquirySuggestions,
} from './inquiryAutoFillHelper';

export default function QuickActionSuggestionsTab({
  inquiry = null,
  properties = [],
  onSendReply,
  sendingReply = false,
  onSelectionCountChange,
}) {
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [savedShortlist, setSavedShortlist] = useState([]);

  useEffect(() => {
    setQuery('');
    const existing = loadInquirySuggestions(inquiry?.id);
    setSavedShortlist(existing);
    setSelectedIds(existing.map((p) => String(p.id)));
  }, [inquiry?.id]);

  useEffect(() => {
    onSelectionCountChange?.(selectedIds.length);
  }, [selectedIds.length, onSelectionCountChange]);

  const filteredProperties = useMemo(() => {
    const q = query.trim().toLowerCase();
    return properties.filter((prop) => {
      if (!q) return true;
      return (
        String(prop.title || '').toLowerCase().includes(q) ||
        String(prop.location || '').toLowerCase().includes(q) ||
        String(prop.propertyType || '').toLowerCase().includes(q) ||
        String(prop.price || '').toLowerCase().includes(q)
      );
    });
  }, [properties, query]);

  const selectedObjects = useMemo(
    () =>
      selectedIds
        .map((id) => properties.find((p) => String(p.id) === String(id)) || savedShortlist.find((p) => String(p.id) === String(id)))
        .filter(Boolean)
        .slice(0, MAX_SUGGESTED_PROPERTIES),
    [selectedIds, properties, savedShortlist]
  );

  const atLimit = selectedIds.length >= MAX_SUGGESTED_PROPERTIES;

  const toggleSelection = (prop) => {
    const id = String(prop.id);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_SUGGESTED_PROPERTIES) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleRemoveFromShortlist = (id) => {
    const nextIds = selectedIds.filter((item) => String(item) !== String(id));
    setSelectedIds(nextIds);
    const nextShortlist = savedShortlist.filter((item) => String(item.id) !== String(id));
    setSavedShortlist(nextShortlist);
    if (inquiry?.id) {
      saveInquirySuggestions(inquiry.id, nextShortlist);
    }
  };

  const handleSendSuggestions = async () => {
    if (selectedObjects.length === 0 || !inquiry) return;

    const saved = saveInquirySuggestions(inquiry.id, selectedObjects);
    setSavedShortlist(saved);

    const cardAttachments = saved.map((item) => ({
      type: 'property_card',
      id: item.id,
      title: item.title,
      price: item.price,
      location: item.location,
      image: item.image,
      propertyType: item.propertyType,
      bedrooms: item.bedrooms,
      bathrooms: item.bathrooms,
      area: item.area,
    }));

    const introText =
      saved.length === 1
        ? `Here is 1 suggested property that matches your preferences: ${saved[0].title}.`
        : `Here are ${saved.length} suggested properties that match your preferences:`;

    if (onSendReply) {
      await onSendReply(introText, cardAttachments);
    }
    toast.success(`Sent ${saved.length} property suggestion${saved.length > 1 ? 's' : ''} to chat.`);
  };

  return (
    <div className="flex flex-col gap-3" data-testid="quick-action-suggestions-tab">
      {/* Selection Header & Counter */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Property Suggestions
        </p>
        <Badge
          variant={atLimit ? 'default' : 'outline'}
          className="text-xs tabular-nums"
        >
          {selectedIds.length}/{MAX_SUGGESTED_PROPERTIES} selected
        </Badge>
      </div>

      {/* Saved Shortlist Chips */}
      {selectedObjects.length > 0 && (
        <div className="rounded-xl border border-outline bg-background p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-on-surface">
              Selected Shortlist
            </span>
            {atLimit && (
              <span className="text-xs font-medium text-primary">
                Max {MAX_SUGGESTED_PROPERTIES} reached
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            {selectedObjects.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-outline bg-surface px-2.5 py-1.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-on-surface truncate">{item.title}</p>
                  <p className="text-primary font-medium tabular-nums">{item.price}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleRemoveFromShortlist(item.id)}
                  aria-label={`Remove ${item.title}`}
                  className="shrink-0"
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleSendSuggestions}
            disabled={sendingReply || selectedObjects.length === 0}
            className="w-full min-h-10"
          >
            <Send data-icon="inline-start" />
            <span>
              {sendingReply
                ? 'Sending...'
                : `Send ${selectedObjects.length} to Chat`}
            </span>
          </Button>
        </div>
      )}

      {/* Search Input */}
      <div className="relative">
        <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search city, title, or type..."
          aria-label="Search properties to suggest"
          className="pl-9 h-10 text-xs"
        />
      </div>

      {/* Searchable Selectable Property Cards */}
      <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5 custom-scrollbar">
        {filteredProperties.length === 0 ? (
          <p className="text-xs text-on-surface-variant text-center py-4">
            No matching listings found.
          </p>
        ) : (
          filteredProperties.slice(0, 12).map((prop) => {
            const isSelected = selectedIds.includes(String(prop.id));
            const isDisabled = !isSelected && atLimit;
            const isCurrentListing = String(prop.id) === String(inquiry?.property_id);

            return (
              <Button
                key={prop.id}
                type="button"
                variant="outline"
                disabled={isDisabled}
                onClick={() => toggleSelection(prop)}
                aria-pressed={isSelected}
                className={`w-full h-auto text-left normal-case tracking-normal font-normal whitespace-normal rounded-xl border p-2.5 flex items-start justify-start gap-2.5 transition-colors ${
                  isSelected
                    ? 'border-primary bg-tertiary-container/40 hover:bg-tertiary-container/50'
                    : isDisabled
                    ? 'border-outline bg-surface-variant/40 opacity-50'
                    : 'border-outline bg-surface hover:border-primary/60'
                }`}
              >
                {prop.image ? (
                  <img
                    src={prop.image}
                    alt={prop.title}
                    className="size-12 rounded-lg object-cover shrink-0 bg-surface-variant"
                  />
                ) : (
                  <div className="size-12 rounded-lg bg-surface-variant flex items-center justify-center shrink-0">
                    <Building2 className="size-5 text-primary/60" />
                  </div>
                )}

                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <div className="flex items-start justify-between gap-1.5">
                    <p className="text-xs font-semibold text-on-surface line-clamp-1">
                      {prop.title}
                    </p>
                    <span
                      className={`size-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? 'bg-primary border-primary text-white'
                          : 'border-outline bg-surface'
                      }`}
                      aria-hidden="true"
                    >
                      {isSelected && <Check className="size-3" />}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-primary tabular-nums">{prop.price}</p>
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs text-on-surface-variant truncate">{prop.location}</p>
                    {isCurrentListing && (
                      <Badge variant="outline" className="text-xs shrink-0">
                        Current
                      </Badge>
                    )}
                  </div>
                </div>
              </Button>
            );
          })
        )}
      </div>
    </div>
  );
}
