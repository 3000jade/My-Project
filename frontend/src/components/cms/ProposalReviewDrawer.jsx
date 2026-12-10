import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

const FIELD_LABELS = {
  title: 'Listing Title',
  price: 'Valuation Price',
  address: 'Street Address',
  city: 'City',
  state_or_province: 'Province / State',
  barangay: 'Barangay',
  subdivision_name: 'Subdivision',
  building_name: 'Building Name',
  property_type: 'Property Type',
  property_sub_type: 'Property Sub-Type',
  transaction_type: 'Transaction Type',
  property_condition: 'Property Condition',
  standard_status: 'Publication Status',
  bedrooms_total: 'Bedrooms',
  bathrooms_total_integer: 'Bathrooms',
  living_area: 'Floor Area',
  lot_size_area: 'Lot Area',
  parking_total: 'Parking Slots',
  furnishing: 'Furnishing',
  association_fee: 'HOA / Association Fee',
  association_fee_frequency: 'HOA Frequency',
  developer_name: 'Developer',
  public_remarks: 'Public Remarks / Description',
  description: 'Description',
  features: 'Features & Amenities',
};

const ORIGINAL_KEY_FALLBACKS = {
  bedrooms_total: ['bedrooms_total', 'bedroomsTotal', 'bedrooms', 'beds'],
  bathrooms_total_integer: ['bathrooms_total_integer', 'bathroomsTotalInteger', 'bathrooms', 'baths'],
  living_area: ['living_area', 'livingArea', 'sqft', 'sqm'],
  lot_size_area: ['lot_size_area', 'lotSizeArea'],
  parking_total: ['parking_total', 'parkingTotal', 'parking'],
  public_remarks: ['public_remarks', 'publicRemarks', 'description'],
  property_condition: ['property_condition', 'propertyCondition'],
  standard_status: ['standard_status', 'standardStatus'],
  association_fee: ['association_fee', 'associationFee'],
  developer_name: ['developer_name', 'developerName'],
  price: ['price', 'price_raw'],
};

function humanizeKey(key) {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return String(key)
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getOriginalValue(original, key) {
  const candidates = ORIGINAL_KEY_FALLBACKS[key] || [key];
  for (const k of candidates) {
    if (original[k] !== undefined && original[k] !== null && original[k] !== '') {
      return original[k];
    }
    if (original.specs && original.specs[k] !== undefined && original.specs[k] !== null) {
      return original.specs[k];
    }
    if (original.location && original.location[k] !== undefined && original.location[k] !== null) {
      return original.location[k];
    }
  }
  return original[key];
}

function formatFieldValue(key, value) {
  if (value === undefined || value === null || value === '') return '—';
  if (key === 'price' || key === 'association_fee') {
    const num = Number(String(value).replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(num)) return `₱${num.toLocaleString()}`;
  }
  if (key === 'living_area' || key === 'lot_size_area') {
    const num = Number(value);
    if (!Number.isNaN(num)) return `${num.toLocaleString()} m²`;
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return 'Updated';
    }
  }
  return String(value);
}

