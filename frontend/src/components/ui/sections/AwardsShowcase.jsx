import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PageContainer } from '@/components/ui/layout/LayoutPrimitives';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_AWARDS_SECTION,
  mergeSectionPayload,
} from '@/components/cms/homepageCmsDefaults';

const AWARDS = [
  { 
    id: 1, 
    type: 'image', 
    src: null, 
    title: 'Slide 1',
    description: 'Short description.'
  },
  { 
    id: 2, 
    type: 'video', 
    src: null, 
    title: 'Slide 2',
    description: 'Short description.'
  },
  { 
    id: 3, 
    type: 'image', 
    src: null, 
    title: 'Slide 3',
    description: 'Short description.'
  },
  { 
    id: 4, 
    type: 'image', 
    src: null, 
    title: 'Slide 4',
    description: 'Short description.'
  },
  { 
    id: 5, 
    type: 'video', 
    src: null, 
    title: 'Slide 5',
    description: 'Short description.'
  },
];

const AWARDS_LIST = [
  { id: 1, year: '20XX', title: 'Item 1', organization: 'Organization' },
  { id: 2, year: '20XX', title: 'Item 2', organization: 'Organization' },
  { id: 3, year: '20XX', title: 'Item 3', organization: 'Organization' },
  { id: 4, year: '20XX', title: 'Item 4', organization: 'Organization' },
  { id: 5, year: '20XX', title: 'Item 5', organization: 'Organization' },
  { id: 6, year: '20XX', title: 'Item 6', organization: 'Organization' },
];

