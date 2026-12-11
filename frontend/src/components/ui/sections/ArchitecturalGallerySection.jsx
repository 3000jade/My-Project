import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import useEmblaCarousel from 'embla-carousel-react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Building2 } from 'lucide-react';
import PropertyCard from '../cards/PropertyCard';
import { PageContainer } from '@/components/ui/layout/LayoutPrimitives';
import { buttonVariants } from '@/components/ui/button';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/utils/cn';
import cmsService from '@/services/cmsService';
import propertyService from '@/services/propertyService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_GALLERY_SECTION,
  mergeSectionPayload,
  mapPropertyToGalleryCard,
  resolveFeaturedProperties,
  extractPropertiesList,
} from '@/components/cms/homepageCmsDefaults';

function toPropertyCardProps(item) {
  return {
    ...item,
    ref_code: item.refCode,
    transactionType: item.status,
    propertyType: item.propertySubType,
    beds: item.specs?.match(/(\d+(?:\.\d+)?)\s*Bed/i)?.[1] ?? null,
    baths: item.specs?.match(/(\d+(?:\.\d+)?)\s*Bath/i)?.[1] ?? null,
    parking: item.parking?.replace(/\s*Cars?/i, '') ?? null,
    agentName: item.agentName || 'Human Shelter Realty',
    isFeatured: true,
  };
}

