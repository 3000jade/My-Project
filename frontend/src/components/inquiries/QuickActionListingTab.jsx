import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  Eye,
  MapPin,
  Maximize2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function QuickActionListingTab({
  inquiry = null,
  property = null,
  propertyLinkTo = null,
  hasProperty = true,
  embedded = false,
}) {
  const [summaryOpen, setSummaryOpen] = useState(false);

  if (!inquiry) return null;

  const title = hasProperty
    ? property?.title || inquiry.property_title || 'Property Inquiry'
    : 'No property selected';
  const price = hasProperty
    ? property?.price || inquiry.property_price || 'Price upon request'
    : 'Link a property or suggest one to view details.';
  const location =
    property?.location || inquiry.property_location || inquiry.location || 'Metro Manila';
  const status = property?.status || 'Available';
  const propertyType = property?.propertyType || 'Residential';
  const image = hasProperty ? property?.image || '' : '';

  return (
    <div className="flex flex-col gap-3" data-testid="quick-action-listing-tab">
      {/* Active Property Listing Card */}
      <div
        role={hasProperty ? 'button' : undefined}
        tabIndex={hasProperty ? 0 : undefined}
        onClick={hasProperty ? () => setSummaryOpen(true) : undefined}
        onKeyDown={
          hasProperty
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSummaryOpen(true);
                }
              }
            : undefined
        }
        className={`${
          embedded
            ? 'rounded-lg border border-outline/80 bg-surface overflow-hidden flex flex-col'
            : 'rounded-xl border border-outline bg-surface overflow-hidden flex flex-col'
        } ${
          hasProperty
            ? 'cursor-pointer hover:border-primary/50 hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30'
            : ''
        }`}
      >
        {image ? (
          <img
            src={image}
            alt={title}
            className="w-full h-32 object-cover bg-surface-variant"
          />
        ) : (
          <div className="w-full h-24 bg-surface-variant flex items-center justify-center">
            <Building2 className="size-8 text-primary/60" />
          </div>
        )}

        <div className="p-3 flex flex-col gap-2">
          {hasProperty && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Badge variant="outline" className="text-xs font-medium">
                {propertyType}
              </Badge>
              <Badge variant="secondary" className="text-xs font-semibold">
                {status}
              </Badge>
            </div>
          )}

          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-on-surface leading-snug line-clamp-2">
              {title}
            </p>
            <p
              className={
                hasProperty
                  ? 'text-sm font-bold text-primary tabular-nums'
                  : 'text-xs text-on-surface-variant'
              }
            >
              {price}
            </p>
            {hasProperty && (
              <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
                <MapPin className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{location}</span>
              </p>
            )}
          </div>

          {hasProperty &&
            (property?.bedrooms != null || property?.bathrooms != null || property?.area) && (
            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-outline text-xs text-on-surface-variant">
              <div className="flex items-center gap-1 tabular-nums">
                <BedDouble className="size-3.5 shrink-0 text-primary" />
                <span>{property?.bedrooms != null ? `${property.bedrooms} BR` : '—'}</span>
              </div>
              <div className="flex items-center gap-1 tabular-nums">
                <Bath className="size-3.5 shrink-0 text-primary" />
                <span>{property?.bathrooms != null ? `${property.bathrooms} BA` : '—'}</span>
              </div>
              <div className="flex items-center gap-1 tabular-nums truncate">
                <Maximize2 className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{property?.area || '—'}</span>
              </div>
            </div>
          )}

          <div
            className="flex flex-col gap-2 pt-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasProperty}
              onClick={() => setSummaryOpen(true)}
              className="w-full min-h-10"
            >
              <Eye data-icon="inline-start" />
              <span>Property Summary</span>
            </Button>

            {propertyLinkTo && (
              hasProperty ? (
                <Button asChild variant="ghost" size="sm" className="w-full min-h-10">
                  <Link to={propertyLinkTo}>
                    <span>View Full Listing</span>
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              ) : (
                <Button type="button" variant="ghost" size="sm" disabled className="w-full min-h-10">
                  <span>View Full Listing</span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Property Summary Modal */}
      <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
        <DialogContent className="w-full max-w-xl bg-surface border border-outline text-on-surface rounded-2xl shadow-2xl p-0 overflow-hidden flex flex-col max-h-[85vh]">
          <DialogHeader className="px-6 py-4 border-b border-outline bg-background space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-teal-100 text-primary flex items-center justify-center shrink-0">
                <Building2 className="size-4" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-on-surface truncate">
                  {title}
                </DialogTitle>
                <DialogDescription className="text-xs text-on-surface-variant flex items-center gap-1">
                  <MapPin className="size-3 text-primary shrink-0" />
                  <span className="truncate">{location}</span>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div data-lenis-prevent="true" className="p-6 overflow-y-auto flex-1 flex flex-col gap-4">
            {image ? (
              <img
                src={image}
                alt={title}
                className="w-full h-56 object-cover rounded-xl border border-outline bg-surface-variant"
              />
            ) : (
              <div className="w-full h-44 rounded-xl border border-outline bg-surface-variant flex items-center justify-center">
                <Building2 className="size-10 text-primary/60" />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xl font-bold text-primary tabular-nums">{price}</span>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {propertyType}
                </Badge>
                <Badge variant="secondary" className="text-xs font-semibold">
                  {status}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-outline bg-background p-3.5 text-sm">
              <div className="flex items-center gap-2 tabular-nums">
                <BedDouble className="size-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs text-on-surface-variant block">Bedrooms</span>
                  <span className="font-semibold text-on-surface">
                    {property?.bedrooms != null ? property.bedrooms : '—'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <Bath className="size-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs text-on-surface-variant block">Bathrooms</span>
                  <span className="font-semibold text-on-surface">
                    {property?.bathrooms != null ? property.bathrooms : '—'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <Maximize2 className="size-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs text-on-surface-variant block">Area</span>
                  <span className="font-semibold text-on-surface truncate block">
                    {property?.area || '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-outline bg-background flex items-center justify-end gap-2 sm:space-x-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSummaryOpen(false)}
              className="min-h-11"
            >
              Close
            </Button>
            {propertyLinkTo && (
              <Button asChild className="min-h-11">
                <Link to={propertyLinkTo}>
                  <span>View Full Listing</span>
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
