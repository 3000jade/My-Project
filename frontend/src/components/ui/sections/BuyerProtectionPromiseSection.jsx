import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  IconSearch,
  IconCalculator,
  IconMessageCircle,
  IconEye,
  IconHomeDollar,
  IconShieldCheck,
  IconPhoneCall
} from '@tabler/icons-react';
import { PageContainer } from '@/components/ui/layout/LayoutPrimitives';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_BUYER_PROTECTION_SECTION,
  mergeSectionPayload,
} from '@/components/cms/homepageCmsDefaults';

const STEP_ICONS = [
  IconSearch,
  IconCalculator,
  IconMessageCircle,
  IconEye,
  IconHomeDollar,
  IconShieldCheck,
];

const BUYERS_GUIDE_STEPS = [
  {
    id: 'platform-search',
    number: '01',
    badge: 'Step Label',
    title: 'Step 1',
    shortDesc: 'Short summary for step 1.',
    extendedDesc: 'Detailed description for step 1.',
    stats: [
      { label: 'Metric 1', value: '--' },
      { label: 'Metric 2', value: '--' }
    ],
    icon: IconSearch
  },
  {
    id: 'financial-prep',
    number: '02',
    badge: 'Step Label',
    title: 'Step 2',
    shortDesc: 'Short summary for step 2.',
    extendedDesc: 'Detailed description for step 2.',
    stats: [
      { label: 'Metric 1', value: '--' },
      { label: 'Metric 2', value: '--' }
    ],
    icon: IconCalculator
  },
  {
    id: 'evaluation-inquiry',
    number: '03',
    badge: 'Step Label',
    title: 'Step 3',
    shortDesc: 'Short summary for step 3.',
    extendedDesc: 'Detailed description for step 3.',
    stats: [
      { label: 'Metric 1', value: '--' },
      { label: 'Metric 2', value: '--' }
    ],
    icon: IconMessageCircle
  },
  {
    id: 'viewings-checklist',
    number: '04',
    badge: 'Step Label',
    title: 'Step 4',
    shortDesc: 'Short summary for step 4.',
    extendedDesc: 'Detailed description for step 4.',
    stats: [
      { label: 'Metric 1', value: '--' },
      { label: 'Metric 2', value: '--' }
    ],
    icon: IconEye
  },
  {
    id: 'offer-closing',
    number: '05',
    badge: 'Step Label',
    title: 'Step 5',
    shortDesc: 'Short summary for step 5.',
    extendedDesc: 'Detailed description for step 5.',
    stats: [
      { label: 'Metric 1', value: '--' },
      { label: 'Metric 2', value: '--' }
    ],
    icon: IconHomeDollar
  },
  {
    id: 'safety-fraud',
    number: '06',
    badge: 'Step Label',
    title: 'Step 6',
    shortDesc: 'Short summary for step 6.',
    extendedDesc: 'Detailed description for step 6.',
    stats: [
      { label: 'Metric 1', value: '--' },
      { label: 'Metric 2', value: '--' }
    ],
    icon: IconShieldCheck
  }
];

