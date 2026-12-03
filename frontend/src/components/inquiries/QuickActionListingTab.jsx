import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  User,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function QuickActionListingTab({
  inquiry = null,
  property = null,
  propertyLinkTo = null,
}) {
  if (!inquiry) return null;

  const title = property?.title || inquiry.property_title || 'Property Inquiry';
  const price = property?.price || inquiry.property_price || 'Price upon request';
  const location =
    property?.location || inquiry.property_location || inquiry.location || 'Metro Manila';
  const status = property?.status || 'Available';
  const propertyType = property?.propertyType || 'Residential';
  const image = property?.image || '';

  return (
    <div className="flex flex-col gap-3" data-testid="quick-action-listing-tab">
      {/* Active Property Listing Card */}
      <div className="rounded-xl border border-outline bg-surface overflow-hidden flex flex-col">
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
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Badge variant="outline" className="text-xs font-medium">
              {propertyType}
            </Badge>
            <Badge variant="secondary" className="text-xs font-semibold">
              {status}
            </Badge>
          </div>

          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-on-surface leading-snug line-clamp-2">
              {title}
            </p>
            <p className="text-sm font-bold text-primary tabular-nums">{price}</p>
            <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{location}</span>
            </p>
          </div>

          {(property?.bedrooms != null || property?.bathrooms != null || property?.area) && (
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

          {propertyLinkTo && (
            <Button asChild variant="outline" size="sm" className="w-full min-h-10 mt-1">
              <Link to={propertyLinkTo}>
                <span>View Full Listing</span>
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Client Contact Snapshot */}
      <div className="rounded-xl border border-outline bg-background p-3 flex flex-col gap-2 text-xs">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Client Contact
        </p>
        <div className="flex items-center gap-2 text-on-surface-variant">
          <Mail className="size-3.5 shrink-0 text-primary" />
          <span className="truncate">{inquiry.client_email || 'No email provided'}</span>
        </div>
        <div className="flex items-center gap-2 text-on-surface-variant tabular-nums">
          <Phone className="size-3.5 shrink-0 text-primary" />
          <span className="truncate">{inquiry.client_phone || 'No phone provided'}</span>
        </div>
        {inquiry.agent_name && (
          <div className="flex items-center gap-2 text-on-surface-variant">
            <User className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">Assigned: {inquiry.agent_name}</span>
          </div>
        )}
      </div>
    </div>
  );
}
