import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_CLIENT_STORIES_SECTION,
  mergeSectionPayload,
} from '@/components/cms/homepageCmsDefaults';

export default function ClientStoriesSection() {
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
    <section className="w-full home-band-teal py-16 md:py-24 border-b border-white/15 relative z-20 text-white">
      <div className="w-full max-w-[1560px] mx-auto px-5 md:px-10 lg:px-16">

        {/* Header */}
        <div className="mb-12 md:mb-16 flex flex-col md:items-center text-center">
          <div className="flex items-center gap-3 mb-4 justify-center">
            <span className="w-6 h-[2px] bg-[#CCFBF1]" />
            <span className="text-xs font-bold tracking-[0.25em] text-[#CCFBF1] uppercase font-sans">
              {sectionData.subtitle || 'Subtitle'}
            </span>
            <span className="w-6 h-[2px] bg-[#CCFBF1]" />
          </div>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-semibold text-white tracking-tight font-sans max-w-2xl">
            {sectionData.title || 'Section Title'}
          </h2>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {stories.map((story, index) => (
            <motion.div
              key={story.id || index}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.7, delay: index * 0.15, ease: [0.32, 0.72, 0, 1] }}
              className="bg-white p-8 md:p-10 rounded-2xl border border-[#e5e5df] shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col justify-between"
            >
              <div>
                <span className="material-symbols-outlined text-4xl text-[#1b4d4b]/20 mb-4 block">
                  format_quote
                </span>
                <p className="text-lg md:text-xl font-sans text-[#0f1722] leading-relaxed mb-8 font-medium">
                  "{story.quote}"
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold font-sans text-[#0f1722]">
                  {story.author}
                </h4>
                <span className="text-[10px] md:text-xs font-semibold text-gray-500 uppercase tracking-wider block mt-1">
                  {story.location}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
