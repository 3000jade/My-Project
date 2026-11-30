import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import cmsService from '@/services/cmsService';
import { LiveEditableText, useLiveEdit } from '@/components/cms/LiveCmsEditor';

const BANNER_THEME_CLASSES = {
  teal: 'bg-[#0F766E] text-white',
  slate: 'bg-[#1E293B] text-white',
  coral: 'bg-[#FF6B6B] text-[#1E293B]',
};

function matchesBannerTarget(banner, pageKey, placement) {
  const bannerPlacement = banner?.payload?.placement || 'top_bar';
  if (bannerPlacement !== placement) return false;

  const targetPages = banner?.payload?.target_pages;
  if (Array.isArray(targetPages) && targetPages.length > 0) {
    return targetPages.includes('all') || targetPages.includes(pageKey);
  }
  return pageKey === 'home';
}

export function CmsPublicBanner({ pageKey = 'home', placement = 'top_bar' }) {
  const [banner, setBanner] = useState(null);
  const { isAdmin, isEditing, previewMode } = useLiveEdit();
  const isDraftPreview = isAdmin && previewMode === 'draft';

  useEffect(() => {
    let mounted = true;
    const fetchBanners = isDraftPreview
      ? cmsService.getAdminPreviewContents('banner')
      : cmsService.getPublicContents('banner');

    fetchBanners
      .then((items) => {
        if (!mounted) return;
        const matched = Array.isArray(items)
          ? items.find((item) => matchesBannerTarget(item, pageKey, placement))
          : null;
        setBanner(matched || null);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isDraftPreview, pageKey, placement]);

  if (!banner) return null;

  const saveBannerField = async (field, val) => {
    const updatePayload =
      isEditing && previewMode === 'draft'
        ? {
            payload: {
              ...(banner.payload || {}),
              draft: {
                ...(banner.payload?.draft || {}),
                [field]: val,
              },
            },
          }
        : { [field]: val };

    const updated = await cmsService.updateContent(banner.id, updatePayload);
    setBanner(updated);
  };

  const theme = banner.payload?.theme || 'teal';
  const themeClass = BANNER_THEME_CLASSES[theme] || BANNER_THEME_CLASSES.teal;
  const displayTitle = isDraftPreview
    ? (banner.payload?.draft?.title ?? banner.title)
    : banner.title;
  const displaySummary = isDraftPreview
    ? (banner.payload?.draft?.summary ?? banner.summary)
    : banner.summary;

  return (
    <div className={`${themeClass} px-4 py-3 text-sm`}>
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-center sm:text-left">
          <Sparkles className="size-4 shrink-0" />
          <span className="font-semibold">
            <LiveEditableText value={displayTitle} onSave={(val) => saveBannerField('title', val)} />
          </span>
          {displaySummary && (
            <span className="opacity-90">
              — <LiveEditableText value={displaySummary} onSave={(val) => saveBannerField('summary', val)} />
            </span>
          )}
        </div>
        {banner.payload?.cta_url && (
          <Link
            to={banner.payload.cta_url}
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 shrink-0"
          >
            {banner.payload.cta_label || 'Learn more'}
            <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

export function CmsPublicCollectionsAndFaqs() {
  const [faqs, setFaqs] = useState([]);

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContents('faq')
      .then((items) => {
        if (mounted && Array.isArray(items)) {
          setFaqs(items);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  if (faqs.length === 0) return null;

  return (
    <section className="w-full home-band-white py-12 px-4 md:px-6 lg:px-8 border-t border-[#E2E8F0]">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center">
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1E293B]">
            Frequently Asked Questions
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            Answers to common questions about buying, viewing, and reserving properties.
          </p>
        </div>

        <Accordion className="bg-white border border-[#E2E8F0] rounded-xl">
          {faqs.map((faq) => (
            <AccordionItem key={faq.id} value={faq.id}>
              <AccordionTrigger className="text-sm font-semibold text-[#1E293B]">
                <LiveEditableText
                  value={faq.title}
                  onSave={async (val) => {
                    const updated = await cmsService.updateContent(faq.id, { title: val });
                    setFaqs((prev) => prev.map((f) => (f.id === faq.id ? updated : f)));
                  }}
                />
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 text-sm text-[#64748B]">
                <LiveEditableText
                  value={faq.body || ''}
                  onSave={async (val) => {
                    const updated = await cmsService.updateContent(faq.id, { body: val });
                    setFaqs((prev) => prev.map((f) => (f.id === faq.id ? updated : f)));
                  }}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
