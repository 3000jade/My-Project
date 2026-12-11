import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  MapPin,
  ShieldCheck,
  Handshake,
  MessageSquareQuote,
  Award,
  PanelBottom,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Loader2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import PropertyCard from '@/components/ui/cards/PropertyCard';
import CmsMediaField from '@/components/cms/CmsMediaField';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_GALLERY_SECTION,
  DEFAULT_NEIGHBORHOODS_SECTION,
  DEFAULT_BUYER_PROTECTION_SECTION,
  DEFAULT_PARTNERS_SECTION,
  DEFAULT_CLIENT_STORIES_SECTION,
  DEFAULT_AWARDS_SECTION,
  DEFAULT_FOOTER_SECTION,
  mergeSectionPayload,
  isActiveProperty,
} from '@/components/cms/homepageCmsDefaults';

const HOMEPAGE_SECTIONS = [
  { id: 'gallery', slug: HOMEPAGE_CMS_SLUGS.gallery, label: '1. Featured Properties', icon: Building2 },
  { id: 'neighborhoods', slug: HOMEPAGE_CMS_SLUGS.neighborhoods, label: '2. Locations', icon: MapPin },
  { id: 'buyerProtection', slug: HOMEPAGE_CMS_SLUGS.buyerProtection, label: '3. Buyers Guide', icon: ShieldCheck },
  { id: 'partners', slug: HOMEPAGE_CMS_SLUGS.partners, label: '4. Trusted Developers', icon: Handshake },
  { id: 'clientStories', slug: HOMEPAGE_CMS_SLUGS.clientStories, label: '5. Client Stories', icon: MessageSquareQuote },
  { id: 'awards', slug: HOMEPAGE_CMS_SLUGS.awards, label: '6. Awards Showcase', icon: Award },
  { id: 'footer', slug: HOMEPAGE_CMS_SLUGS.footer, label: '7. Site Footer', icon: PanelBottom },
];

function findPageBySlug(contents, slug) {
  return (contents || []).find(
    (item) => item.content_type === 'page' && item.slug === slug
  ) || null;
}

function SaveSectionButton({ label, isSaving, onClick }) {
  return (
    <Button
      type="button"
      disabled={isSaving}
      onClick={onClick}
      className="h-11 px-6 gap-2 bg-primary hover:bg-primary-hover text-white"
    >
      {isSaving ? (
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <Save className="size-4" aria-hidden="true" />
      )}
      <span>{isSaving ? 'Saving...' : label}</span>
    </Button>
  );
}

