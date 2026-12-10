import { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Quote } from 'lucide-react';
import { PageContainer } from '@/components/ui/layout/LayoutPrimitives';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_CLIENT_STORIES_SECTION,
  mergeSectionPayload,
} from '@/components/cms/homepageCmsDefaults';

export default function ClientStoriesSection() {
  const shouldReduceMotion = useReducedMotion();
  const [sectionData, setSectionData] = useState(DEFAULT_CLIENT_STORIES_SECTION);

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.clientStories)
      .then((item) => {
        if (!mounted || !item) return;
        const merged = mergeSectionPayload(item, DEFAULT_CLIENT_STORIES_SECTION);
        const stories =
          Array.isArray(merged.stories) && merged.stories.length > 0
            ? merged.stories
            : DEFAULT_CLIENT_STORIES_SECTION.stories;
        setSectionData({ ...merged, stories });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const stories =
    Array.isArray(sectionData.stories) && sectionData.stories.length > 0
      ? sectionData.stories
      : DEFAULT_CLIENT_STORIES_SECTION.stories;

  return (
    <section className="w-full home-band-teal py-12 md:py-16 lg:py-24 border-b border-white/15 relative z-20 text-white">
      <PageContainer variant="public">

        {/* Header */}
        <div className="mb-10 md:mb-14 flex flex-col items-center text-center">
          <div className="flex items-center gap-3 mb-4 justify-center">
            <span className="w-6 h-0.5 bg-tertiary-container" />
            <span className="text-xs font-bold tracking-widest text-tertiary-container uppercase font-sans">
              {sectionData.subtitle || 'Subtitle'}
            </span>
            <span className="w-6 h-0.5 bg-tertiary-container" />
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-white tracking-tight font-sans max-w-2xl">
            {sectionData.title || 'Section Title'}
          </h2>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 lg:gap-8">
          {stories.map((story, index) => {
            const isOddLastOnTablet = stories.length % 2 === 1 && index === stories.length - 1;
            return (
              <motion.div
                key={story.id || index}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.6,
                  delay: shouldReduceMotion ? 0 : index * 0.12,
                  ease: [0.32, 0.72, 0, 1],
                }}
                className={`bg-surface p-6 md:p-8 rounded-xl border border-outline shadow-xs hover:shadow-md transition-shadow duration-300 flex flex-col justify-between min-w-0 ${
                  isOddLastOnTablet ? 'md:col-span-2 lg:col-span-1' : ''
                }`}
              >
                <div>
                  <Quote className="size-8 text-primary/20 mb-4" aria-hidden="true" />
                  <p className="text-base sm:text-lg font-sans text-on-surface leading-relaxed mb-6 font-medium">
                    &ldquo;{story.quote}&rdquo;
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-bold font-sans text-on-surface">
                    {story.author}
                  </h4>
                  <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block mt-1">
                    {story.location}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

      </PageContainer>
    </section>
  );
}
