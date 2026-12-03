import React, { useState, useEffect } from 'react';
import { MapPin, Search, Car, Footprints, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel } from '@/components/ui/field';
import mapsService from '@/services/mapsService';
import {
  NEARBY_CATEGORIES,
  getNearbyCategoryMeta,
  estimateTravelMetrics,
} from '@/lib/nearbyPlaces';
import FormSelect from './FormSelect';
import LocationPinMap from './LocationPinMap';

const DEFAULT_CENTER = [14.5547, 121.0244];

export default function NearbyPlacePinModal({
  open,
  onOpenChange,
  initialPlace = null,
  propertyCoords = DEFAULT_CENTER,
  propertyTitle = 'Property Location',
  onSave,
}) {
  const propLat = Number(propertyCoords?.[0]) || DEFAULT_CENTER[0];
  const propLng = Number(propertyCoords?.[1]) || DEFAULT_CENTER[1];

  const [name, setName] = useState('');
  const [category, setCategory] = useState('school');
  const [pinPos, setPinPos] = useState([propLat, propLng]);
  const [distanceKm, setDistanceKm] = useState('0.5');
  const [travelMins, setTravelMins] = useState('5');
  const [travelMode, setTravelMode] = useState('drive');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSearchError('');
    setSearchQuery('');
    if (initialPlace) {
      setName(initialPlace.name || '');
      setCategory(initialPlace.category || 'school');
      const nextLat = Number.isFinite(Number(initialPlace.lat)) ? Number(initialPlace.lat) : propLat;
      const nextLng = Number.isFinite(Number(initialPlace.lng)) ? Number(initialPlace.lng) : propLng;
      setPinPos([nextLat, nextLng]);
      setDistanceKm(String(initialPlace.distanceKm ?? '0.5'));
      setTravelMins(String(initialPlace.travelMins ?? '5'));
      setTravelMode(initialPlace.travelMode === 'walk' ? 'walk' : 'drive');
    } else {
      const startLat = propLat + 0.002;
      const startLng = propLng + 0.002;
      const metrics = estimateTravelMetrics(propLat, propLng, startLat, startLng);
      setName('');
      setCategory('school');
      setPinPos([startLat, startLng]);
      setDistanceKm(String(metrics.distanceKm));
      setTravelMins(String(metrics.travelMins));
      setTravelMode(metrics.travelMode);
    }
  }, [open, initialPlace, propLat, propLng]);

  const handlePinChange = (nextPos, modeOverride) => {
    setPinPos(nextPos);
    const metrics = estimateTravelMetrics(
      propLat,
      propLng,
      nextPos[0],
      nextPos[1],
      modeOverride || travelMode
    );
    setDistanceKm(String(metrics.distanceKm));
    setTravelMins(String(metrics.travelMins));
  };

  const handleModeChange = (nextMode) => {
    setTravelMode(nextMode);
    const metrics = estimateTravelMetrics(propLat, propLng, pinPos[0], pinPos[1], nextMode);
    setDistanceKm(String(metrics.distanceKm));
    setTravelMins(String(metrics.travelMins));
  };

  const handleSearchPlace = async () => {
    const query = searchQuery.trim() || name.trim();
    if (!query) return;
    setIsSearching(true);
    setSearchError('');
    try {
      const res = await mapsService.geocode(query);
      const lat = Number(res?.latitude ?? res?.lat);
      const lng = Number(res?.longitude ?? res?.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        if (!name.trim()) {
          setName(query);
        }
        handlePinChange([lat, lng]);
      } else {
        setSearchError('Could not locate that place. Click directly on the map to drop the pin.');
      }
    } catch {
      setSearchError('Search failed. Click or drag the pin on the map instead.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    onSave?.({
      id: initialPlace?.id || `nearby-${Date.now()}`,
      name: trimmedName,
      category,
      distanceKm: Math.max(0, Number(distanceKm) || 0),
      travelMins: Math.max(1, Math.round(Number(travelMins) || 5)),
      travelMode,
      lat: Number(pinPos[0]),
      lng: Number(pinPos[1]),
      source: initialPlace?.source || 'manual',
    });
    onOpenChange?.(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-surface border-outline rounded-xl p-6 gap-4 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-on-surface flex items-center gap-2">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            {initialPlace ? 'Edit Nearby Place & Pin' : 'Add Nearby Place & Pin'}
          </DialogTitle>
          <DialogDescription className="text-sm text-on-surface-variant">
            Search a landmark or click or drag the pin on the map. Distance and travel time update automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* Quick Place Search */}
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="text"
              placeholder="Search place on map (e.g. De La Salle Zobel, Alabang)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchPlace();
                }
              }}
              className="h-11 bg-surface border-outline rounded-lg text-sm flex-1"
            />
            <Button
              type="button"
              variant="outline"
              disabled={isSearching}
              onClick={handleSearchPlace}
              className="min-h-11 px-4 rounded-lg border-outline bg-surface text-on-surface font-semibold cursor-pointer shrink-0"
            >
              {isSearching ? (
                <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Search className="size-4 text-primary" aria-hidden="true" />
              )}
              Find Pin
            </Button>
          </div>
          {searchError && (
            <p className="text-xs text-red-600">{searchError}</p>
          )}

          {/* Place Name & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="nearby-place-name" className="text-xs font-semibold text-on-surface">
                Place Name
              </FieldLabel>
              <Input
                id="nearby-place-name"
                type="text"
                maxLength={100}
                placeholder={getNearbyCategoryMeta(category).example}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 bg-surface border-outline rounded-lg text-sm"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="nearby-place-category" className="text-xs font-semibold text-on-surface">
                Category
              </FieldLabel>
              <FormSelect
                id="nearby-place-category"
                value={category}
                options={NEARBY_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                placeholder="Select category"
                onValueChange={setCategory}
              />
            </Field>
          </div>

          {/* Interactive Pin Map */}
          <div className="rounded-xl overflow-hidden border border-outline isolate z-0">
            <LocationPinMap
              position={pinPos}
              zoom={15}
              title={name || 'Nearby Place'}
              interactive
              onChange={(nextPos) => handlePinChange(nextPos)}
              extraPins={[
                {
                  category: 'property',
                  label: propertyTitle || 'Property Location',
                  lat: propLat,
                  lng: propLng,
                },
              ]}
              className="h-64 w-full"
            />
          </div>

          {/* Distance, Travel Time & Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field>
              <FieldLabel htmlFor="nearby-distance-km" className="text-xs font-semibold text-on-surface">
                Distance (km)
              </FieldLabel>
              <Input
                id="nearby-distance-km"
                type="number"
                min={0}
                max={200}
                step={0.1}
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="nearby-travel-mins" className="text-xs font-semibold text-on-surface">
                Travel Time (mins)
              </FieldLabel>
              <Input
                id="nearby-travel-mins"
                type="number"
                min={1}
                max={300}
                step={1}
                value={travelMins}
                onChange={(e) => setTravelMins(e.target.value)}
                className="h-11 bg-surface border-outline rounded-lg text-sm tabular-nums"
              />
            </Field>

            <Field>
              <FieldLabel className="text-xs font-semibold text-on-surface">
                Travel Mode
              </FieldLabel>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={travelMode === 'drive' ? 'default' : 'outline'}
                  onClick={() => handleModeChange('drive')}
                  className="min-h-11 rounded-lg cursor-pointer"
                >
                  <Car className="size-4" aria-hidden="true" />
                  Drive
                </Button>
                <Button
                  type="button"
                  variant={travelMode === 'walk' ? 'default' : 'outline'}
                  onClick={() => handleModeChange('walk')}
                  className="min-h-11 rounded-lg cursor-pointer"
                >
                  <Footprints className="size-4" aria-hidden="true" />
                  Walk
                </Button>
              </div>
            </Field>
          </div>
        </div>

        <DialogFooter className="pt-2 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange?.(false)}
            className="min-h-11 px-4 rounded-lg border-outline bg-surface text-on-surface cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!name.trim()}
            onClick={handleSubmit}
            className="min-h-11 px-6 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold cursor-pointer"
          >
            {initialPlace ? 'Save Changes' : 'Add Nearby Place'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
