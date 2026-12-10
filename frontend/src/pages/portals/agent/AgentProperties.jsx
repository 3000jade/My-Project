import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2, CheckCircle2, Plus, RotateCw, MapPin, Maximize2, Bed, Bath, MoreVertical,
  Search, X, SlidersHorizontal, AlertCircle,
  List, LayoutGrid, Map as MapIcon, Clock, Check, XCircle, Inbox, UserCheck, Eye, Edit3, Archive, ChevronDown
} from 'lucide-react';
import { GooglePropertyMap } from '../../../components/ui/map';
import DataTable from '../../../components/dashboard/DataTable';
import PropertyFilterToolbar from '../../../components/properties/PropertyFilterToolbar';
import MarkSoldModal from '../../../components/properties/MarkSoldModal';
import AgentAssignmentActionModal from '../../../components/dashboard/AgentAssignmentActionModal';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../../../components/ui/dropdown-menu';
import propertyService, { formatPropertyDeveloperName, normalizeProperty } from '../../../services/propertyService';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../utils/cn';
import { Button, buttonVariants } from '../../../components/ui/button';
import { Badge, Card, Alert, AlertTitle, AlertDescription, Spinner, useToast, Toaster } from '../../../components/ui';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from '../../../components/ui/empty';
import { TableSkeleton, CardGridSkeleton } from '../../../components/dashboard/skeletons';
import useResponsiveColumns from '../../../hooks/useResponsiveColumns';

function formatPhilippineRelativeTime(dateStr) {
  if (!dateStr) return 'Not provided';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Unavailable';

    const manilaFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    const [nowY, nowM, nowD] = manilaFmt.format(new Date()).split('-').map(Number);
    const [itemY, itemM, itemD] = manilaFmt.format(date).split('-').map(Number);

    const diffDays = Math.round(
      (Date.UTC(nowY, nowM - 1, nowD) - Date.UTC(itemY, itemM - 1, itemD)) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 0) return 'Future date';
    if (diffDays < 30) return `${diffDays} days ago`;
    const diffMonths = Math.floor(diffDays / 30);
    return `${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`;
  } catch {
    return 'Unavailable';
  }
}

function formatPhilippineCalendarDate(dateStr) {
  if (!dateStr) return 'Not provided';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Unavailable';
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return 'Unavailable';
  }
}

function isPendingConfirmation(item) {
  return (item?.assignment_status || item?.assignmentStatus) === 'PENDING_CONFIRMATION'
    || item?.standard_status === 'Pending Confirmation'
    || item?.standardStatus === 'Pending Confirmation';
}

function getAssignedByName(item) {
  return item?.assigned_by_name || item?.assignedByName || '';
}

function getLocationText(item) {
  if (typeof item?.location === 'string') return item.location;
  if (item?.location && typeof item.location === 'object') {
    return item.location.address || item.location.city || '';
  }
  return '';
}

function getThumbnailUrl(row) {
  return (
    row.mainImage
    || (Array.isArray(row.images) && row.images.length > 0 ? row.images[0] : null)
    || row.thumbnail
    || row.image
    || (Array.isArray(row.property_images) && row.property_images[0]
      ? (row.property_images[0].imageUrl || row.property_images[0].image_url)
      : null)
  );
}

function PropertyThumbnail({ image, title }) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [image]);

  const showPlaceholder = !image || hasError;

  return (
    <div
      className="w-16 h-12 rounded-md bg-surface-variant overflow-hidden border border-outline shrink-0 shadow-2xs flex items-center justify-center"
      aria-label={showPlaceholder ? 'No image available' : (title || 'Property photo')}
    >
      {showPlaceholder ? (
        <Building2 className="w-6 h-6 text-on-surface-variant" aria-hidden="true" />
      ) : (
        <img
          src={image}
          alt={title || 'Property photo'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={() => setHasError(true)}
        />
      )}
    </div>
  );
}