export default function ArchitecturalGallerySection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState([]);
  const [visibleRange, setVisibleRange] = useState({ first: 1, last: 3 });
  const [isPaused, setIsPaused] = useState(false);
  const [sectionData, setSectionData] = useState(DEFAULT_GALLERY_SECTION);
  const [displayItems, setDisplayItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    let mounted = true;
    Promise.all([
      cmsService.getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.gallery).catch(() => null),
      propertyService.getProperties({ limit: 50 }).catch(() => []),
    ])
      .then(([cmsItem, propertiesList]) => {
        if (!mounted) return;
        const merged = mergeSectionPayload(cmsItem, DEFAULT_GALLERY_SECTION);
        setSectionData(merged);

        const rawProperties = extractPropertiesList(propertiesList);
        const featured = resolveFeaturedProperties(rawProperties, merged.featured_property_ids);
        setDisplayItems(featured.map(mapPropertyToGalleryCard));
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // True continuous sliding carousel track with loop and responsive 3x1 columns
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: 'start',
    duration: 38,
    breakpoints: {
      '(min-width: 1024px)': { slidesToScroll: 1 },
      '(min-width: 768px)': { slidesToScroll: 1 },
      '(max-width: 767px)': { slidesToScroll: 1 },
    }
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback((index) => {
    if (emblaApi) emblaApi.scrollTo(index);
  }, [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
    const inView = emblaApi.slidesInView();
    if (inView.length > 0) {
      setVisibleRange({ first: inView[0] + 1, last: inView[inView.length - 1] + 1 });
    }
  }, [emblaApi]);

  const onInit = useCallback(() => {
    if (!emblaApi) return;
    setScrollSnaps(emblaApi.scrollSnapList());
    setSelectedIndex(emblaApi.selectedScrollSnap());
    const inView = emblaApi.slidesInView();
    if (inView.length > 0) {
      setVisibleRange({ first: inView[0] + 1, last: inView[inView.length - 1] + 1 });
    }
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onInit();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onInit);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onInit);
    };
  }, [emblaApi, onInit, onSelect]);

  // 20-second automatic timer triggering next images coming from the right
  useEffect(() => {
    if (!emblaApi || isPaused || shouldReduceMotion) return;
    const timer = setInterval(() => {
      emblaApi.scrollNext();
    }, 20000);

    return () => clearInterval(timer);
  }, [emblaApi, isPaused, shouldReduceMotion]);

  return (
    <section
      id="gallery-exhibition"
      className="w-full bg-surface py-12 md:py-16 lg:py-24 border-b border-outline relative z-20 text-on-surface transition-colors duration-500"
    >
      <PageContainer variant="public" className="font-sans">

        {/* Section Masthead */}
        <div className="mb-8 md:mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="w-6 h-0.5 bg-primary" />
              <span className="text-xs font-bold tracking-widest text-primary uppercase font-sans">
                {sectionData.subtitle || 'Gallery'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-sans font-extrabold text-on-surface tracking-tight">
              {sectionData.title || 'Featured Properties'}
            </h2>
            {sectionData.description && (
              <p className="text-sm text-on-surface-variant max-w-2xl">
                {sectionData.description}
              </p>
            )}
          </div>

          {/* Micro Telemetry Counter & Mobile/Tablet Controls */}
          {displayItems.length > 0 && (
            <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
              <span className="text-xs font-sans tabular-nums font-semibold uppercase tracking-wider text-on-surface-variant">
                {visibleRange.first === visibleRange.last
                  ? String(visibleRange.first).padStart(2, '0')
                  : `${String(visibleRange.first).padStart(2, '0')} - ${String(visibleRange.last).padStart(2, '0')}`} / {String(displayItems.length).padStart(2, '0')} PROPERTIES
              </span>

              <div className="flex xl:hidden items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={scrollPrev}
                  aria-label="Previous properties"
                  className="min-h-11 min-w-11 rounded-full bg-surface border border-outline shadow-xs text-primary hover:bg-primary hover:text-white flex items-center justify-center transition-colors duration-200 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                >
                  <IconChevronLeft size={20} stroke={2.5} />
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="Next properties"
                  className="min-h-11 min-w-11 rounded-full bg-surface border border-outline shadow-xs text-primary hover:bg-primary hover:text-white flex items-center justify-center transition-colors duration-200 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                >
                  <IconChevronRight size={20} stroke={2.5} />
                </button>
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 py-3">
            {[0, 1, 2].map((idx) => (
              <Skeleton key={idx} className="h-96 w-full rounded-xl bg-surface-variant" />
            ))}
          </div>
        ) : displayItems.length === 0 ? (
          <div
            data-testid="featured-properties-empty-state"
            className="flex flex-col gap-6"
          >
            {/* Property Placeholder Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-dashed border-outline-variant bg-background overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-surface-variant/70 flex flex-col items-center justify-center gap-2 text-on-surface-variant/60">
                    <Building2 className="size-8 stroke-[1.5]" />
                    <span className="text-xs font-medium">Featured Listing Slot</span>
                  </div>
                  <div className="p-4 flex flex-col gap-2.5">
                    <div className="h-4 w-28 rounded-sm bg-surface-variant" />
                    <div className="h-4 w-3/4 rounded-sm bg-surface-variant/80" />
                    <div className="h-3 w-1/2 rounded-sm bg-surface-variant/60" />
                  </div>
                </div>
              ))}
            </div>

            <Empty className="bg-background border border-outline rounded-xl py-8 px-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 className="text-primary" />
                </EmptyMedia>
                <EmptyTitle>No Featured Properties Selected</EmptyTitle>
                <EmptyDescription>
                  Featured listings selected for the homepage showcase will appear here.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Link
                  to="/properties"
                  className={cn(
                    buttonVariants({ variant: 'default' }),
                    'min-h-11 px-5 rounded-lg normal-case tracking-normal text-sm font-semibold'
                  )}
                >
                  Browse All Properties
                </Link>
              </EmptyContent>
            </Empty>
          </div>
        ) : (
          <>
            {/* 3x1 CAROUSEL STAGE (FLANKED BY LEFT & RIGHT BUTTONS ON WIDE DESKTOP) */}
            <div
              className="relative w-full"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
            >
              {/* Left Navigation Arrow Button (Desktop) */}
              <button
                type="button"
                onClick={scrollPrev}
                aria-label="Previous properties"
                className="hidden xl:flex absolute -left-5 top-1/2 -translate-y-1/2 z-30 min-h-11 min-w-11 size-12 rounded-full bg-surface/95 backdrop-blur-md border border-outline shadow-xs text-primary hover:bg-primary hover:text-white items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              >
                <IconChevronLeft size={22} stroke={2.5} className="group-hover:-translate-x-0.5 transition-transform duration-200" />
              </button>

              {/* Right Navigation Arrow Button (Desktop) */}
              <button
                type="button"
                onClick={scrollNext}
                aria-label="Next properties"
                className="hidden xl:flex absolute -right-5 top-1/2 -translate-y-1/2 z-30 min-h-11 min-w-11 size-12 rounded-full bg-surface/95 backdrop-blur-md border border-outline shadow-xs text-primary hover:bg-primary hover:text-white items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              >
                <IconChevronRight size={22} stroke={2.5} className="group-hover:translate-x-0.5 transition-transform duration-200" />
              </button>

              {/* True Sliding Carousel Viewport */}
              <div className="overflow-hidden py-3 px-1 cursor-grab active:cursor-grabbing" ref={emblaRef}>
                <div className="flex -ml-4 md:-ml-6 touch-pan-y">
                  {displayItems.map((item) => (
                    <div
                      key={item.id}
                      className="pl-4 md:pl-6 min-w-0 basis-11/12 sm:basis-1/2 lg:basis-1/3 shrink-0"
                    >
                      <PropertyCard property={toPropertyCardProps(item)} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* PAGINATION DOTS */}
            <div className="mt-6 md:mt-8 flex flex-col items-center gap-2">
              <div className="flex items-center gap-1">
                {(scrollSnaps.length ? scrollSnaps : [0, 1, 2]).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => scrollTo(i)}
                    aria-label={`Go to property group ${i + 1}`}
                    className="min-h-11 min-w-11 flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    <span
                      className={`relative block h-2 rounded-full transition-all duration-300 ${
                        selectedIndex === i
                          ? 'w-8 bg-primary'
                          : 'w-2 bg-outline hover:bg-outline-variant'
                      }`}
                    >
                      {selectedIndex === i && !shouldReduceMotion && (
                        <motion.span
                          layoutId="activeFeatureDot"
                          className="absolute inset-0 bg-primary rounded-full"
                          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                        />
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

      </PageContainer>
    </section>
  );
}
