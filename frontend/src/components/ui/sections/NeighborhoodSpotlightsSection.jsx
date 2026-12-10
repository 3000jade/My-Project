import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { PageContainer } from '@/components/ui/layout/LayoutPrimitives';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_NEIGHBORHOODS_SECTION,
  mergeSectionPayload,
} from '@/components/cms/homepageCmsDefaults';

const NEIGHBORHOOD_STORIES = [
  {
    id: 'cavite',
    tag: 'Label',
    name: 'Location 1',
    location: 'Subtitle',
    tagline: 'Subtitle',
    description: 'Short description.',
    image: null,
    stats: 'Summary',
    supportedTypes: ['house-and-lot', 'townhouse', 'duplex']
  },
  {
    id: 'laguna',
    tag: 'Label',
    name: 'Location 2',
    location: 'Subtitle',
    tagline: 'Subtitle',
    description: 'Short description.',
    image: null,
    stats: 'Summary',
    supportedTypes: ['house-and-lot', 'townhouse', 'duplex']
  },
  {
    id: 'antipolo',
    tag: 'Label',
    name: 'Location 3',
    location: 'Subtitle',
    tagline: 'Subtitle',
    description: 'Short description.',
    image: null,
    stats: 'Summary',
    supportedTypes: ['house-and-lot', 'townhouse']
  },
  {
    id: 'taguig-bgc',
    tag: 'Label',
    name: 'Location 4',
    location: 'Subtitle',
    tagline: 'Subtitle',
    description: 'Short description.',
    image: null,
    stats: 'Summary',
    supportedTypes: ['condominium']
  },
  {
    id: 'quezon-city',
    tag: 'Label',
    name: 'Location 5',
    location: 'Subtitle',
    tagline: 'Subtitle',
    description: 'Short description.',
    image: null,
    stats: 'Summary',
    supportedTypes: ['condominium']
  }
];

export default function NeighborhoodSpotlightsSection() {
  const [sectionData, setSectionData] = useState(DEFAULT_NEIGHBORHOODS_SECTION);
  const [activeId, setActiveId] = useState(DEFAULT_NEIGHBORHOODS_SECTION.items[0]?.id || 'cavite');
  const shouldReduceMotion = useReducedMotion();
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.neighborhoods)
      .then((item) => {
        if (!mounted || !item) return;
        const merged = mergeSectionPayload(item, DEFAULT_NEIGHBORHOODS_SECTION);
        const normalizedItems =
          Array.isArray(merged.items) && merged.items.length > 0
            ? merged.items
            : DEFAULT_NEIGHBORHOODS_SECTION.items;
        setSectionData({ ...merged, items: normalizedItems });
        setActiveId(normalizedItems[0]?.id || '');
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, []);

  const stories = Array.isArray(sectionData.items) && sectionData.items.length > 0
    ? sectionData.items
    : NEIGHBORHOOD_STORIES;

  return (
    <section
      id="neighborhood-spotlights-inner"
      className="w-full bg-background py-12 md:py-16 lg:py-24 border-b border-outline relative z-20 transition-colors duration-500 overflow-hidden font-sans text-on-surface"
    >
      <PageContainer variant="public" className="relative z-10">

        {/* Section Header */}
        <div className="mb-8 md:mb-10 max-w-3xl space-y-3">
          <div className="flex items-center gap-3">
            <span className="w-6 h-0.5 bg-primary" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              {sectionData.subtitle || 'Locations'}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-on-surface tracking-tight leading-tight">
            {sectionData.title || 'Locations'}
          </h2>
          {sectionData.description && (
            <p className="text-sm sm:text-base text-on-surface-variant font-normal leading-relaxed pt-1">
              {sectionData.description}
            </p>
          )}
        </div>

        {/* ─── EXPANDING ACCORDION ─── */}
        <div className="w-full">
          <div className="flex flex-col md:flex-row gap-3 md:gap-4 md:h-128 lg:h-144 w-full">
            <AnimatePresence mode="popLayout">
              {stories.map((hood) => {
                const isActive = activeId === hood.id;

                return (
                  <motion.div
                    key={hood.id}
                    layout={!shouldReduceMotion}
                    initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}
                    onMouseEnter={() => setActiveId(hood.id)}
                    className={`group relative rounded-xl border overflow-hidden transition-all duration-500 select-none flex flex-col justify-between bg-surface ${isActive
                        ? 'min-h-64 sm:min-h-72 md:min-h-0 md:flex-4 shadow-md border-primary'
                        : 'md:flex-1 shadow-xs border-outline hover:shadow-md hover:border-outline-variant'
                      }`}
                  >
                    {/* Location Photo Asset */}
                    <div className="absolute inset-0 w-full h-full bg-surface flex items-center justify-center pointer-events-none">
                      {hood.image ? (
                        <img
                          src={hood.image}
                          alt={hood.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        isActive && (
                          <span className="text-xs font-medium text-on-surface-variant tracking-wide uppercase">
                            Image
                          </span>
                        )
                      )}
                    </div>

                    {/* Primary Interactive Trigger (expands card on tap/click/keyboard) */}
                    <button
                      type="button"
                      onClick={() => setActiveId(hood.id)}
                      aria-expanded={isActive}
                      aria-label={hood.name}
                      className={`relative z-10 w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${isActive
                          ? 'flex-1 p-6 sm:p-8 md:p-10 flex flex-col justify-end bg-gradient-to-t from-surface/95 via-surface/40 to-transparent'
                          : 'h-full min-h-14 px-4 py-3 md:p-4 flex flex-row md:flex-col justify-between md:justify-end items-center gap-3 md:gap-4'
                        }`}
                    >
                      {isActive ? (
                        <h3 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-on-surface leading-tight font-sans pr-0 sm:pr-44">
                          {hood.name}
                        </h3>
                      ) : (
                        <>
                          <span className="text-on-surface-variant group-hover:text-on-surface font-bold text-xs sm:text-sm uppercase tracking-widest whitespace-nowrap transition-colors md:[writing-mode:vertical-rl] md:rotate-180">
                            {hood.name}
                          </span>
                          <span
                            className="size-8 shrink-0 rounded-full bg-surface-variant border border-outline flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-200 shadow-xs"
                            aria-hidden="true"
                          >
                            <ArrowUpRight className="size-4" />
                          </span>
                        </>
                      )}
                    </button>

                    {/* Active CTA Button (sibling to avoid nested buttons) */}
                    {isActive && (
                      <div className="relative md:absolute md:bottom-8 md:right-8 z-20 px-6 pb-6 sm:px-8 sm:pb-8 md:p-0 shrink-0">
                        <button
                          type="button"
                          onClick={() => navigate('/properties', { state: { search: hood.name } })}
                          className="min-h-11 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-surface text-primary shadow-xs border border-outline hover:bg-primary hover:text-white hover:shadow-md transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                        >
                          <span className="text-xs font-bold uppercase tracking-wider font-sans whitespace-nowrap">
                            View properties
                          </span>
                          <ArrowUpRight className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