export default function AwardsShowcase() {
  const shouldReduceMotion = useReducedMotion();
  const touchStartXRef = useRef(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [cmsAwards, setCmsAwards] = useState([]);
  const [sectionData, setSectionData] = useState(DEFAULT_AWARDS_SECTION);

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContents('award')
      .then((items) => {
        if (mounted && Array.isArray(items)) {
          setCmsAwards(items);
        }
      })
      .catch(() => {});

    cmsService
      .getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.awards)
      .then((item) => {
        if (mounted && item) {
          setSectionData(mergeSectionPayload(item, DEFAULT_AWARDS_SECTION));
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const honorsList =
    cmsAwards.length > 0
      ? cmsAwards.map((item) => ({
          id: item.id,
          year: item.payload?.year || '',
          title: item.title,
          organization: item.payload?.organization || '',
        }))
      : AWARDS_LIST;

  const featuredCmsSlides =
    cmsAwards.length > 0
      ? cmsAwards
          .filter((item) => item.media_url && item.payload?.featured !== false)
          .map((item) => ({
            id: item.id,
            type: item.payload?.media_type === 'video' ? 'video' : 'image',
            src: item.media_url,
            title: item.title,
            description: item.summary || item.payload?.organization || '',
          }))
      : [];

  const slides = featuredCmsSlides.length > 0 ? featuredCmsSlides : AWARDS;
  const activeIndex = slides.length > 0 ? currentIndex % slides.length : 0;

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX < 0) {
      handleNext();
    } else {
      handlePrev();
    }
  };

  // Helper to determine position relative to center
  const getIndexOffset = (index) => {
    const diff = index - activeIndex;
    if (diff === 0) return 0;

    // Normalize to handle wrapping
    if (diff > slides.length / 2) return diff - slides.length;
    if (diff < -slides.length / 2) return diff + slides.length;

    return diff;
  };

  return (
    <section className="py-12 md:py-16 lg:py-24 bg-surface border-t border-outline overflow-hidden text-on-surface">
      <PageContainer variant="public" className="text-center mb-10 md:mb-12">
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-extrabold text-on-surface mb-4 uppercase tracking-tight">
          {sectionData.title || 'Section Title'}
        </h2>
        <p className="text-on-surface-variant max-w-2xl mx-auto text-sm md:text-base">
          {sectionData.description || 'Section description.'}
        </p>
      </PageContainer>

      <div
        className="relative w-full h-80 sm:h-96 md:h-112 lg:h-128 flex items-center justify-center"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence initial={false}>
          {slides.map((award, index) => {
            const offset = getIndexOffset(index);
            const isCenter = offset === 0;
            const isVisible = Math.abs(offset) <= 1; // Only render center and 1 on each side

            if (!isVisible) return null;

            return (
              <motion.div
                key={award.id}
                className="absolute w-11/12 sm:w-4/5 lg:w-3/5 max-w-4xl h-full rounded-xl overflow-hidden shadow-md bg-surface border border-outline"
                initial={
                  shouldReduceMotion
                    ? false
                    : {
                        x: offset * 100 + '%',
                        scale: 0.85,
                        opacity: 1,
                        zIndex: 10 - Math.abs(offset),
                      }
                }
                animate={{
                  x: offset * 95 + '%',
                  scale: isCenter ? 1 : 0.85,
                  opacity: 1,
                  zIndex: isCenter ? 20 : 10,
                }}
                exit={
                  shouldReduceMotion
                    ? undefined
                    : {
                        opacity: 0,
                        scale: 0.85,
                        zIndex: 0,
                      }
                }
                transition={{ duration: shouldReduceMotion ? 0 : 0.55, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  transformOrigin: 'center center',
                }}
              >
                {award.src ? (
                  award.type === 'video' ? (
                    <video
                      src={award.src}
                      aria-label={award.title}
                      className="w-full h-full object-cover"
                      muted
                      loop
                      playsInline
                      controls={isCenter}
                    />
                  ) : (
                    <img
                      src={award.src}
                      alt={award.title}
                      className="w-full h-full object-cover"
                    />
                  )
                ) : (
                  <div
                    role="img"
                    aria-label={award.title}
                    className="w-full h-full bg-surface flex items-center justify-center pb-20"
                  >
                    <span className="text-sm font-medium text-on-surface-variant uppercase tracking-wide">
                      Image
                    </span>
                  </div>
                )}

                {/* Center Content Overlay */}
                {isCenter && (
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: shouldReduceMotion ? 0 : 0.2, duration: shouldReduceMotion ? 0 : 0.4 }}
                    className="absolute inset-0 bg-gradient-to-t from-surface via-surface/75 to-transparent flex flex-col justify-end p-6 md:p-10 text-on-surface pointer-events-none"
                  >
                    <span className="w-10 h-1 bg-accent mb-4" />
                    <h3 className="text-xl md:text-3xl font-display font-bold mb-2">
                      {award.title}
                    </h3>
                    <p className="text-sm md:text-base text-on-surface-variant max-w-lg font-sans">
                      {award.description}
                    </p>
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Accessible Navigation Controls & Pagination Dots */}
      <div className="mt-6 flex items-center justify-center gap-3 px-4">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous award"
          className="min-h-11 min-w-11 size-11 rounded-full bg-surface border border-outline shadow-xs text-primary hover:bg-primary hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1">
          {slides.map((slide, idx) => (
            <button
              key={slide.id ?? idx}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className="min-h-11 min-w-11 flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              <span
                className={`block transition-all duration-300 rounded-full h-2 ${
                  activeIndex === idx
                    ? 'w-6 bg-accent'
                    : 'w-2 bg-outline-variant hover:bg-on-surface-variant'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next award"
          className="min-h-11 min-w-11 size-11 rounded-full bg-surface border border-outline shadow-xs text-primary hover:bg-primary hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* Historical Awards List */}
      <PageContainer variant="public" className="mt-12 md:mt-16 lg:mt-20">
        <div className="flex items-center gap-3 mb-8 md:mb-10">
          <span className="w-6 h-0.5 bg-primary" />
          <h3 className="text-sm font-bold tracking-widest text-primary uppercase">
            Subtitle
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {honorsList.map((award, idx) => (
            <motion.div
              key={award.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: shouldReduceMotion ? 0 : idx * 0.08, duration: shouldReduceMotion ? 0 : 0.45 }}
              className="bg-surface border border-outline rounded-xl p-6 sm:p-8 shadow-xs hover:shadow-md hover:border-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between min-w-0"
            >
              <div>
                {award.year && (
                  <span className="inline-block bg-primary/10 text-primary font-sans tabular-nums text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-widest">
                    {award.year}
                  </span>
                )}
                <h4 className="text-lg sm:text-xl font-extrabold text-on-surface leading-tight mb-2">
                  {award.title}
                </h4>
              </div>
              <div className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mt-6 pt-4 border-t border-outline">
                {award.organization}
              </div>
            </motion.div>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
