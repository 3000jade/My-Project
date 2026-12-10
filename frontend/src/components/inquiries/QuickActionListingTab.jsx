import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  Car,
  Eye,
  LandPlot,
  MapPin,
  Maximize2,
  Sofa,
  UserCheck,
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
import { propertyService } from '@/services/propertyService';
import { normalizePropertyRecord } from './inquiryAutoFillHelper';

export default function QuickActionListingTab({
  inquiry = null,
  property = null,
  propertyLinkTo = null,
  hasProperty = true,
  embedded = false,
}) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [hydratedProperty, setHydratedProperty] = useState(null);

  const propId = property?.id || inquiry?.property_id || null;
  const needsHydration = Boolean(
    summaryOpen && propId && !property?.description && property?.bedrooms == null && property?.area == null
  );

  useEffect(() => {
    if (!needsHydration) return;
    let active = true;
    propertyService
      .getPropertyById?.(propId)
      .then((res) => {
        if (!active || !res) return;
        setHydratedProperty(normalizePropertyRecord(res?.data || res));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [needsHydration, propId]);

  if (!inquiry) return null;

  const detail = hydratedProperty && String(hydratedProperty.id) === String(propId)
    ? { ...property, ...hydratedProperty }
    : property;

  const title = hasProperty
    ? detail?.title || inquiry.property_title || 'Property Inquiry'
    : 'No property selected';
  const price = hasProperty
    ? detail?.price || inquiry.property_price || 'Price upon request'
    : 'Link a property or suggest one to view details.';
  const location =
    detail?.location || inquiry.property_location || inquiry.location || 'Metro Manila';
  const status = detail?.status || 'Available';
  const propertyType = detail?.propertyType || 'Residential';
  const image = hasProperty ? detail?.image || '' : '';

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
        <DialogContent className="w-full max-w-xl bg-surface border border-outline text-on-surface rounded-xl shadow-lg p-0 overflow-hidden flex flex-col max-h-[85vh]">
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

            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <span className="text-xl font-bold text-primary tabular-nums block">{price}</span>
                {detail?.associationFee && (
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    +{detail.associationFee} / {detail.associationFeeFrequency || 'Monthly'} HOA
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {detail?.transactionType && (
                  <Badge variant="outline" className="text-xs">
                    {detail.transactionType}
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs">
                  {propertyType}
                </Badge>
                <Badge variant="secondary" className="text-xs font-semibold">
                  {status}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-outline bg-background p-3.5 text-sm">
              <div className="flex items-center gap-2 tabular-nums">
                <BedDouble className="size-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs text-on-surface-variant block">Bedrooms</span>
                  <span className="font-semibold text-on-surface">
                    {detail?.bedrooms != null ? detail.bedrooms : '—'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <Bath className="size-4 text-primary shrink-0" />
                <div>
                  <span className="text-xs text-on-surface-variant block">Bathrooms</span>
                  <span className="font-semibold text-on-surface">
                    {detail?.bathrooms != null ? detail.bathrooms : '—'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <Maximize2 className="size-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs text-on-surface-variant block">Floor Area</span>
                  <span className="font-semibold text-on-surface truncate block">
                    {detail?.area || '—'}
                  </span>
                </div>
              </div>
              {detail?.lotArea && (
                <div className="flex items-center gap-2 tabular-nums">
                  <LandPlot className="size-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs text-on-surface-variant block">Lot Area</span>
                    <span className="font-semibold text-on-surface truncate block">
                      {detail.lotArea}
                    </span>
                  </div>
                </div>
              )}
              {detail?.parking != null && (
                <div className="flex items-center gap-2 tabular-nums">
                  <Car className="size-4 text-primary shrink-0" />
                  <div>
                    <span className="text-xs text-on-surface-variant block">Parking</span>
                    <span className="font-semibold text-on-surface">
                      {detail.parking} {Number(detail.parking) === 1 ? 'slot' : 'slots'}
                    </span>
                  </div>
                </div>
              )}
              {detail?.furnishing && (
                <div className="flex items-center gap-2">
                  <Sofa className="size-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs text-on-surface-variant block">Furnishing</span>
                    <span className="font-semibold text-on-surface truncate block">
                      {detail.furnishing}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {(detail?.listingCode || detail?.developerName || detail?.agentName || detail?.propertyCondition) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-outline bg-surface p-3.5 text-xs">
                {detail?.listingCode && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">Listing ID</span>
                    <span className="font-semibold text-on-surface tabular-nums truncate">{detail.listingCode}</span>
                  </div>
                )}
                {detail?.developerName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">Developer</span>
                    <span className="font-semibold text-on-surface truncate">{detail.developerName}</span>
                  </div>
                )}
                {detail?.agentName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant inline-flex items-center gap-1">
                      <UserCheck className="size-3.5 text-primary shrink-0" />
                      <span>Assigned Agent</span>
                    </span>
                    <span className="font-semibold text-on-surface truncate">{detail.agentName}</span>
                  </div>
                )}
                {detail?.propertyCondition && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-variant">Condition</span>
                    <span className="font-semibold text-on-surface truncate">{detail.propertyCondition}</span>
                  </div>
                )}
              </div>
            )}

            {detail?.description && (
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Overview
                </span>
                <p className="text-xs text-on-surface leading-relaxed line-clamp-4">
                  {detail.description}
                </p>
              </div>
            )}

            {Array.isArray(detail?.features) && detail.features.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Key Features
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detail.features.slice(0, 6).map((feat) => (
                    <Badge key={feat} variant="outline" className="text-xs font-normal">
                      {feat}
                    </Badge>
                  ))}
                  {detail.features.length > 6 && (
                    <Badge variant="secondary" className="text-xs font-medium">
                      +{detail.features.length - 6} more
                    </Badge>
                  )}
                </div>
              </div>
            )}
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
