import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Handshake } from 'lucide-react';
import { PageContainer } from '@/components/ui/layout/LayoutPrimitives';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_PARTNERS_SECTION,
  mergeSectionPayload,
} from '@/components/cms/homepageCmsDefaults';

// Simple mocked data for the developer marquee
const DEVELOPER_MOCKS = Array.from({ length: 8 }, (_, i) => ({ id: `dev-${i}` }));

function repeatForMarquee(items, minCount = 6) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const repeated = [];
  while (repeated.length < minCount) {
    repeated.push(...items);
  }
  return repeated;
}

function getSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function PartnerMarqueeRow({
  title,
  cmsItems,
  fallbackMocks,
  fallbackAlt,
  animateX,
  wrapperClassName,
  shouldReduceMotion,
}) {
  const hasCms = cmsItems.length > 0;
  const stripItems = hasCms
    ? repeatForMarquee(cmsItems, 6)
    : fallbackMocks;
  const itemsToRender = shouldReduceMotion ? stripItems : [...stripItems, ...stripItems];

  const renderCard = (item, idx, isGrid) => {
    const sizeClasses = isGrid
      ? 'w-full h-24 sm:h-28'
      : 'w-36 h-24 sm:w-44 sm:h-28 lg:w-48 lg:h-32 shrink-0';
    const cardClassName = `${sizeClasses} border border-outline rounded-lg bg-surface flex items-center justify-center p-4 hover:border-primary transition-colors`;

    if (!hasCms) {
      return (
        <div
          key={`${item.id}-${idx}`}
          role="img"
          aria-label={fallbackAlt}
          className={cardClassName}
        >
          <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wide">
            Logo
          </span>
        </div>
      );
    }

    const safeUrl = getSafeHttpUrl(item.payload?.website_url);
    const cardInner = item.media_url ? (
      <img
        src={item.media_url}
        alt={item.title || fallbackAlt}
        className="max-h-16 sm:max-h-20 max-w-full object-contain"
      />
    ) : (
      <span className="text-sm font-semibold text-on-surface text-center line-clamp-2">
        {item.title || 'Logo'}
      </span>
    );

    if (safeUrl) {
      return (
        <a
          key={`${item.id}-${idx}`}
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.title}
          title={item.title}
          className={`${cardClassName} focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20`}
        >
          {cardInner}
        </a>
      );
    }

    return (
      <div key={`${item.id}-${idx}`} className={cardClassName}>
        {cardInner}
      </div>
    );
  };

  return (
    <div className={wrapperClassName}>
      <h3 className="text-base sm:text-lg font-bold text-primary mb-6 uppercase tracking-widest">
        {title}
      </h3>
      {shouldReduceMotion ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {itemsToRender.map((item, idx) => renderCard(item, idx, true))}
        </div>
      ) : (
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-12 lg:w-20 bg-gradient-to-r from-background to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:w-12 lg:w-20 bg-gradient-to-l from-background to-transparent z-10" />
          <motion.div
            className="flex items-center gap-4 md:gap-6 pr-4 md:pr-6 w-max"
            animate={{ x: animateX }}
            transition={{ repeat: Infinity, duration: 25, ease: 'linear' }}
          >
            {itemsToRender.map((item, idx) => renderCard(item, idx, false))}
          </motion.div>
        </div>
      )}
    </div>
  );
}

export default function PartnersSection() {
  const shouldReduceMotion = useReducedMotion();
  const [cmsPartners, setCmsPartners] = useState([]);
  const [sectionData, setSectionData] = useState(DEFAULT_PARTNERS_SECTION);

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContents('partner')
      .then((items) => {
        if (mounted && Array.isArray(items)) {
          setCmsPartners(items);
        }
      })
      .catch(() => {});

    cmsService
      .getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.partners)
      .then((item) => {
        if (mounted && item) {
          setSectionData(mergeSectionPayload(item, DEFAULT_PARTNERS_SECTION));
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const developers = cmsPartners.filter((item) => item?.payload?.partner_type !== 'bank');

  return (
    <section
      id="partners-section"
      className="w-full bg-background py-12 md:py-16 lg:py-24 border-b border-outline relative z-20 font-sans text-on-surface overflow-hidden"
    >
      <PageContainer variant="public" className="relative z-10">

        {/* Header Block */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 md:gap-8 mb-10 md:mb-14">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-3">
              <span className="w-6 h-0.5 bg-primary" />
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                {sectionData.subtitle || 'Subtitle'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-on-surface tracking-tight leading-tight">
              {sectionData.title || 'Section Title'}
            </h2>
            <p className="text-sm sm:text-base text-on-surface-variant font-normal leading-relaxed">
              {sectionData.description || 'Section description.'}
            </p>
          </div>

          <Link
            to="/contact"
            className="min-h-12 h-12 w-full sm:w-auto px-6 rounded-full border border-primary/30 text-primary hover:bg-primary/5 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer group shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <span>Learn About Partnerships</span>
            <ArrowRight className="size-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </Link>
        </div>

        {/* Marquee: Partner Developers */}
        <PartnerMarqueeRow
          title="Partner Developers"
          cmsItems={developers}
          fallbackMocks={DEVELOPER_MOCKS}
          fallbackAlt="Partner developer logo"
          animateX={['0%', '-50%']}
          wrapperClassName="mb-12 md:mb-16"
          shouldReduceMotion={shouldReduceMotion}
        />

        {/* Partnership Impact Banner */}
        <div className="bg-surface rounded-xl border border-outline p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xs">
          <div className="flex items-center gap-4 text-left">
            <span className="size-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Handshake className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h4 className="font-bold text-sm sm:text-base text-on-surface">
                Banner Title
              </h4>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                Banner description.
              </p>
            </div>
          </div>

          <Link
            to="/contact"
            className="min-h-12 h-12 w-full sm:w-auto px-7 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <span>Inquire for Accreditation</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

      </PageContainer>
    </section>
  );
}