export default function ProposalReviewDrawer({
  isOpen,
  onClose,
  proposal,
  onApprove,
  onReject,
  isProcessing = false,
}) {
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectPrompt, setShowRejectPrompt] = useState(false);
  const [validationError, setValidationError] = useState('');

  const original = useMemo(() => proposal?.original_snapshot || {}, [proposal]);
  const proposed = useMemo(() => proposal?.proposed_changes || {}, [proposal]);
  const agent = proposal?.agent || {};

  const changeItems = useMemo(() => {
    const entries = Object.entries(proposed).filter(
      ([key, val]) => val !== undefined && key !== 'custom_reso_attributes'
    );
    return entries.map(([key, nextVal]) => {
      const prevVal = getOriginalValue(original, key);
      const changed = JSON.stringify(prevVal ?? null) !== JSON.stringify(nextVal ?? null);
      return {
        key,
        label: humanizeKey(key),
        before: formatFieldValue(key, prevVal),
        after: formatFieldValue(key, nextVal),
        changed,
        isLongText: key === 'public_remarks' || key === 'description' || String(nextVal || '').length > 90,
      };
    });
  }, [original, proposed]);

  if (!proposal) return null;

  const modifiedCount = changeItems.filter((c) => c.changed).length || changeItems.length;
  const targetTitle = original.title || proposal.property?.title || 'Listing';

  const handleApprove = async () => {
    setValidationError('');
    try {
      await onApprove(proposal.id, reviewNotes);
      setReviewNotes('');
      setShowRejectPrompt(false);
      onClose();
    } catch (err) {
      setValidationError(err?.message || 'Failed to approve proposal.');
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      setValidationError('Please provide a specific reason for declining the proposal.');
      return;
    }
    setValidationError('');
    try {
      await onReject(proposal.id, rejectionReason.trim());
      setRejectionReason('');
      setShowRejectPrompt(false);
      onClose();
    } catch (err) {
      setValidationError(err?.message || 'Failed to decline proposal.');
    }
  };

  return (
    <Drawer open={isOpen} onOpenChange={(open) => { if (!open && onClose) onClose(); }}>
      <DrawerContent
        side="right"
        className="w-full sm:max-w-2xl p-0 flex flex-col h-full bg-surface border-l border-outline"
        data-testid="broker-drawer"
      >
        {/* Header */}
        <DrawerHeader className="p-6 border-b border-outline flex flex-col justify-start bg-background">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning" className="gap-1.5">
              <Clock className="size-3" />
              <span>Pending Broker Review</span>
            </Badge>
            <Badge variant="outline" className="tabular-nums">
              {modifiedCount} {modifiedCount === 1 ? 'change' : 'changes'}
            </Badge>
            <span className="text-xs text-on-surface-variant tabular-nums">
              ID: {proposal.id ? String(proposal.id).slice(0, 8) : 'REQ'}
            </span>
          </div>
          <DrawerTitle className="text-lg font-bold text-on-surface mt-1.5">
            Review Agent Changes
          </DrawerTitle>
          <DrawerDescription className="text-xs text-on-surface-variant mt-0.5">
            Property: <span className="font-semibold text-on-surface">{targetTitle}</span>
          </DrawerDescription>
        </DrawerHeader>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar" data-lenis-prevent="true">
          {validationError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Proposing Agent Card */}
          <div className="p-4 rounded-xl bg-surface border border-outline space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant block">
              Submitted By
            </span>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="size-8 rounded-full bg-tertiary-container text-primary flex items-center justify-center font-bold text-xs shrink-0">
                  {agent.full_name ? agent.full_name.slice(0, 2).toUpperCase() : 'AG'}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface truncate">
                    {agent.full_name || 'Assigned Agent'}
                  </p>
                  <p className="text-xs text-on-surface-variant truncate">
                    {agent.email || ''}
                  </p>
                </div>
              </div>
              <span className="text-xs text-on-surface-variant tabular-nums shrink-0">
                {new Date(proposal.created_at || Date.now()).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            {proposal.agent_notes && (
              <div className="mt-2 pt-2 border-t border-outline text-xs text-on-surface">
                <span className="font-semibold">Agent Note: </span>
                <span className="text-on-surface-variant">{proposal.agent_notes}</span>
              </div>
            )}
          </div>

          {/* Summary of Changes */}
          <div className="space-y-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface block">
              Summary of Changes
            </span>

            {changeItems.length === 0 ? (
              <div className="p-4 rounded-xl border border-outline bg-background text-xs text-on-surface-variant">
                No field changes were attached to this request.
              </div>
            ) : (
              <div className="space-y-2.5">
                {changeItems.map((item) => (
                  <div
                    key={item.key}
                    className={`p-3.5 rounded-xl border text-xs transition-colors ${
                      item.changed
                        ? 'bg-amber-50/40 border-amber-200'
                        : 'bg-surface border-outline'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-semibold text-on-surface uppercase tracking-wider text-xs">
                        {item.label}
                      </span>
                      {item.changed && (
                        <Badge variant="terracotta" className="text-xs px-2 py-0">
                          Modified
                        </Badge>
                      )}
                    </div>

                    {item.isLongText ? (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-lg bg-background border border-outline text-on-surface-variant whitespace-pre-line leading-relaxed">
                          <span className="block text-xs font-semibold uppercase tracking-wider mb-1">
                            Current Live
                          </span>
                          {item.before}
                        </div>
                        <div className="p-2.5 rounded-lg bg-surface border border-primary/30 text-on-surface whitespace-pre-line leading-relaxed">
                          <span className="block text-xs font-semibold uppercase tracking-wider text-primary mb-1">
                            Proposed
                          </span>
                          {item.after}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div className="min-w-0">
                          <span className="block text-xs text-on-surface-variant">Current Live</span>
                          <p className="font-medium text-on-surface-variant line-through truncate mt-0.5 tabular-nums">
                            {item.before}
                          </p>
                        </div>
                        <ArrowRight className="size-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <span className="block text-xs text-primary font-medium">Proposed</span>
                          <p className="font-semibold text-on-surface truncate mt-0.5 tabular-nums">
                            {item.after}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Broker Review Feedback Form */}
          <div className="p-4 rounded-xl bg-background border border-outline space-y-2.5">
            <label
              htmlFor="broker-proposal-review-input"
              className="text-xs font-semibold uppercase tracking-wider text-on-surface block"
            >
              {showRejectPrompt ? 'Rejection Reason (Required)' : 'Broker Review Notes (Optional)'}
            </label>

            {showRejectPrompt ? (
              <Textarea
                id="broker-proposal-review-input"
                required
                rows={3}
                placeholder="Explain why these changes are declined..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="bg-surface border-red-300 text-xs focus-visible:ring-red-500/20"
              />
            ) : (
              <Textarea
                id="broker-proposal-review-input"
                rows={2}
                placeholder="Optional internal confirmation remarks..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                className="bg-surface border-outline text-xs"
              />
            )}
          </div>
        </div>

        {/* Footer Decision Actions */}
        <DrawerFooter className="p-5 border-t border-outline bg-surface flex flex-row items-center justify-between gap-3 shrink-0">
          {showRejectPrompt ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={isProcessing}
                onClick={() => setShowRejectPrompt(false)}
                className="min-h-11 px-4"
              >
                Back to Review
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isProcessing}
                onClick={handleReject}
                className="min-h-11 px-5 gap-1.5"
              >
                {isProcessing && <Loader2 className="size-4 motion-safe:animate-spin" />}
                <span>Confirm Rejection</span>
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={isProcessing}
                onClick={() => setShowRejectPrompt(true)}
                className="min-h-11 px-4 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                Decline Changes
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isProcessing}
                  onClick={onClose}
                  className="min-h-11 px-4"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleApprove}
                  className="min-h-11 px-5 gap-1.5"
                >
                  {isProcessing ? (
                    <Loader2 className="size-4 motion-safe:animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}
                  <span>Approve &amp; Publish</span>
                </Button>
              </div>
            </>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