const AGENT_STATUS_STYLES = {
  DRAFT: { label: 'Draft', pill: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  PENDING_APPROVAL: { label: 'Pending Approval', pill: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500 motion-safe:animate-pulse' },
  AWAITING_AGENT: { label: 'Pending Confirmation', pill: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500 motion-safe:animate-pulse' },
  AGENT_DECLINED: { label: 'Declined', pill: 'bg-red-50 text-red-600 border-red-200', dot: 'bg-red-500' },
  PUBLISHED: { label: 'Published', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  RESERVED: { label: 'Reserved', pill: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  UNPUBLISHED: { label: 'Off Market', pill: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-accent' },
  CLOSED: { label: 'Closed', pill: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-500' },
  ARCHIVED: { label: 'Archived', pill: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
};

const AGENT_QUICK_STATUS_OPTIONS = [
  { key: 'RESERVED', label: 'Reserved', dot: 'bg-indigo-500', requiresDirectEdit: false },
  { key: 'CLOSED', label: 'Closed / Sold', dot: 'bg-slate-500', requiresDirectEdit: false },
  { key: 'DRAFT', label: 'Draft', dot: 'bg-blue-500', requiresDirectEdit: true, payload: { status: 'pending', standard_status: 'Draft', standardStatus: 'Draft', is_published: false } },
  { key: 'UNPUBLISHED', label: 'Off Market', dot: 'bg-orange-500', requiresDirectEdit: true, payload: { status: 'pending', standard_status: 'Hold', standardStatus: 'Hold', is_published: false } },
  { key: 'ARCHIVED', label: 'Archive', dot: 'bg-slate-400', requiresDirectEdit: true, payload: { status: 'pending', standard_status: 'Archived', standardStatus: 'Archived', is_published: false } },
];

function hasDirectEditPermission(row) {
  return (
    row?.custom_reso_attributes?.agentPermissions?.canEditListing === true ||
    row?.customResoAttributes?.agentPermissions?.canEditListing === true
  );
}

function getAgentDisplayStatus(p) {
  if (isPendingConfirmation(p)) return 'AWAITING_AGENT';
  const asg = String(p.assignment_status || p.assignmentStatus || '').toUpperCase();
  const std = String(p.standard_status || p.standardStatus || '').toUpperCase();
  const s = String(p.status || '').toUpperCase();
  if (asg === 'REJECTED' || std === 'ACTION REQUIRED' || std === 'ACTION_REQUIRED') return 'AGENT_DECLINED';
  if (std === 'DRAFT') return 'DRAFT';
  if (std === 'PENDING APPROVAL' || std === 'PENDING_APPROVAL') return 'PENDING_APPROVAL';
  if (std === 'ARCHIVED' || s === 'ARCHIVED') return 'ARCHIVED';
  if (std === 'CLOSED' || s === 'SOLD') return 'CLOSED';
  if (
    s === 'INACTIVE'
    || std === 'INACTIVE'
    || std === 'HOLD'
    || std === 'CANCELED'
    || std === 'CANCELLED'
    || std === 'EXPIRED'
    || p.is_published === false
    || p.isPublished === false
  ) {
    return 'UNPUBLISHED';
  }
  if (std === 'ACTIVE UNDER CONTRACT' || std === 'RESERVED' || std === 'PENDING' || s === 'RESERVED') {
    return 'RESERVED';
  }
  return 'PUBLISHED';
}

function getNumericPrice(p) {
  if (typeof p.price_raw === 'number' && !isNaN(p.price_raw)) return p.price_raw;
  if (typeof p.price === 'number' && !isNaN(p.price)) return p.price;
  if (typeof p.price === 'string') {
    const parsed = Number(p.price.replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
}

function formatPriceDisplay(row) {
  const rawPrice = row.price_raw ?? (typeof row.price === 'number' ? row.price : null);
  const hasValidPrice = rawPrice !== null && rawPrice !== undefined && Number(rawPrice) > 0;
  if (hasValidPrice) return `₱${Number(rawPrice).toLocaleString()}`;
  if (typeof row.price === 'string' && row.price.trim()) return row.price;
  return 'Price not provided';
}

const AVAILABLE_COLUMNS = [
  { id: 'property', label: 'Property', isLocked: true, tiers: ['mobile', 'tablet', 'desktop'] },
  { id: 'location', label: 'Location', tiers: ['tablet', 'desktop'] },
  { id: 'property_type', label: 'Property Type', tiers: ['tablet', 'desktop'] },
  { id: 'specs', label: 'Specs', tiers: ['desktop'] },
  { id: 'price', label: 'Price', tiers: ['mobile', 'tablet', 'desktop'] },
  { id: 'status', label: 'Status', tiers: ['mobile', 'tablet', 'desktop'] },
  { id: 'date_added', label: 'Date Added', tiers: ['desktop'] },
  { id: 'actions', label: 'Actions', isLocked: true, tiers: ['mobile', 'tablet', 'desktop'] },
];

export default function AgentProperties() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const [properties, setProperties] = useState([]);
  const [pendingPropertyIds, setPendingPropertyIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters & view state synced with URL query params
  const [activeTab, setActiveTab] = useState(() => searchParams.get('status') || 'ALL');
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [typeFilter, setTypeFilter] = useState(() => searchParams.get('type') || 'ALL');
  const [locationFilter, setLocationFilter] = useState(() => searchParams.get('location') || 'ALL');
  const [priceRange, setPriceRange] = useState(() => ({
    min: searchParams.get('minPrice') || '',
    max: searchParams.get('maxPrice') || '',
  }));
  const [sortBy, setSortBy] = useState(() => searchParams.get('sort') || 'newest');
  const [viewMode, setViewMode] = useState(() => searchParams.get('view') || 'table');

  const [selectedMapPropertyId, setSelectedMapPropertyId] = useState(null);
  const [hoveredMapPropertyId, setHoveredMapPropertyId] = useState(null);

  // Assignment confirmation modal state
  const [modalProp, setModalProp] = useState(null);
  const [modalMode, setModalMode] = useState('accept');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [markSoldTarget, setMarkSoldTarget] = useState(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);

  const handleReserveProperty = useCallback(async (prop, e) => {
    if (e) e.stopPropagation();
    const targetId = prop.id || prop.listingKey;
    try {
      await propertyService.reserveProperty(targetId);
      setProperties((prev) =>
        prev.map((p) =>
          (p.id || p.listingKey) === targetId
            ? {
                ...p,
                status: 'RESERVED',
                standard_status: 'Active Under Contract',
                standardStatus: 'Active Under Contract',
                is_published: false,
                isPublished: false,
              }
            : p
        )
      );
      toast({
        title: 'Marked as Reserved',
        description: `"${prop.title}" is now Reserved and unpublished.`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not reserve listing',
        description: err?.message || 'Please try again.',
      });
    }
  }, [toast]);

  const { visibleColumns: visibleColumnKeys } = useResponsiveColumns({
    availableColumns: AVAILABLE_COLUMNS,
  });

  const showToast = useCallback((msg, variant) => {
    const resolvedVariant = variant || (/^(failed|unable)/i.test(String(msg)) ? 'destructive' : 'success');
    if (typeof toast === 'function') {
      toast({
        title: resolvedVariant === 'destructive' ? 'Listing Error' : 'Listing Update',
        description: msg,
        variant: resolvedVariant,
      });
    }
  }, [toast]);

  const handleQuickStatusChange = useCallback(async (row, optionKey) => {
    const currentStatus = getAgentDisplayStatus(row);
    if (optionKey === currentStatus) return;

    if (optionKey === 'CLOSED') {
      setMarkSoldTarget(row);
      return;
    }

    const targetId = row.id || row.listingKey;
    if (optionKey === 'RESERVED') {
      setStatusUpdatingId(targetId);
      try {
        await handleReserveProperty(row);
      } finally {
        setStatusUpdatingId(null);
      }
      return;
    }

    const option = AGENT_QUICK_STATUS_OPTIONS.find((opt) => opt.key === optionKey);
    if (!option?.payload || !hasDirectEditPermission(row)) return;

    setStatusUpdatingId(targetId);
    try {
      const res = await propertyService.updateProperty(targetId, option.payload);
      const updatedProp = res?.property || res?.data || res;
      const normalized = normalizeProperty({
        ...row,
        ...(typeof updatedProp === 'object' ? updatedProp : {}),
        status: option.payload.status,
        standard_status: option.payload.standardStatus,
        standardStatus: option.payload.standardStatus,
        is_published: false,
        isPublished: false,
      });
      setProperties((prev) => prev.map((p) => ((p.id || p.listingKey) === targetId ? normalized : p)));
      showToast(`Listing "${row.title}" status updated to ${option.label}.`);
    } catch (err) {
      showToast(err?.message || 'Failed to update listing status.', 'destructive');
    } finally {
      setStatusUpdatingId(null);
    }
  }, [handleReserveProperty, showToast]);

  // Sync filters, sort, and view mode to URL
  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set('q', search.trim());
    if (activeTab && activeTab !== 'ALL') next.set('status', activeTab);
    if (typeFilter && typeFilter !== 'ALL') next.set('type', typeFilter);
    if (locationFilter && locationFilter !== 'ALL') next.set('location', locationFilter);
    if (priceRange.min) next.set('minPrice', String(priceRange.min));
    if (priceRange.max) next.set('maxPrice', String(priceRange.max));
    if (sortBy && sortBy !== 'newest') next.set('sort', sortBy);
    if (viewMode && viewMode !== 'table') next.set('view', viewMode);

    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [search, activeTab, typeFilter, locationFilter, priceRange.min, priceRange.max, sortBy, viewMode, searchParams, setSearchParams]);

  const fetchProperties = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
      setError(null);
    }

    try {
      const queryParams = user?.id ? { agentId: user.id, listAgentKey: user.id, limit: 100 } : { limit: 100 };
      const [propsRes, editsRes] = await Promise.allSettled([
        propertyService.getProperties(queryParams),
        propertyService.getEditRequests({ status: 'PENDING' }),
      ]);

      if (propsRes.status === 'fulfilled') {
        const rawList = propsRes.value?.data && Array.isArray(propsRes.value.data)
          ? propsRes.value.data
          : Array.isArray(propsRes.value)
            ? propsRes.value
            : [];
        setProperties(rawList);
        setError(null);
      } else {
        throw propsRes.reason || new Error('Unable to load assigned properties.');
      }

      if (editsRes.status === 'fulfilled' && editsRes.value?.data) {
        const rawEdits = Array.isArray(editsRes.value.data)
          ? editsRes.value.data
          : editsRes.value.data.requests || [];
        setPendingPropertyIds(new Set(rawEdits.map((e) => e.property_id || e.propertyId)));
      }
    } catch (err) {
      console.warn('Error loading agent properties:', err);
      if (isManualRefresh) {
        showToast('Refresh failed. Preserving previously loaded property listings.', 'destructive');
      } else {
        setError('Unable to load assigned property listings from the database.');
        setProperties([]);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id, showToast]);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  const openAssignmentModal = useCallback((prop, mode, e) => {
    if (e) e.stopPropagation();
    setModalProp(prop);
    setModalMode(mode);
    setIsModalOpen(true);
  }, []);

  const pendingAssignments = useMemo(() => properties.filter(isPendingConfirmation), [properties]);

  const tabCounts = useMemo(() => {
    const counts = {
      all: properties.length,
      draft: 0,
      pendingApproval: 0,
      awaitingAgent: 0,
      agentDeclined: 0,
      published: 0,
      reserved: 0,
      unpublished: 0,
      closed: 0,
      archived: 0,
    };

    properties.forEach((p) => {
      const bucket = getAgentDisplayStatus(p);
      if (bucket === 'DRAFT') counts.draft++;
      else if (bucket === 'PENDING_APPROVAL') counts.pendingApproval++;
      else if (bucket === 'AWAITING_AGENT') counts.awaitingAgent++;
      else if (bucket === 'AGENT_DECLINED') counts.agentDeclined++;
      else if (bucket === 'PUBLISHED') counts.published++;
      else if (bucket === 'RESERVED') counts.reserved++;
      else if (bucket === 'UNPUBLISHED') counts.unpublished++;
      else if (bucket === 'CLOSED') counts.closed++;
      else if (bucket === 'ARCHIVED') counts.archived++;
    });

    return counts;
  }, [properties]);

  const propertyTypeOptions = useMemo(() => {
    const set = new Set();
    properties.forEach((p) => {
      const t = p.property_type || p.propertyType || p.specs?.propertyType;
      if (t) set.add(t);
    });
    return Array.from(set).sort();
  }, [properties]);

  const locationOptions = useMemo(() => {
    const set = new Set();
    properties.forEach((p) => {
      const loc = p.city || getLocationText(p);
      if (loc) {
        const shortLoc = loc.includes(',') ? loc.split(',')[0].trim() : loc.trim();
        if (shortLoc) set.add(shortLoc);
      }
    });
    return Array.from(set).sort();
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const result = properties.filter((p) => {
      const q = search.toLowerCase().trim();
      const pTitle = (p.title || p.name || '').toLowerCase();
      const pLoc = getLocationText(p).toLowerCase();
      const pAddr = (p.address || '').toLowerCase();
      const pCity = (p.city || '').toLowerCase();
      const pSubdiv = (p.subdivisionName || p.subdivision_name || '').toLowerCase();
      const pAssigner = getAssignedByName(p).toLowerCase();
      const pKey = (p.listingKey || p.listing_key || '').toLowerCase();
      const pId = String(p.listingId || p.listing_id || p.id || '').toLowerCase();

      const matchesSearch = !q
        || pTitle.includes(q)
        || pLoc.includes(q)
        || pAddr.includes(q)
        || pCity.includes(q)
        || pSubdiv.includes(q)
        || pAssigner.includes(q)
        || pKey.includes(q)
        || pId.includes(q);

      const displayStatus = getAgentDisplayStatus(p);
      const matchesTab = !activeTab || activeTab === 'ALL' || displayStatus === activeTab.toUpperCase();

      const itemType = p.property_type || p.propertyType || p.specs?.propertyType || '';
      const matchesType = typeFilter === 'ALL' || itemType.toLowerCase() === typeFilter.toLowerCase();

      const locCandidate = (p.city || getLocationText(p)).toLowerCase();
      const matchesLocation = locationFilter === 'ALL' || locCandidate.includes(locationFilter.toLowerCase());

      let matchesPrice = true;
      const minNum = priceRange.min !== '' ? Number(priceRange.min) : null;
      const maxNum = priceRange.max !== '' ? Number(priceRange.max) : null;
      const priceValid = !(minNum !== null && maxNum !== null && minNum > maxNum);
      if (priceValid) {
        const numericPrice = getNumericPrice(p);
        if (minNum !== null && !isNaN(minNum)) matchesPrice = matchesPrice && numericPrice >= minNum;
        if (maxNum !== null && !isNaN(maxNum)) matchesPrice = matchesPrice && numericPrice <= maxNum;
      }

      return matchesSearch && matchesTab && matchesType && matchesLocation && matchesPrice;
    });

    if (sortBy === 'newest') {
      result.sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0));
    } else if (sortBy === 'oldest') {
      result.sort((a, b) => new Date(a.created_at || a.createdAt || 0) - new Date(b.created_at || b.createdAt || 0));
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => getNumericPrice(b) - getNumericPrice(a));
    } else if (sortBy === 'price_asc') {
      result.sort((a, b) => getNumericPrice(a) - getNumericPrice(b));
    } else if (sortBy === 'title_asc') {
      result.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (sortBy === 'title_desc') {
      result.sort((a, b) => (b.title || '').localeCompare(a.title || ''));
    }

    return result;
  }, [properties, search, activeTab, typeFilter, locationFilter, priceRange, sortBy]);

  const handleClearFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setLocationFilter('ALL');
    setPriceRange({ min: '', max: '' });
    setSortBy('newest');
    setActiveTab('ALL');
    showToast('Filters reset to default');
  };

  const columns = useMemo(() => [
    {
      id: 'property',
      header: 'Property',
      sortKey: 'title',
      className: 'min-w-[300px]',
      render: (row) => {
        const title = formatPropertyDeveloperName(row, 'Independent Developer');
        const rawKey = row.listing_key || row.listingKey;
        const listingCode = row.listing_id || row.listingId || (rawKey ? `ID: ${rawKey}` : (row.id ? `ID: ${row.id}` : 'Not provided'));
        const assigner = getAssignedByName(row);
        const isArchivedRow = getAgentDisplayStatus(row) === 'ARCHIVED';
        return (
          <div className={`flex items-center gap-4 ${isArchivedRow ? 'opacity-75 [&_img]:grayscale-[35%]' : ''}`}>
            <PropertyThumbnail image={getThumbnailUrl(row)} title={title} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  data-testid="datatable-developer-name"
                  className="font-semibold text-on-surface block truncate text-sm hover:text-primary transition-colors"
                  title={title}
                >
                  {title}
                </span>
                {pendingPropertyIds.has(row.id) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                    <Clock className="w-3 h-3 text-amber-600" />
                    Edit Pending
                  </span>
                )}
              </div>
              <span
                className="text-xs text-on-surface-variant font-sans tabular-nums block mt-0.5 truncate"
                title={listingCode}
              >
                {listingCode}
              </span>
              {assigner && (
                <span className="text-xs text-primary font-medium flex items-center gap-1 mt-0.5 truncate">
                  <UserCheck className="w-3 h-3 shrink-0" />
                  <span>Assigned by {assigner}</span>
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'location',
      header: 'Location',
      className: 'min-w-[200px]',
      render: (row) => {
        const locText = getLocationText(row);
        const primaryLoc = row.city || row.subdivision_name || row.address || locText || 'Location not provided';
        const secondaryLoc = row.state_or_province || (row.city && row.address && row.address !== row.city ? row.address : null);
        return (
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-on-surface-variant shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm text-on-surface font-medium leading-snug truncate" title={primaryLoc}>
                {primaryLoc}
              </p>
              {secondaryLoc && (
                <p className="text-xs text-on-surface-variant leading-tight truncate mt-0.5" title={secondaryLoc}>
                  {secondaryLoc}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'property_type',
      header: 'Property Type',
      className: 'min-w-[165px]',
      render: (row) => {
        const type = row.property_type || row.propertyType || row.specs?.propertyType || 'Type not provided';
        const subtype = row.property_sub_type || row.propertySubType || null;
        return (
          <div className="flex items-start gap-2">
            <Building2 className="w-4 h-4 text-on-surface-variant shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm text-on-surface font-medium leading-snug truncate" title={type}>
                {type}
              </p>
              {subtype && (
                <p className="text-xs text-on-surface-variant leading-tight truncate mt-0.5" title={subtype}>
                  {subtype}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'specs',
      header: 'Specs',
      className: 'min-w-[145px] text-sm',
      render: (row) => {
        const rawArea = row.livingArea ?? row.living_area ?? row.sqft ?? row.sqm ?? row.specs?.livingArea;
        const hasArea = rawArea !== null && rawArea !== undefined && rawArea !== '';
        let unitLabel = 'm²';
        const units = (row.living_area_units || row.livingAreaUnits || '').toLowerCase();
        if (units.includes('foot') || units.includes('feet') || units === 'sqft') {
          unitLabel = 'sq ft';
        }
        const areaDisplay = hasArea ? `${rawArea} ${unitLabel}` : 'Not provided';

        const beds = row.bedrooms_total ?? row.bedroomsTotal ?? row.bedrooms ?? row.beds ?? row.specs?.bedroomsTotal ?? row.specs?.beds;
        const baths = row.bathrooms_total_integer ?? row.bathroomsTotalInteger ?? row.bathrooms ?? row.baths ?? row.specs?.bathroomsTotalInteger ?? row.specs?.baths;
        const bedsDisplay = beds !== null && beds !== undefined && beds !== '' ? beds : '—';
        const bathsDisplay = baths !== null && baths !== undefined && baths !== '' ? baths : '—';

        return (
          <div>
            <div className="flex items-center gap-2 font-sans tabular-nums text-sm text-on-surface" title={`Floor Area: ${areaDisplay}`}>
              <Maximize2 className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
              <span>{areaDisplay}</span>
            </div>
            <div className="flex items-center gap-4 text-xs text-on-surface-variant mt-1 tabular-nums">
              <span className="flex items-center gap-1" title={`Bedrooms: ${bedsDisplay}`} aria-label={`Bedrooms: ${bedsDisplay}`}>
                <Bed className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                <span>{bedsDisplay}</span>
              </span>
              <span className="flex items-center gap-1" title={`Bathrooms: ${bathsDisplay}`} aria-label={`Bathrooms: ${bathsDisplay}`}>
                <Bath className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                <span>{bathsDisplay}</span>
              </span>
            </div>
          </div>
        );
      },
    },
    {
      id: 'price',
      header: 'Price',
      sortKey: 'price',
      className: 'min-w-[145px] text-sm',
      render: (row) => {
        const formatted = formatPriceDisplay(row);
        const assocFee = row.association_fee ?? row.associationFee;
        const hasAssocFee = assocFee !== null && assocFee !== undefined && Number(assocFee) > 0;
        return (
          <div>
            <span className="font-bold text-primary block text-sm font-sans tabular-nums truncate" title={formatted}>
              {formatted}
            </span>
            {hasAssocFee && (
              <span className="text-xs text-on-surface-variant tabular-nums block truncate mt-0.5" title={`+₱${Number(assocFee).toLocaleString()}/mo HOA`}>
                +₱{Number(assocFee).toLocaleString()}/mo HOA
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      className: 'min-w-[155px]',
      render: (row) => {
        const displayStatus = getAgentDisplayStatus(row);
        const cfg = AGENT_STATUS_STYLES[displayStatus] || AGENT_STATUS_STYLES.PUBLISHED;
        const rowId = row.id || row.listingKey;
        const isUpdating = statusUpdatingId === rowId;
        const canDirectEdit = hasDirectEditPermission(row);
        const isLockedStatus =
          displayStatus === 'AWAITING_AGENT' ||
          displayStatus === 'AGENT_DECLINED' ||
          displayStatus === 'CLOSED';

        if (isLockedStatus) {
          return (
            <Badge
              variant="outline"
              className={cn(
                'normal-case tracking-normal gap-1.5 px-2.5 py-1 text-xs font-semibold border',
                cfg.pill
              )}
            >
              {displayStatus === 'ARCHIVED' ? (
                <Archive className="size-3.5 shrink-0" />
              ) : (
                <span className={cn('size-2 rounded-full shrink-0', cfg.dot)} />
              )}
              <span>{cfg.label}</span>
            </Badge>
          );
        }

        const allowedOptions = AGENT_QUICK_STATUS_OPTIONS.filter(
          (opt) => !opt.requiresDirectEdit || canDirectEdit
        );

        return (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isUpdating}
                    data-testid={`agent-status-dropdown-trigger-${rowId}`}
                    aria-label={`Change status from ${cfg.label}`}
                    className="h-auto p-0 rounded-full hover:bg-transparent focus-visible:ring-2 focus-visible:ring-primary/20"
                  />
                }
              >
                <Badge
                  variant="outline"
                  className={cn(
                    'normal-case tracking-normal gap-1.5 px-2.5 py-1 text-xs font-semibold border transition-opacity hover:opacity-90 cursor-pointer',
                    cfg.pill
                  )}
                >
                  {isUpdating ? (
                    <Spinner className="size-3.5" />
                  ) : displayStatus === 'ARCHIVED' ? (
                    <Archive className="size-3.5 shrink-0" />
                  ) : (
                    <span className={cn('size-2 rounded-full shrink-0', cfg.dot)} />
                  )}
                  <span>{cfg.label}</span>
                  <ChevronDown className="size-3.5 opacity-75 shrink-0" />
                </Badge>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 p-1.5 rounded-xl border-outline shadow-xl">
                {allowedOptions.map((opt) => {
                  const isCurrent = displayStatus === opt.key;
                  return (
                    <DropdownMenuItem
                      key={opt.key}
                      disabled={isCurrent || isUpdating}
                      onClick={() => handleQuickStatusChange(row, opt.key)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-medium rounded-lg cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span className={cn('size-2 rounded-full shrink-0', opt.dot)} />
                        <span>{opt.label}</span>
                      </span>
                      {isCurrent && <Check className="size-3.5 text-primary shrink-0" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
    {
      id: 'date_added',
      header: 'Date Added',
      sortKey: 'date',
      className: 'min-w-[145px]',
      render: (row) => {
        const rawDate = row.created_at || row.createdAt;
        return (
          <div className="flex flex-col">
            <span className="text-sm font-medium text-on-surface leading-snug">
              {formatPhilippineCalendarDate(rawDate)}
            </span>
            <span className="text-xs text-on-surface-variant leading-tight">
              {formatPhilippineRelativeTime(rawDate)}
            </span>
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'w-16 text-center',
      render: (row) => {
        const pending = isPendingConfirmation(row);
        const stdUpper = String(row.standard_status || row.standardStatus || '').toUpperCase();
        const isClosed = stdUpper === 'CLOSED';
        const isReserved = stdUpper === 'ACTIVE UNDER CONTRACT';
        const targetId = row.id || row.listingKey;
        return (
          <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-variant"
                  title="More options"
                  aria-label={`More options for ${row.title || 'property'}`}
                >
                  <MoreVertical className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 p-1 rounded-xl border border-outline bg-surface shadow-lg text-sm z-30 font-sans">
                <DropdownMenuItem
                  onClick={() => navigate(`/agent/properties/${targetId}`)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-on-surface hover:bg-surface-variant rounded-lg cursor-pointer transition-colors"
                >
                  <Eye className="w-4 h-4 text-primary" />
                  <span>View Details</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => navigate(`/agent/properties/${targetId}/edit`)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-on-surface hover:bg-surface-variant rounded-lg cursor-pointer transition-colors"
                >
                  <Edit3 className="w-4 h-4 text-primary" />
                  <span>Edit Property</span>
                </DropdownMenuItem>
                {pending && (
                  <>
                    <DropdownMenuSeparator className="my-1 bg-outline" />
                    <DropdownMenuItem
                      onClick={(e) => openAssignmentModal(row, 'accept', e)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-primary hover:bg-teal-50 rounded-lg cursor-pointer transition-colors"
                    >
                      <Check className="w-4 h-4 text-primary" />
                      <span>Accept Assignment</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={(e) => openAssignmentModal(row, 'decline', e)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                    >
                      <XCircle className="w-4 h-4 text-red-600" />
                      <span>Decline Assignment</span>
                    </DropdownMenuItem>
                  </>
                )}
                {!pending && !isClosed && (
                  <>
                    <DropdownMenuSeparator className="my-1 bg-outline" />
                    {!isReserved && (
                      <DropdownMenuItem
                        onClick={(e) => handleReserveProperty(row, e)}
                        className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-on-surface hover:bg-surface-variant rounded-lg cursor-pointer transition-colors"
                      >
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <span>Mark as Reserved</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() => setMarkSoldTarget(row)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-primary hover:bg-teal-50 rounded-lg cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                      <span>Mark as Sold</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ], [pendingPropertyIds, openAssignmentModal, handleReserveProperty, handleQuickStatusChange, statusUpdatingId, navigate]);

  const displayedColumns = useMemo(() => {
    return columns.filter((col) => !col.id || visibleColumnKeys.includes(col.id));
  }, [columns, visibleColumnKeys]);

  const renderPropertyCard = (prop, { isMapMode = false } = {}) => {
    const priceDisplay = formatPriceDisplay(prop);
    const thumb = getThumbnailUrl(prop);
    const pending = isPendingConfirmation(prop);
    const displayStatus = getAgentDisplayStatus(prop);
    const statusCfg = AGENT_STATUS_STYLES[displayStatus] || AGENT_STATUS_STYLES.PUBLISHED;
    const isArchivedCard = displayStatus === 'ARCHIVED';
    const assigner = getAssignedByName(prop);
    const beds = prop.bedrooms_total ?? prop.bedroomsTotal ?? prop.bedrooms ?? prop.beds ?? prop.specs?.bedroomsTotal ?? prop.specs?.beds ?? 0;
    const baths = prop.bathrooms_total_integer ?? prop.bathroomsTotalInteger ?? prop.bathrooms ?? prop.baths ?? prop.specs?.bathroomsTotalInteger ?? prop.specs?.baths ?? 0;
    const isSelected = isMapMode && selectedMapPropertyId === prop.id;
    const isHovered = isMapMode && hoveredMapPropertyId === prop.id;
    const targetId = prop.id || prop.listingKey;

    return (
      <Card
        key={prop.id}
        onClick={() => (isMapMode ? setSelectedMapPropertyId(prop.id) : navigate(`/agent/properties/${targetId}`))}
        onMouseEnter={isMapMode ? () => setHoveredMapPropertyId(prop.id) : undefined}
        onMouseLeave={isMapMode ? () => setHoveredMapPropertyId(null) : undefined}
        className={cn(
          '@container rounded-xl border bg-surface overflow-hidden shadow-xs hover:shadow-md transition-all motion-reduce:transition-none cursor-pointer group flex flex-col justify-between',
          isSelected ? 'border-primary ring-2 ring-primary/20' : 'border-outline',
          isHovered && 'bg-teal-50/20',
          isArchivedCard && 'opacity-75'
        )}
        data-testid={`${isMapMode ? 'map' : 'grid'}-property-card-${prop.id}`}
      >
        <div>
          <div className="relative aspect-[16/10] w-full bg-surface-variant overflow-hidden">
            {thumb ? (
              <img
                src={thumb}
                alt={prop.title}
                className={cn(
                  'w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-300 motion-reduce:transition-none',
                  isArchivedCard && 'grayscale-[35%]'
                )}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                <Building2 className="w-12 h-12" />
              </div>
            )}
            <div className="absolute top-3 left-3 flex flex-col gap-1">
              <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider border shadow-2xs', statusCfg.pill)}>
                {isArchivedCard ? (
                  <Archive className="w-3 h-3 shrink-0" />
                ) : (
                  <span className={cn('w-1.5 h-1.5 rounded-full', statusCfg.dot)} />
                )}
                {statusCfg.label}
              </span>
              {pendingPropertyIds.has(prop.id) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-500 text-white shadow-2xs">
                  <Clock className="w-3 h-3" />
                  Edit Pending
                </span>
              )}
            </div>
          </div>
          <div className="p-4 space-y-2">
            <div className="text-xs font-sans tabular-nums text-primary font-semibold">
              {prop.listingKey || prop.listing_key || 'HSR-LISTING'}
            </div>
            <h4 className="text-sm font-bold text-on-surface truncate group-hover:text-primary transition-colors">
              {prop.title}
            </h4>
            <p className="text-xs text-on-surface-variant truncate flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{prop.city || getLocationText(prop) || 'Metro Manila'}</span>
            </p>
            {assigner && (
              <p className="text-xs text-primary font-medium flex items-center gap-1 truncate">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Assigned by {assigner}</span>
              </p>
            )}
            <div className="text-base font-extrabold text-primary font-sans tabular-nums pt-1">
              {priceDisplay}
            </div>
          </div>
        </div>
        <div className="px-4 py-3 bg-surface-variant border-t border-outline flex items-center justify-between gap-2 text-xs text-on-surface-variant">
          <div className="flex items-center gap-2.5 text-xs tabular-nums">
            <span>{beds} beds</span>
            <span>&bull;</span>
            <span>{baths} baths</span>
          </div>
          <div className="flex items-center gap-2">
            {pending ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={(e) => openAssignmentModal(prop, 'accept', e)}
                  className="rounded-full text-xs font-semibold gap-1 normal-case tracking-normal"
                >
                  <Check className="size-3" />
                  <span>Accept</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => openAssignmentModal(prop, 'decline', e)}
                  className="rounded-full border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold normal-case tracking-normal"
                >
                  Decline
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/agent/properties/${targetId}/edit`);
                }}
                className="rounded-full text-xs font-semibold gap-1.5 normal-case tracking-normal"
                title="Edit listing in studio"
              >
                <Edit3 className="size-3" />
                <span>Edit</span>
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full min-w-0 max-w-full">
      {/* Connection Notice / Error State */}
      {error && properties.length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between text-amber-800 text-xs font-sans">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => fetchProperties()}
            className="h-auto p-0 font-bold underline uppercase tracking-wider text-amber-800 hover:text-amber-900"
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* Action Button Cluster (View Switcher + Refresh) */}
      <div className="flex flex-wrap lg:flex-nowrap items-center justify-end gap-2 sm:gap-2.5 w-full">
        <div className="inline-flex items-center p-1 bg-surface-variant rounded-lg border border-outline" role="group" aria-label="View switcher">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('table')}
            aria-label="Table View"
            className={cn(
              'h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5',
              viewMode === 'table' ? 'bg-surface text-primary shadow-2xs font-bold hover:bg-surface' : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Table</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('grid')}
            aria-label="Grid View"
            className={cn(
              'h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5',
              viewMode === 'grid' ? 'bg-surface text-primary shadow-2xs font-bold hover:bg-surface' : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Grid</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('map')}
            aria-label="Map View"
            className={cn(
              'h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5',
              viewMode === 'map' ? 'bg-surface text-primary shadow-2xs font-bold hover:bg-surface' : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Map</span>
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => fetchProperties(true)}
          disabled={isRefreshing}
          className="h-9 sm:h-10 px-3 sm:px-4 rounded-lg border-outline bg-surface hover:bg-surface-variant text-xs font-semibold text-on-surface shadow-2xs flex items-center gap-2"
        >
          <RotateCw className={cn('w-3.5 h-3.5 text-on-surface-variant', isRefreshing && 'motion-safe:animate-spin')} />
          <span>Refresh</span>
        </Button>

        <Link
          to="/agent/properties/create"
          className={cn(
            buttonVariants({ variant: 'default' }),
            'h-9 sm:h-10 px-3 sm:px-4 flex-1 sm:flex-none justify-center flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap normal-case'
          )}
          aria-label="Add New Property"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="font-medium">Add New Property</span>
        </Link>
      </div>

      {/* New Assigned Properties Inbox */}
      {pendingAssignments.length > 0 && (
        <section
          aria-label="New Assigned Properties Inbox"
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col gap-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center size-8 rounded-lg bg-amber-500 text-white shrink-0">
                <Inbox className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-on-surface">
                  New Assignments ({pendingAssignments.length})
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Review and accept or decline newly assigned property listings.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveTab(activeTab === 'AWAITING_AGENT' ? 'ALL' : 'AWAITING_AGENT')}
              className="rounded-lg border-amber-300 bg-surface hover:bg-amber-100/60 text-xs font-semibold text-amber-800 normal-case tracking-normal"
            >
              {activeTab === 'AWAITING_AGENT' ? 'Show All Listings' : 'Filter to Pending'}
            </Button>
          </div>
          <div className="divide-y divide-amber-200/80 rounded-lg border border-amber-200/80 bg-surface">
            {pendingAssignments.map((item) => {
              const assigner = getAssignedByName(item) || 'Brokerage Desk';
              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <Link
                      to={`/agent/properties/${item.id}`}
                      className="text-sm font-semibold text-on-surface hover:text-primary transition-colors block truncate"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-on-surface-variant flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                      <span>{getLocationText(item) || item.city || 'Metro Manila'}</span>
                      <span>•</span>
                      <span className="font-medium text-primary">Assigned by {assigner}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={(e) => openAssignmentModal(item, 'accept', e)}
                      className="rounded-lg text-xs font-semibold normal-case tracking-normal gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => openAssignmentModal(item, 'decline', e)}
                      className="rounded-lg border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold normal-case tracking-normal gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Property Filter & Search Toolbar */}
      <PropertyFilterToolbar
        search={search}
        onSearchChange={setSearch}
        statusTab={activeTab}
        onStatusTabChange={setActiveTab}
        statusCounts={tabCounts}
        selectedType={typeFilter}
        onTypeChange={setTypeFilter}
        propertyTypeOptions={propertyTypeOptions}
        selectedLocation={locationFilter}
        onLocationChange={setLocationFilter}
        locationOptions={locationOptions}
        priceRange={priceRange}
        onPriceRangeChange={setPriceRange}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        onResetFilters={handleClearFilters}
        totalCount={properties.length}
        filteredCount={filteredProperties.length}
      />

      {/* Main Content Area: Loading / Error / Empty / Table / Grid / Map */}
      {loading ? (
        viewMode === 'grid' ? (
          <CardGridSkeleton count={6} />
        ) : (
          <TableSkeleton rows={6} />
        )
      ) : error && properties.length === 0 ? (
        <Alert variant="destructive" className="rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <AlertCircle className="size-5" />
          <div className="flex-1">
            <AlertTitle className="text-sm font-semibold">Failed to load assigned properties</AlertTitle>
            <AlertDescription className="text-xs mt-1">{error}</AlertDescription>
          </div>
          <Button
            type="button"
            onClick={() => fetchProperties()}
            className="h-10 px-4 rounded-lg normal-case tracking-normal text-xs font-semibold shrink-0"
          >
            <RotateCw data-icon="inline-start" />
            <span>Retry Connection</span>
          </Button>
        </Alert>
      ) : properties.length === 0 ? (
        <Empty className="bg-surface border border-dashed border-outline-variant rounded-xl p-10 shadow-xs">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No assigned properties yet</EmptyTitle>
            <EmptyDescription>Properties assigned to you or submitted for broker review will appear here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="coral" className="h-10 px-4 rounded-lg normal-case tracking-normal text-xs font-semibold">
              <Link to="/agent/properties/create">
                <Plus data-icon="inline-start" />
                <span>Add New Listing</span>
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : filteredProperties.length === 0 ? (
        <Empty className="bg-surface border border-dashed border-outline-variant rounded-xl p-10 shadow-xs">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search />
            </EmptyMedia>
            <EmptyTitle>No properties match your filter criteria</EmptyTitle>
            <EmptyDescription>
              Try removing a strict filter below or reset all filters to see your assigned listings.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {search.trim() !== '' && (
                <Button type="button" variant="outline" size="sm" onClick={() => setSearch('')} className="normal-case tracking-normal">
                  Clear search &quot;{search.trim()}&quot;
                  <X data-icon="inline-end" />
                </Button>
              )}
              {activeTab !== 'ALL' && (
                <Button type="button" variant="outline" size="sm" onClick={() => setActiveTab('ALL')} className="normal-case tracking-normal">
                  Clear status filter
                  <X data-icon="inline-end" />
                </Button>
              )}
              {typeFilter !== 'ALL' && (
                <Button type="button" variant="outline" size="sm" onClick={() => setTypeFilter('ALL')} className="normal-case tracking-normal">
                  Clear type: {typeFilter}
                  <X data-icon="inline-end" />
                </Button>
              )}
              {locationFilter !== 'ALL' && (
                <Button type="button" variant="outline" size="sm" onClick={() => setLocationFilter('ALL')} className="normal-case tracking-normal">
                  Clear location: {locationFilter}
                  <X data-icon="inline-end" />
                </Button>
              )}
              {(priceRange.min || priceRange.max) && (
                <Button type="button" variant="outline" size="sm" onClick={() => setPriceRange({ min: '', max: '' })} className="normal-case tracking-normal">
                  Clear price range
                  <X data-icon="inline-end" />
                </Button>
              )}
              <Button
                type="button"
                onClick={handleClearFilters}
                className="h-10 px-4 rounded-lg normal-case tracking-normal text-xs font-semibold"
              >
                <SlidersHorizontal data-icon="inline-start" />
                <span>Reset All Filters</span>
              </Button>
            </div>
          </EmptyContent>
        </Empty>
      ) : viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-lenis-prevent="true" data-testid="cadastral-split-view">
          {/* Left Listing Column */}
          <div className="lg:col-span-5 space-y-3.5 map-split-list overflow-y-auto pr-1 custom-scrollbar">
            <div className="flex items-center justify-between text-xs text-on-surface-variant px-1 pb-1">
              <span className="font-semibold text-on-surface">Showing {filteredProperties.length} Properties</span>
              <span className="text-xs">Click card or pin to highlight</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredProperties.map((prop) => renderPropertyCard(prop, { isMapMode: true }))}
            </div>
          </div>

          {/* Right Sticky Cadastral Map Viewport */}
          <div className="lg:col-span-7 lg:sticky lg:top-20 map-split-viewport isolate z-0 w-full rounded-xl overflow-hidden border border-outline shadow-sm bg-surface-variant" data-lenis-prevent="true">
            <GooglePropertyMap
              properties={filteredProperties}
              selectedPropertyId={selectedMapPropertyId}
              hoveredPropertyId={hoveredMapPropertyId}
              onSelectProperty={(p) => setSelectedMapPropertyId(p.id)}
              singlePropertyMode={false}
              showControls={true}
              className="w-full h-full"
            />
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="grid-view">
          {filteredProperties.map((prop) => renderPropertyCard(prop))}
        </div>
      ) : (
        <DataTable
          columns={displayedColumns}
          data={filteredProperties}
          keyField="id"
          size="md"
          sortBy={sortBy}
          onSortChange={setSortBy}
          onRowClick={(row) => navigate(`/agent/properties/${row.id || row.listingKey}`)}
          emptyMessage="No properties match your filter criteria."
        />
      )}

      {/* Assignment Confirmation / Decline Modal */}
      <AgentAssignmentActionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setModalProp(null);
        }}
        property={modalProp}
        mode={modalMode}
        onSuccess={(propId, newStatus) => {
          setProperties((prev) => prev.map((p) => {
            if (p.id === propId) {
              if (newStatus === 'ACCEPTED') {
                return {
                  ...p,
                  assignment_status: 'ACCEPTED',
                  assignmentStatus: 'ACCEPTED',
                  standard_status: 'Active',
                  standardStatus: 'Active',
                  status: 'AVAILABLE',
                  is_published: true,
                  isPublished: true,
                };
              }
              return {
                ...p,
                assignment_status: 'REJECTED',
                assignmentStatus: 'REJECTED',
                standard_status: 'Action Required',
                standardStatus: 'Action Required',
                status: 'INACTIVE',
                is_published: false,
                isPublished: false,
              };
            }
            return p;
          }));
          showToast(
            newStatus === 'ACCEPTED'
              ? 'Assignment accepted and listing published.'
              : 'Assignment declined.'
          );
        }}
      />

      <MarkSoldModal
        isOpen={Boolean(markSoldTarget)}
        onClose={() => setMarkSoldTarget(null)}
        property={markSoldTarget}
        onSuccess={() => {
          if (markSoldTarget) {
            const targetId = markSoldTarget.id || markSoldTarget.listingKey;
            setProperties((prev) =>
              prev.map((p) =>
                (p.id || p.listingKey) === targetId
                  ? {
                      ...p,
                      status: 'SOLD',
                      standard_status: 'Closed',
                      standardStatus: 'Closed',
                      is_published: false,
                      isPublished: false,
                    }
                  : p
              )
            );
            toast({
              title: 'Marked as Sold',
              description: `"${markSoldTarget.title}" is now Sold and recorded.`,
            });
          }
          setMarkSoldTarget(null);
        }}
      />

      <Toaster position="top-right" />
    </div>
  );
}