export default function BuyerProtectionPromiseSection() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [sectionData, setSectionData] = useState(DEFAULT_BUYER_PROTECTION_SECTION);
  const [activeStep, setActiveStep] = useState(BUYERS_GUIDE_STEPS[0].id);

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.buyerProtection)
      .then((item) => {
        if (!mounted || !item) return;
        const merged = mergeSectionPayload(item, DEFAULT_BUYER_PROTECTION_SECTION);
        const normalizedSteps =
          Array.isArray(merged.steps) && merged.steps.length > 0
            ? merged.steps
            : DEFAULT_BUYER_PROTECTION_SECTION.steps;
        setSectionData({ ...merged, steps: normalizedSteps });
        setActiveStep(normalizedSteps[0]?.id || '');
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const steps = (
    Array.isArray(sectionData.steps) && sectionData.steps.length > 0
      ? sectionData.steps
      : BUYERS_GUIDE_STEPS
  ).map((step, index) => ({
    ...step,
    id: step.id || `step-${index + 1}`,
    number: step.number || String(index + 1).padStart(2, '0'),
    stats: Array.isArray(step.stats) ? step.stats : [],
    icon: step.icon || STEP_ICONS[index % STEP_ICONS.length],
  }));

  return (
    <section
      id="buyer-protection"
      className="w-full bg-surface py-12 md:py-16 lg:py-24 border-b border-outline relative z-20 font-sans text-on-surface"
    >
      <PageContainer variant="public" className="relative z-10">

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 md:mb-14">
          <div className="flex items-center justify-center gap-3 mb-4">
            <span className="w-6 h-0.5 bg-primary" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              {sectionData.subtitle || 'Buyers Guide'}
            </span>
            <span className="w-6 h-0.5 bg-primary" />
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-on-surface tracking-tight leading-tight font-display mb-4">
            {sectionData.title || 'Buyers Guide'}
          </h2>
          {sectionData.description && (
            <p className="text-sm sm:text-base text-on-surface-variant font-normal leading-relaxed">
              {sectionData.description}
            </p>
          )}
        </div>

        {/* Interactive Vertical Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">

          {/* Left Column: Timeline Steps Navigation (+ inline detail on mobile/tablet) */}
          <div className="lg:col-span-5 relative min-w-0">
            <div className="absolute left-10 top-6 bottom-6 w-0.5 bg-outline-variant hidden sm:block" />

            <div className="space-y-3 md:space-y-4">
              {steps.map((step) => {
                const isActive = activeStep === step.id;
                const Icon = step.icon;

                return (
                  <div key={step.id} className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveStep(step.id)}
                      aria-expanded={isActive}
                      className={`relative w-full min-h-11 text-left flex items-start gap-4 sm:gap-6 p-4 rounded-xl cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${
                        isActive
                          ? 'bg-surface shadow-md border border-outline'
                          : 'hover:bg-surface-variant/60 border border-transparent'
                      }`}
                    >
                      <span
                        className={`relative z-10 shrink-0 size-12 rounded-full border-2 flex items-center justify-center font-sans tabular-nums font-bold transition-colors duration-200 ${
                          isActive
                            ? 'bg-primary border-primary text-white'
                            : 'bg-surface border-outline-variant text-on-surface-variant'
                        }`}
                      >
                        {step.number}
                      </span>
                      <div className="pt-1 min-w-0">
                        <div className="text-xs font-sans font-bold uppercase tracking-wider text-primary mb-1">
                          {step.badge}
                        </div>
                        <h3 className={`text-base sm:text-lg font-bold mb-1 transition-colors ${isActive ? 'text-on-surface' : 'text-on-surface-variant'}`}>
                          {step.title}
                        </h3>
                        <p className={`text-sm leading-relaxed transition-all duration-200 ${isActive ? 'text-on-surface-variant block' : 'hidden'}`}>
                          {step.shortDesc}
                        </p>
                      </div>
                    </button>

                    {/* Mobile & Tablet Inline Accordion Detail */}
                    {isActive && (
                      <div className="lg:hidden mt-3 bg-surface rounded-xl p-6 border border-outline shadow-xs">
                        <div className="size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                          <Icon size={24} stroke={2} />
                        </div>
                        <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed mb-6">
                          {step.extendedDesc}
                        </p>
                        {step.stats.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-outline">
                            {step.stats.map((stat, i) => (
                              <div key={i}>
                                <div className="text-2xl font-sans tabular-nums font-bold text-primary mb-1">
                                  {stat.value}
                                </div>
                                <div className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">
                                  {stat.label}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Detailed Info Panel (Desktop) */}
          <div className="hidden lg:block lg:col-span-7 min-w-0">
            <div className="sticky top-28 bg-surface rounded-xl p-8 xl:p-10 border border-outline shadow-md">
              <AnimatePresence mode="wait">
                {steps.map((step) => {
                  if (activeStep !== step.id) return null;
                  const Icon = step.icon;

                  return (
                    <motion.div
                      key={step.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -12 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.25 }}
                      className="flex flex-col h-full"
                    >
                      <div className="size-16 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-6">
                        <Icon size={32} stroke={2} />
                      </div>

                      <h3 className="text-2xl xl:text-3xl font-extrabold text-on-surface mb-4 leading-tight">
                        {step.title}
                      </h3>

                      <p className="text-base xl:text-lg text-on-surface-variant leading-relaxed mb-8">
                        {step.extendedDesc}
                      </p>

                      <div className="grid grid-cols-2 gap-6 mt-auto pt-6 border-t border-outline">
                        {step.stats.map((stat, i) => (
                          <div key={i}>
                            <div className="text-3xl font-sans tabular-nums font-bold text-primary mb-1">
                              {stat.value}
                            </div>
                            <div className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">
                              {stat.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Action Banner */}
        <div className="mt-12 md:mt-16 rounded-xl p-6 sm:p-8 lg:p-10 bg-primary text-white shadow-md flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-8 relative overflow-hidden">
          <div className="absolute -right-20 -top-20 opacity-5 pointer-events-none">
            <IconSearch size={300} />
          </div>
          <div className="space-y-2 text-center lg:text-left relative z-10">
            <div className="text-xs font-sans uppercase tracking-widest text-tertiary-container font-bold">
              Subtitle
            </div>
            <h4 className="text-2xl sm:text-3xl font-bold font-display mb-2">
              Banner Title
            </h4>
            <p className="text-sm sm:text-base text-white/85 max-w-2xl">
              Banner description.
            </p>
          </div>

          <div className="relative z-10 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="min-h-12 h-12 w-full sm:w-auto px-8 rounded-full bg-accent hover:bg-accent-hover text-white font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-3 shadow-md transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <IconPhoneCall size={20} stroke={2.5} />
              <span>Talk to a Buyer&apos;s Agent</span>
            </button>
          </div>
        </div>

      </PageContainer>
    </section>
  );
}