export default function HomepageSectionEditors({
  contents = [],
  properties = [],
  onSavePageSection,
  onCreateItem,
  onUpdateItem,
  onRequestDelete,
  savingKey = '',
}) {
  const [activeSection, setActiveSection] = useState('gallery');

  const galleryCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.gallery), [contents]);
  const neighborhoodsCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.neighborhoods), [contents]);
  const buyerProtectionCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.buyerProtection), [contents]);
  const partnersCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.partners), [contents]);
  const clientStoriesCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.clientStories), [contents]);
  const awardsCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.awards), [contents]);
  const footerCms = useMemo(() => findPageBySlug(contents, HOMEPAGE_CMS_SLUGS.footer), [contents]);

  const partnerItems = useMemo(
    () =>
      (contents || []).filter(
        (item) => item.content_type === 'partner' && item.payload?.partner_type !== 'bank'
      ),
    [contents]
  );
  const awardItems = useMemo(
    () => (contents || []).filter((item) => item.content_type === 'award'),
    [contents]
  );

  // Local form states synced from CMS data
  const [galleryForm, setGalleryForm] = useState(() => mergeSectionPayload(galleryCms, DEFAULT_GALLERY_SECTION));
  const [propertySearch, setPropertySearch] = useState('');
  const [neighborhoodsForm, setNeighborhoodsForm] = useState(() =>
    mergeSectionPayload(neighborhoodsCms, DEFAULT_NEIGHBORHOODS_SECTION)
  );
  const [protectionForm, setProtectionForm] = useState(() =>
    mergeSectionPayload(buyerProtectionCms, DEFAULT_BUYER_PROTECTION_SECTION)
  );
  const [partnersHeaderForm, setPartnersHeaderForm] = useState(() =>
    mergeSectionPayload(partnersCms, DEFAULT_PARTNERS_SECTION)
  );
  const [newPartner, setNewPartner] = useState({
    title: '',
    website_url: '',
    media_url: '',
  });
  const [storiesForm, setStoriesForm] = useState(() =>
    mergeSectionPayload(clientStoriesCms, DEFAULT_CLIENT_STORIES_SECTION)
  );
  const [awardsHeaderForm, setAwardsHeaderForm] = useState(() =>
    mergeSectionPayload(awardsCms, DEFAULT_AWARDS_SECTION)
  );
  const [newAward, setNewAward] = useState({
    title: '',
    year: String(new Date().getFullYear()),
    organization: '',
    summary: '',
    media_url: '',
  });
  const [footerForm, setFooterForm] = useState(() => mergeSectionPayload(footerCms, DEFAULT_FOOTER_SECTION));

  useEffect(() => {
    setGalleryForm(mergeSectionPayload(galleryCms, DEFAULT_GALLERY_SECTION));
  }, [galleryCms]);
  useEffect(() => {
    setNeighborhoodsForm(mergeSectionPayload(neighborhoodsCms, DEFAULT_NEIGHBORHOODS_SECTION));
  }, [neighborhoodsCms]);
  useEffect(() => {
    setProtectionForm(mergeSectionPayload(buyerProtectionCms, DEFAULT_BUYER_PROTECTION_SECTION));
  }, [buyerProtectionCms]);
  useEffect(() => {
    setPartnersHeaderForm(mergeSectionPayload(partnersCms, DEFAULT_PARTNERS_SECTION));
  }, [partnersCms]);
  useEffect(() => {
    setStoriesForm(mergeSectionPayload(clientStoriesCms, DEFAULT_CLIENT_STORIES_SECTION));
  }, [clientStoriesCms]);
  useEffect(() => {
    setAwardsHeaderForm(mergeSectionPayload(awardsCms, DEFAULT_AWARDS_SECTION));
  }, [awardsCms]);
  useEffect(() => {
    setFooterForm(mergeSectionPayload(footerCms, DEFAULT_FOOTER_SECTION));
  }, [footerCms]);

  const activeProperties = useMemo(
    () => (properties || []).filter(isActiveProperty),
    [properties]
  );

  const filteredProperties = useMemo(() => {
    const query = propertySearch.trim().toLowerCase();
    if (!query) return activeProperties;
    return activeProperties.filter((prop) =>
      `${prop.title || ''} ${prop.city || ''} ${prop.province || ''} ${prop.reference_code || ''}`
        .toLowerCase()
        .includes(query)
    );
  }, [activeProperties, propertySearch]);

  const toggleFeaturedProperty = (propId) => {
    const idStr = String(propId);
    setGalleryForm((prev) => {
      const ids = Array.isArray(prev.featured_property_ids) ? prev.featured_property_ids.map(String) : [];
      const next = ids.includes(idStr) ? ids.filter((id) => id !== idStr) : [...ids, idStr];
      return { ...prev, featured_property_ids: next };
    });
  };

  const moveFeaturedProperty = (index, direction) => {
    setGalleryForm((prev) => {
      const ids = [...(prev.featured_property_ids || [])];
      const target = index + direction;
      if (target < 0 || target >= ids.length) return prev;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      return { ...prev, featured_property_ids: ids };
    });
  };

  const handleAddPartner = async () => {
    if (!newPartner.title.trim()) return;
    await onCreateItem?.({
      content_type: 'partner',
      title: newPartner.title.trim(),
      media_url: newPartner.media_url.trim() || null,
      status: 'PUBLISHED',
      payload: {
        partner_type: 'developer',
        website_url: newPartner.website_url.trim() || '',
      },
    });
    setNewPartner({ title: '', website_url: '', media_url: '' });
  };

  const handleAddAward = async () => {
    if (!newAward.title.trim()) return;
    await onCreateItem?.({
      content_type: 'award',
      title: newAward.title.trim(),
      summary: newAward.summary.trim() || null,
      media_url: newAward.media_url.trim() || null,
      status: 'PUBLISHED',
      payload: {
        year: newAward.year.trim() || String(new Date().getFullYear()),
        organization: newAward.organization.trim() || '',
        featured: true,
      },
    });
    setNewAward({
      title: '',
      year: String(new Date().getFullYear()),
      organization: '',
      summary: '',
      media_url: '',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Section Selector */}
      <Card className="lg:col-span-4 xl:col-span-3 bg-surface border-outline rounded-lg">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-on-surface">
            Homepage Sections
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {HOMEPAGE_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <Button
                key={sec.id}
                type="button"
                variant={isActive ? 'default' : 'ghost'}
                onClick={() => setActiveSection(sec.id)}
                className={
                  isActive
                    ? 'h-11 justify-start gap-2 bg-primary hover:bg-primary-hover text-white'
                    : 'h-11 justify-start gap-2 text-on-surface hover:bg-surface-variant'
                }
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{sec.label}</span>
              </Button>
            );
          })}
        </CardContent>
      </Card>

      {/* Right Active Editor */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-6">
        {/* 1. FEATURED PROPERTIES */}
        {activeSection === 'gallery' && (
          <Card className="bg-surface border-outline rounded-lg">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-on-surface">
                Featured Properties
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="gallery-subtitle">Section Eyebrow</Label>
                  <Input
                    id="gallery-subtitle"
                    value={galleryForm.subtitle}
                    onChange={(e) => setGalleryForm((p) => ({ ...p, subtitle: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gallery-title">Section Title</Label>
                  <Input
                    id="gallery-title"
                    value={galleryForm.title}
                    onChange={(e) => setGalleryForm((p) => ({ ...p, title: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="gallery-desc">Optional Description</Label>
                <Textarea
                  id="gallery-desc"
                  rows={2}
                  value={galleryForm.description || ''}
                  onChange={(e) => setGalleryForm((p) => ({ ...p, description: e.target.value }))}
                  className="bg-surface border-outline"
                />
              </div>

              {/* Selected order preview */}
              {(() => {
                const selectedActiveEntries = (galleryForm.featured_property_ids || [])
                  .map((propId, rawIndex) => ({
                    propId,
                    rawIndex,
                    prop: activeProperties.find((p) => String(p.id) === String(propId)),
                  }))
                  .filter((entry) => Boolean(entry.prop));

                if (selectedActiveEntries.length === 0) return null;

                return (
                  <div className="space-y-2">
                    <Label>Selected Order ({selectedActiveEntries.length})</Label>
                    <div className="space-y-2">
                      {selectedActiveEntries.map(({ propId, rawIndex, prop }, visibleIndex) => {
                        const locStr =
                          typeof prop.location === 'string'
                            ? prop.location
                            : [prop.location?.city, prop.location?.stateOrProvince]
                                .filter(Boolean)
                                .join(', ') ||
                              [prop.city, prop.province].filter(Boolean).join(', ') ||
                              '';
                        const priceStr =
                          prop.formattedPrice ||
                          (Number(prop.price_raw) > 0
                            ? `₱ ${Number(prop.price_raw).toLocaleString('en-PH')}`
                            : typeof prop.price === 'string'
                              ? prop.price
                              : '');

                        return (
                          <div
                            key={propId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-outline bg-surface-variant p-2.5"
                          >
                            <div className="min-w-0 flex flex-col">
                              <span className="text-sm font-semibold text-on-surface truncate">
                                {visibleIndex + 1}. {prop.title || `Property #${propId}`}
                              </span>
                              {(priceStr || locStr) && (
                                <span className="text-xs text-on-surface-variant truncate tabular-nums">
                                  {[priceStr, locStr].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Move property up"
                                disabled={visibleIndex === 0}
                                onClick={() => moveFeaturedProperty(rawIndex, -1)}
                                className="h-11 w-11 border-outline"
                              >
                                <ArrowUp className="size-4" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Move property down"
                                disabled={visibleIndex === selectedActiveEntries.length - 1}
                                onClick={() => moveFeaturedProperty(rawIndex, 1)}
                                className="h-11 w-11 border-outline"
                              >
                                <ArrowDown className="size-4" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Remove featured property"
                                onClick={() => toggleFeaturedProperty(propId)}
                                className="h-11 w-11 border-outline text-red-600"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Property Picker */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <Label htmlFor="gallery-property-search">Select from published listings</Label>
                  <Input
                    id="gallery-property-search"
                    value={propertySearch}
                    onChange={(e) => setPropertySearch(e.target.value)}
                    placeholder="Filter published listings by name or city..."
                    className="h-11 sm:w-72 bg-surface border-outline"
                  />
                </div>
                {filteredProperties.length === 0 ? (
                  <p className="text-sm text-on-surface-variant">
                    No published listings found. Leave empty to show default showcase cards.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredProperties.map((prop) => {
                      const idStr = String(prop.id);
                      const checked = (galleryForm.featured_property_ids || []).map(String).includes(idStr);
                      return (
                        <PropertyCard
                          key={idStr}
                          property={prop}
                          isSelected={checked}
                          selectionMode
                          onSelect={() => toggleFeaturedProperty(idStr)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t border-outline pt-4">
              <SaveSectionButton
                label="Save Featured Properties"
                isSaving={savingKey === HOMEPAGE_CMS_SLUGS.gallery}
                onClick={() =>
                  onSavePageSection?.(HOMEPAGE_CMS_SLUGS.gallery, {
                    title: galleryForm.title,
                    summary: galleryForm.description,
                    payload: galleryForm,
                  })
                }
              />
            </CardFooter>
          </Card>
        )}

        {/* 2. LOCATIONS */}
        {activeSection === 'neighborhoods' && (
          <Card className="bg-surface border-outline rounded-lg">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-on-surface">
                Locations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="hood-subtitle">Section Eyebrow</Label>
                  <Input
                    id="hood-subtitle"
                    value={neighborhoodsForm.subtitle}
                    onChange={(e) => setNeighborhoodsForm((p) => ({ ...p, subtitle: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="hood-title">Section Title</Label>
                  <Input
                    id="hood-title"
                    value={neighborhoodsForm.title}
                    onChange={(e) => setNeighborhoodsForm((p) => ({ ...p, title: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="hood-desc">Description</Label>
                <Textarea
                  id="hood-desc"
                  rows={2}
                  value={neighborhoodsForm.description || ''}
                  onChange={(e) => setNeighborhoodsForm((p) => ({ ...p, description: e.target.value }))}
                  className="bg-surface border-outline"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Label>Locations ({(neighborhoodsForm.items || []).length})</Label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setNeighborhoodsForm((p) => ({
                        ...p,
                        items: [
                          ...(p.items || []),
                          {
                            id: `location-${Date.now()}`,
                            tag: 'Featured Area',
                            name: 'New Location',
                            location: 'Metro Manila',
                            tagline: '',
                            description: '',
                            image: '',
                            stats: '',
                          },
                        ],
                      }))
                    }
                    className="h-11 px-4 gap-2 border-outline"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Add Location</span>
                  </Button>
                </div>

                {(neighborhoodsForm.items || []).map((hood, idx) => (
                  <div key={hood.id || idx} className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs">
                        Location {idx + 1}
                      </Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Remove location ${idx + 1}`}
                        onClick={() =>
                          setNeighborhoodsForm((p) => ({
                            ...p,
                            items: p.items.filter((_, i) => i !== idx),
                          }))
                        }
                        className="h-11 w-11 border-outline text-red-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Location Name</Label>
                        <Input
                          value={hood.name || ''}
                          onChange={(e) =>
                            setNeighborhoodsForm((p) => ({
                              ...p,
                              items: p.items.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Highlight Tag</Label>
                        <Input
                          value={hood.tag || ''}
                          onChange={(e) =>
                            setNeighborhoodsForm((p) => ({
                              ...p,
                              items: p.items.map((item, i) =>
                                i === idx ? { ...item, tag: e.target.value } : item
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Area Subtitle</Label>
                        <Input
                          value={hood.location || ''}
                          onChange={(e) =>
                            setNeighborhoodsForm((p) => ({
                              ...p,
                              items: p.items.map((item, i) =>
                                i === idx ? { ...item, location: e.target.value } : item
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Summary Stat</Label>
                        <Input
                          value={hood.stats || ''}
                          onChange={(e) =>
                            setNeighborhoodsForm((p) => ({
                              ...p,
                              items: p.items.map((item, i) =>
                                i === idx ? { ...item, stats: e.target.value } : item
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Short Description</Label>
                      <Textarea
                        rows={2}
                        value={hood.description || ''}
                        onChange={(e) =>
                          setNeighborhoodsForm((p) => ({
                            ...p,
                            items: p.items.map((item, i) =>
                              i === idx ? { ...item, description: e.target.value } : item
                            ),
                          }))
                        }
                        className="bg-surface border-outline"
                      />
                    </div>
                    <CmsMediaField
                      id={`hood-img-${idx}`}
                      label="Location Photo"
                      value={hood.image || ''}
                      onChange={(url) =>
                        setNeighborhoodsForm((p) => ({
                          ...p,
                          items: p.items.map((item, i) =>
                            i === idx ? { ...item, image: url } : item
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t border-outline pt-4">
              <SaveSectionButton
                label="Save Locations"
                isSaving={savingKey === HOMEPAGE_CMS_SLUGS.neighborhoods}
                onClick={() =>
                  onSavePageSection?.(HOMEPAGE_CMS_SLUGS.neighborhoods, {
                    title: neighborhoodsForm.title,
                    summary: neighborhoodsForm.description,
                    payload: neighborhoodsForm,
                  })
                }
              />
            </CardFooter>
          </Card>
        )}

        {/* 3. BUYERS GUIDE */}
        {activeSection === 'buyerProtection' && (
          <Card className="bg-surface border-outline rounded-lg">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-on-surface">
                Buyers Guide
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="bp-subtitle">Section Eyebrow</Label>
                  <Input
                    id="bp-subtitle"
                    value={protectionForm.subtitle}
                    onChange={(e) => setProtectionForm((p) => ({ ...p, subtitle: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bp-title">Section Title</Label>
                  <Input
                    id="bp-title"
                    value={protectionForm.title}
                    onChange={(e) => setProtectionForm((p) => ({ ...p, title: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bp-desc">Description</Label>
                <Textarea
                  id="bp-desc"
                  rows={2}
                  value={protectionForm.description || ''}
                  onChange={(e) => setProtectionForm((p) => ({ ...p, description: e.target.value }))}
                  className="bg-surface border-outline"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Label>Steps ({(protectionForm.steps || []).length})</Label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setProtectionForm((p) => {
                        const nextNum = String((p.steps || []).length + 1).padStart(2, '0');
                        return {
                          ...p,
                          steps: [
                            ...(p.steps || []),
                            {
                              id: `step-${Date.now()}`,
                              number: nextNum,
                              badge: 'Step Label',
                              title: `Step ${nextNum}`,
                              shortDesc: '',
                              extendedDesc: '',
                              stats: [
                                { label: 'Metric 1', value: '--' },
                                { label: 'Metric 2', value: '--' },
                              ],
                            },
                          ],
                        };
                      })
                    }
                    className="h-11 px-4 gap-2 border-outline"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Add Step</span>
                  </Button>
                </div>

                {(protectionForm.steps || []).map((step, idx) => (
                  <div key={step.id || idx} className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs">
                        Step {String(idx + 1).padStart(2, '0')}
                      </Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Remove step ${idx + 1}`}
                        onClick={() =>
                          setProtectionForm((p) => ({
                            ...p,
                            steps: p.steps.filter((_, i) => i !== idx),
                          }))
                        }
                        className="h-11 w-11 border-outline text-red-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Badge Label</Label>
                        <Input
                          value={step.badge || ''}
                          onChange={(e) =>
                            setProtectionForm((p) => ({
                              ...p,
                              steps: p.steps.map((s, i) =>
                                i === idx ? { ...s, badge: e.target.value } : s
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Step Title</Label>
                        <Input
                          value={step.title || ''}
                          onChange={(e) =>
                            setProtectionForm((p) => ({
                              ...p,
                              steps: p.steps.map((s, i) =>
                                i === idx ? { ...s, title: e.target.value } : s
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Short Summary</Label>
                      <Input
                        value={step.shortDesc || ''}
                        onChange={(e) =>
                          setProtectionForm((p) => ({
                            ...p,
                            steps: p.steps.map((s, i) =>
                              i === idx ? { ...s, shortDesc: e.target.value } : s
                            ),
                          }))
                        }
                        className="h-11 bg-surface border-outline"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Detailed Description</Label>
                      <Textarea
                        rows={2}
                        value={step.extendedDesc || ''}
                        onChange={(e) =>
                          setProtectionForm((p) => ({
                            ...p,
                            steps: p.steps.map((s, i) =>
                              i === idx ? { ...s, extendedDesc: e.target.value } : s
                            ),
                          }))
                        }
                        className="bg-surface border-outline"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t border-outline pt-4">
              <SaveSectionButton
                label="Save Buyers Guide"
                isSaving={savingKey === HOMEPAGE_CMS_SLUGS.buyerProtection}
                onClick={() =>
                  onSavePageSection?.(HOMEPAGE_CMS_SLUGS.buyerProtection, {
                    title: protectionForm.title,
                    summary: protectionForm.description,
                    payload: protectionForm,
                  })
                }
              />
            </CardFooter>
          </Card>
        )}

        {/* 4. TRUSTED DEVELOPERS */}
        {activeSection === 'partners' && (
          <div className="space-y-6">
            <Card className="bg-surface border-outline rounded-lg">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-on-surface">
                  Trusted Developers Heading
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="partners-subtitle">Section Eyebrow</Label>
                    <Input
                      id="partners-subtitle"
                      value={partnersHeaderForm.subtitle}
                      onChange={(e) => setPartnersHeaderForm((p) => ({ ...p, subtitle: e.target.value }))}
                      className="h-11 bg-surface border-outline"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="partners-title">Section Title</Label>
                    <Input
                      id="partners-title"
                      value={partnersHeaderForm.title}
                      onChange={(e) => setPartnersHeaderForm((p) => ({ ...p, title: e.target.value }))}
                      className="h-11 bg-surface border-outline"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="partners-desc">Description</Label>
                  <Textarea
                    id="partners-desc"
                    rows={2}
                    value={partnersHeaderForm.description || ''}
                    onChange={(e) => setPartnersHeaderForm((p) => ({ ...p, description: e.target.value }))}
                    className="bg-surface border-outline"
                  />
                </div>
              </CardContent>
              <CardFooter className="justify-end border-t border-outline pt-4">
                <SaveSectionButton
                  label="Save Developers Heading"
                  isSaving={savingKey === HOMEPAGE_CMS_SLUGS.partners}
                  onClick={() =>
                    onSavePageSection?.(HOMEPAGE_CMS_SLUGS.partners, {
                      title: partnersHeaderForm.title,
                      summary: partnersHeaderForm.description,
                      payload: partnersHeaderForm,
                    })
                  }
                />
              </CardFooter>
            </Card>

            <Card className="bg-surface border-outline rounded-lg">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-on-surface">
                  Developer Partners ({partnerItems.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
                  <h3 className="text-base font-semibold text-on-surface">Add Developer</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="new-partner-name">Developer Name</Label>
                      <Input
                        id="new-partner-name"
                        value={newPartner.title}
                        onChange={(e) => setNewPartner((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g. Ayala Land"
                        className="h-11 bg-surface border-outline"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-partner-url">Website URL (optional)</Label>
                      <Input
                        id="new-partner-url"
                        value={newPartner.website_url}
                        onChange={(e) => setNewPartner((p) => ({ ...p, website_url: e.target.value }))}
                        placeholder="https://..."
                        className="h-11 bg-surface border-outline"
                      />
                    </div>
                  </div>
                  <CmsMediaField
                    id="new-partner-logo"
                    label="Logo Image"
                    value={newPartner.media_url}
                    onChange={(url) => setNewPartner((p) => ({ ...p, media_url: url }))}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!newPartner.title.trim() || savingKey === 'create-partner'}
                    onClick={handleAddPartner}
                    className="h-11 px-4 gap-2 border-outline"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Add Developer</span>
                  </Button>
                </div>

                {partnerItems.length > 0 && (
                  <div className="space-y-2">
                    {partnerItems.map((partner) => (
                      <div
                        key={partner.id}
                        className="flex items-center justify-between gap-4 rounded-lg border border-outline p-4 bg-surface"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          {partner.media_url && (
                            <img
                              src={partner.media_url}
                              alt={partner.title}
                              className="h-10 w-16 object-contain rounded-sm border border-outline p-1"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-on-surface truncate">{partner.title}</p>
                            <Badge variant="outline" className="text-xs mt-1">
                              Developer
                            </Badge>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Delete ${partner.title}`}
                          onClick={() => onRequestDelete?.(partner)}
                          className="h-11 w-11 border-outline text-red-600 shrink-0"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* 5. CLIENT STORIES */}
        {activeSection === 'clientStories' && (
          <Card className="bg-surface border-outline rounded-lg">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-on-surface">
                Client Stories
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="stories-subtitle">Section Eyebrow</Label>
                  <Input
                    id="stories-subtitle"
                    value={storiesForm.subtitle}
                    onChange={(e) => setStoriesForm((p) => ({ ...p, subtitle: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="stories-title">Section Title</Label>
                  <Input
                    id="stories-title"
                    value={storiesForm.title}
                    onChange={(e) => setStoriesForm((p) => ({ ...p, title: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Label>Client Quotes ({(storiesForm.stories || []).length})</Label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setStoriesForm((p) => ({
                        ...p,
                        stories: [
                          ...(p.stories || []),
                          {
                            id: `story-${Date.now()}`,
                            quote: '',
                            author: '',
                            location: '',
                          },
                        ],
                      }))
                    }
                    className="h-11 px-4 gap-2 border-outline"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Add Story</span>
                  </Button>
                </div>

                {(storiesForm.stories || []).map((story, idx) => (
                  <div key={story.id || idx} className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs">
                        Story {idx + 1}
                      </Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Remove story ${idx + 1}`}
                        onClick={() =>
                          setStoriesForm((p) => ({
                            ...p,
                            stories: p.stories.filter((_, i) => i !== idx),
                          }))
                        }
                        className="h-11 w-11 border-outline text-red-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <Label>Quote</Label>
                      <Textarea
                        rows={2}
                        value={story.quote || ''}
                        onChange={(e) =>
                          setStoriesForm((p) => ({
                            ...p,
                            stories: p.stories.map((s, i) =>
                              i === idx ? { ...s, quote: e.target.value } : s
                            ),
                          }))
                        }
                        className="bg-surface border-outline"
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Client Name</Label>
                        <Input
                          value={story.author || ''}
                          onChange={(e) =>
                            setStoriesForm((p) => ({
                              ...p,
                              stories: p.stories.map((s, i) =>
                                i === idx ? { ...s, author: e.target.value } : s
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Client Location</Label>
                        <Input
                          value={story.location || ''}
                          onChange={(e) =>
                            setStoriesForm((p) => ({
                              ...p,
                              stories: p.stories.map((s, i) =>
                                i === idx ? { ...s, location: e.target.value } : s
                              ),
                            }))
                          }
                          className="h-11 bg-surface border-outline"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t border-outline pt-4">
              <SaveSectionButton
                label="Save Client Stories"
                isSaving={savingKey === HOMEPAGE_CMS_SLUGS.clientStories}
                onClick={() =>
                  onSavePageSection?.(HOMEPAGE_CMS_SLUGS.clientStories, {
                    title: storiesForm.title,
                    payload: storiesForm,
                  })
                }
              />
            </CardFooter>
          </Card>
        )}

        {/* 6. AWARDS SHOWCASE */}
        {activeSection === 'awards' && (
          <div className="space-y-6">
            <Card className="bg-surface border-outline rounded-lg">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-on-surface">
                  Awards Showcase Heading
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="awards-title">Section Title</Label>
                  <Input
                    id="awards-title"
                    value={awardsHeaderForm.title}
                    onChange={(e) => setAwardsHeaderForm((p) => ({ ...p, title: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="awards-desc">Description</Label>
                  <Textarea
                    id="awards-desc"
                    rows={2}
                    value={awardsHeaderForm.description || ''}
                    onChange={(e) => setAwardsHeaderForm((p) => ({ ...p, description: e.target.value }))}
                    className="bg-surface border-outline"
                  />
                </div>
              </CardContent>
              <CardFooter className="justify-end border-t border-outline pt-4">
                <SaveSectionButton
                  label="Save Awards Heading"
                  isSaving={savingKey === HOMEPAGE_CMS_SLUGS.awards}
                  onClick={() =>
                    onSavePageSection?.(HOMEPAGE_CMS_SLUGS.awards, {
                      title: awardsHeaderForm.title,
                      summary: awardsHeaderForm.description,
                      payload: awardsHeaderForm,
                    })
                  }
                />
              </CardFooter>
            </Card>

            <Card className="bg-surface border-outline rounded-lg">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-on-surface">
                  Awards & Honors ({awardItems.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
                  <h3 className="text-base font-semibold text-on-surface">Add Award</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="new-award-title">Award Title</Label>
                      <Input
                        id="new-award-title"
                        value={newAward.title}
                        onChange={(e) => setNewAward((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g. Top Realty Brokerage"
                        className="h-11 bg-surface border-outline"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-award-year">Year</Label>
                      <Input
                        id="new-award-year"
                        value={newAward.year}
                        onChange={(e) => setNewAward((p) => ({ ...p, year: e.target.value }))}
                        className="h-11 bg-surface border-outline"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-award-org">Issuing Organization</Label>
                    <Input
                      id="new-award-org"
                      value={newAward.organization}
                      onChange={(e) => setNewAward((p) => ({ ...p, organization: e.target.value }))}
                      placeholder="e.g. Ayala Land"
                      className="h-11 bg-surface border-outline"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-award-summary">Short Caption</Label>
                    <Input
                      id="new-award-summary"
                      value={newAward.summary}
                      onChange={(e) => setNewAward((p) => ({ ...p, summary: e.target.value }))}
                      className="h-11 bg-surface border-outline"
                    />
                  </div>
                  <CmsMediaField
                    id="new-award-media"
                    label="Award Photo"
                    value={newAward.media_url}
                    onChange={(url) => setNewAward((p) => ({ ...p, media_url: url }))}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!newAward.title.trim() || savingKey === 'create-award'}
                    onClick={handleAddAward}
                    className="h-11 px-4 gap-2 border-outline"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Add Award</span>
                  </Button>
                </div>

                {awardItems.length > 0 && (
                  <div className="space-y-2">
                    {awardItems.map((award) => (
                      <div
                        key={award.id}
                        className="flex items-center justify-between gap-4 rounded-lg border border-outline p-4 bg-surface"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface truncate">
                            {award.payload?.year ? `${award.payload.year} · ` : ''}
                            {award.title}
                          </p>
                          {award.payload?.organization && (
                            <p className="text-xs text-on-surface-variant truncate">
                              {award.payload.organization}
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Delete ${award.title}`}
                          onClick={() => onRequestDelete?.(award)}
                          className="h-11 w-11 border-outline text-red-600 shrink-0"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* 7. SITE FOOTER */}
        {activeSection === 'footer' && (
          <Card className="bg-surface border-outline rounded-lg">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-on-surface">
                Site Footer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="footer-company">Company Name</Label>
                  <Input
                    id="footer-company"
                    value={footerForm.company_name}
                    onChange={(e) => setFooterForm((p) => ({ ...p, company_name: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="footer-accreditation">Accreditation Badge</Label>
                  <Input
                    id="footer-accreditation"
                    value={footerForm.accreditation}
                    onChange={(e) => setFooterForm((p) => ({ ...p, accreditation: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="footer-address">Main Address</Label>
                <Input
                  id="footer-address"
                  value={footerForm.address}
                  onChange={(e) => setFooterForm((p) => ({ ...p, address: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="footer-phone">Phone Number</Label>
                  <Input
                    id="footer-phone"
                    value={footerForm.phone}
                    onChange={(e) => setFooterForm((p) => ({ ...p, phone: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="footer-email">Email Address</Label>
                  <Input
                    id="footer-email"
                    value={footerForm.email}
                    onChange={(e) => setFooterForm((p) => ({ ...p, email: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="footer-hours">Office Hours</Label>
                  <Input
                    id="footer-hours"
                    value={footerForm.office_hours}
                    onChange={(e) => setFooterForm((p) => ({ ...p, office_hours: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="footer-branches">Branches Summary</Label>
                  <Input
                    id="footer-branches"
                    value={footerForm.branches_summary}
                    onChange={(e) => setFooterForm((p) => ({ ...p, branches_summary: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="footer-website">Official Website URL</Label>
                  <Input
                    id="footer-website"
                    value={footerForm.website_url}
                    onChange={(e) => setFooterForm((p) => ({ ...p, website_url: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="footer-join">Join Our Team URL</Label>
                  <Input
                    id="footer-join"
                    value={footerForm.join_url}
                    onChange={(e) => setFooterForm((p) => ({ ...p, join_url: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="footer-youtube">YouTube URL</Label>
                  <Input
                    id="footer-youtube"
                    value={footerForm.youtube_url}
                    onChange={(e) => setFooterForm((p) => ({ ...p, youtube_url: e.target.value }))}
                    className="h-11 bg-surface border-outline"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="footer-copyright">Copyright Text</Label>
                <Input
                  id="footer-copyright"
                  value={footerForm.copyright_text}
                  onChange={(e) => setFooterForm((p) => ({ ...p, copyright_text: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t border-outline pt-4">
              <SaveSectionButton
                label="Save Site Footer"
                isSaving={savingKey === HOMEPAGE_CMS_SLUGS.footer}
                onClick={() =>
                  onSavePageSection?.(HOMEPAGE_CMS_SLUGS.footer, {
                    title: footerForm.company_name,
                    payload: footerForm,
                  })
                }
              />
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}
