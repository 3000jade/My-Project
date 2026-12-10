import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark,
  Trash2,
  ExternalLink,
  MapPin,
  Compass,
  Search,
  Check,
  RotateCcw,
  AlertCircle,
  X,
} from 'lucide-react';
import PageHeader from '../../../components/dashboard/PageHeader';
import { clientUserService } from '../../../services/clientUserService';
import { AppMotionProvider } from '@/lib/motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';

export default function ClientSavedProperties() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastRemoved, setLastRemoved] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const [undoing, setUndoing] = useState(false);

  const loadSavedProperties = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await clientUserService.getSavedProperties();
      setProperties(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || 'Could not load your saved properties. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSavedProperties();
  }, [loadSavedProperties]);

  const handleRemove = async (property) => {
    if (!property?.id || pendingId) return;
    setPendingId(property.id);
    try {
      const updated = await clientUserService.removeSavedProperty(property.id);
      setProperties(Array.isArray(updated) ? updated : []);
      setLastRemoved(property);
      setToastMessage(`"${property.title || property.name || 'Listing'}" removed from saved list.`);
    } catch (err) {
      setError(err?.message || 'Could not remove property from your saved list.');
    } finally {
      setPendingId(null);
    }
  };

  const handleUndo = async () => {
    if (!lastRemoved?.id || undoing) return;
    setUndoing(true);
    try {
      const restored = await clientUserService.saveProperty(lastRemoved.id);
      setProperties(Array.isArray(restored) ? restored : []);
      setToastMessage(`Restored "${lastRemoved.title || lastRemoved.name || 'Listing'}" to your saved list.`);
      setLastRemoved(null);
    } catch (err) {
      setError(err?.message || 'Could not restore saved property.');
    } finally {
      setUndoing(false);
    }
  };

  const filteredProperties = properties.filter((prop) => {
    const title = prop.title || prop.name || '';
    const loc = prop.location || prop.address || '';
    const type = prop.propertyType || prop.property_type || '';
    const q = searchQuery.toLowerCase();
    return title.toLowerCase().includes(q) || loc.toLowerCase().includes(q) || type.toLowerCase().includes(q);
  });

  return (
    <AppMotionProvider>
    <div className="flex flex-col gap-6 w-full min-w-0 max-w-full font-sans text-on-surface">
      <PageHeader
        actions={
          <Button
            asChild
            className="h-11 px-5 bg-primary hover:bg-primary-hover text-white gap-2"
          >
            <Link to="/properties">
              <Compass className="size-4" />
              <span>Discover More Properties</span>
            </Link>
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" />
            <div>
              <AlertTitle>Unable to Load Saved Properties</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadSavedProperties}
            className="h-11 px-4 shrink-0 bg-surface"
          >
            Retry
          </Button>
        </Alert>
      )}

      {/* Undo Toast Banner */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-surface rounded-xl border border-outline shadow-md flex items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2 text-primary font-medium">
              <Check className="size-4 text-emerald-600 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {lastRemoved && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleUndo}
                  disabled={undoing}
                  className="h-11 px-3 gap-1.5"
                >
                  <RotateCcw className="size-4" />
                  <span>{undoing ? 'Restoring...' : 'Undo'}</span>
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setToastMessage('');
                  setLastRemoved(null);
                }}
                aria-label="Dismiss notification"
                className="size-11 text-on-surface-variant"
              >
                <X className="size-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter / Search Bar */}
      <Card className="bg-surface border-outline shadow-xs">
        <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-md">
            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved properties by title, location, or type..."
              aria-label="Search saved properties"
              className="w-full h-11 pl-9 pr-4 bg-background border-outline text-sm"
            />
          </div>
          <div className="text-xs text-on-surface-variant tabular-nums self-end sm:self-center">
            Showing <strong>{filteredProperties.length}</strong> of {properties.length} saved
          </div>
        </CardContent>
      </Card>

      {/* Property Cards Grid */}
      {loading ? (
        <div
          data-testid="saved-properties-skeleton"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="bg-surface border-outline shadow-xs overflow-hidden">
              <Skeleton className="h-56 w-full rounded-none" />
              <CardContent className="p-4 flex flex-col gap-4">
                <Skeleton className="h-6 w-36" />
                <div className="grid grid-cols-4 gap-2">
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                  <Skeleton className="h-12 w-full rounded-lg" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredProperties.length === 0 ? (
        <Card className="p-12 text-center bg-surface border-outline shadow-xs">
          <div className="flex flex-col items-center gap-4">
            <Bookmark className="size-12 text-slate-300" />
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-bold text-on-surface">
                No saved properties found
              </h3>
              <p className="text-sm text-on-surface-variant max-w-md mx-auto">
                {searchQuery
                  ? 'No properties match your active search filter. Try clearing your query.'
                  : 'You have not shortlisted any properties yet. Explore our portfolio to save residences.'}
              </p>
            </div>
            {searchQuery ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSearchQuery('')}
                className="h-11 px-4"
              >
                Clear Filter
              </Button>
            ) : (
              <Button
                asChild
                className="h-11 px-6 bg-primary hover:bg-primary-hover text-white gap-2"
              >
                <Link to="/properties">
                  <Compass className="size-4" />
                  <span>Browse Catalog</span>
                </Link>
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {filteredProperties.map((prop) => {
              const title = prop.title || prop.name || 'Saved Property';
              const isRemoving = pendingId === prop.id;
              return (
                <motion.div
                  key={prop.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.2 }}
                  className="bg-surface rounded-xl border border-outline hover:border-primary/40 overflow-hidden shadow-xs hover:shadow-md transition-all motion-reduce:transition-none flex flex-col justify-between group"
                >
                  <div>
                    {/* Photo with Overlay Badges */}
                    <div className="relative h-56 overflow-hidden bg-slate-900">
                      <img
                        src={prop.image || prop.mainImage || 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?q=80&w=800&auto=format&fit=crop'}
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out motion-reduce:transition-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

                      <div className="absolute top-3 left-3 z-10">
                        <Badge variant="outline" className="bg-white/95 text-primary border-outline">
                          {prop.propertyType || prop.property_type || 'Estate'}
                        </Badge>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isRemoving}
                        onClick={() => handleRemove(prop)}
                        aria-label={`Remove ${title} from saved properties`}
                        className="absolute top-2 right-2 z-10 size-11 rounded-full bg-white/90 hover:bg-red-50 text-slate-600 hover:text-red-600 shadow-sm"
                      >
                        <Trash2 className="size-4" />
                      </Button>

                      <div className="absolute bottom-3 left-4 right-4 z-10 text-white">
                        <h4 className="text-base font-bold leading-tight line-clamp-1">
                          {title}
                        </h4>
                        <p className="flex items-center gap-1 text-xs text-slate-200 mt-1 truncate">
                          <MapPin className="size-4 text-slate-300 shrink-0" />
                          <span>{prop.location || prop.address || 'Metro Manila'}</span>
                        </p>
                      </div>
                    </div>

                    {/* Body Content */}
                    <CardContent className="p-4 flex flex-col gap-4">
                      <div>
                        <span className="text-xs font-semibold uppercase text-accent block leading-none mb-1">
                          List Price
                        </span>
                        <div className="text-xl font-bold text-on-surface tracking-tight tabular-nums">
                          {prop.price || prop.formattedPrice || 'Price on Request'}
                        </div>
                      </div>

                      {/* Architectural Specifications Grid */}
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="p-2 bg-background rounded-lg border border-outline">
                          <span className="text-xs uppercase text-on-surface-variant block">Area</span>
                          <span className="text-xs font-bold text-primary tabular-nums mt-1 block truncate">
                            {prop.area || `${prop.floor_area || 0} sqm`}
                          </span>
                        </div>
                        <div className="p-2 bg-background rounded-lg border border-outline">
                          <span className="text-xs uppercase text-on-surface-variant block">Beds</span>
                          <span className="text-xs font-bold text-primary tabular-nums mt-1 block">
                            {prop.bedrooms || prop.beds || '—'}
                          </span>
                        </div>
                        <div className="p-2 bg-background rounded-lg border border-outline">
                          <span className="text-xs uppercase text-on-surface-variant block">Baths</span>
                          <span className="text-xs font-bold text-primary tabular-nums mt-1 block">
                            {prop.bathrooms || prop.baths || '—'}
                          </span>
                        </div>
                        <div className="p-2 bg-background rounded-lg border border-outline">
                          <span className="text-xs uppercase text-on-surface-variant block">Parking</span>
                          <span className="text-xs font-bold text-primary tabular-nums mt-1 block">
                            {prop.parking || '2 Cars'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </div>

                  {/* Footer Action Bar */}
                  <CardFooter className="px-4 py-3 border-t border-outline bg-background flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isRemoving}
                      onClick={() => handleRemove(prop)}
                      className="h-11 px-3 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 gap-1.5"
                    >
                      <Trash2 className="size-4" />
                      <span>{isRemoving ? 'Removing...' : 'Remove'}</span>
                    </Button>

                    <Button
                      type="button"
                      onClick={() => navigate(`/properties/${prop.id}`)}
                      className="h-11 px-4 bg-primary hover:bg-primary-hover text-white text-xs font-semibold gap-1.5"
                    >
                      <span>View Dossier</span>
                      <ExternalLink className="size-4" />
                    </Button>
                  </CardFooter>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
    </AppMotionProvider>
  );
}
