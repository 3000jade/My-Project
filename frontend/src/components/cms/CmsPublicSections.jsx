import React, { useState, useEffect, useMemo } from 'react';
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
import { resolveCmsElementStyle } from '@/components/cms/cmsStyleUtils';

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
  const [fetchedBanner, setFetchedBanner] = useState(null);
  const {
    isAdmin,
    isEditing,
    previewMode,
    isPreviewFrame,
    livePreviewItems,
    selectedItemId,
    selectPreviewItem,
  } = useLiveEdit();
  const isDraftPreview = isAdmin && previewMode === 'draft';

  useEffect(() => {
    if (isPreviewFrame && Array.isArray(livePreviewItems)) return undefined;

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
        setFetchedBanner(matched || null);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isDraftPreview, isPreviewFrame, livePreviewItems, pageKey, placement]);

  const banner = useMemo(() => {
    if (isPreviewFrame && Array.isArray(livePreviewItems)) {
      const candidates = livePreviewItems
        .filter((item) => item.content_type === 'banner' && item.status !== 'ARCHIVED')
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      return candidates.find((item) => matchesBannerTarget(item, pageKey, placement)) || null;
    }
    return fetchedBanner;
  }, [isPreviewFrame, livePreviewItems, fetchedBanner, pageKey, placement]);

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
    setFetchedBanner(updated);
  };

  const theme = banner.payload?.theme || 'teal';
  const themeClass = BANNER_THEME_CLASSES[theme] || BANNER_THEME_CLASSES.teal;
  const resolvedStyle = resolveCmsElementStyle(banner.payload);
  const displayTitle = isDraftPreview
    ? (banner.payload?.draft?.title ?? banner.title)
    : banner.title;
  const displaySummary = isDraftPreview
    ? (banner.payload?.draft?.summary ?? banner.summary)
    : banner.summary;
  const isSelected = isPreviewFrame && selectedItemId === banner.id;
  const isFramedPlacement = placement !== 'top_bar';

  return (
    <div
      role={isPreviewFrame ? 'button' : undefined}
      tabIndex={isPreviewFrame ? 0 : undefined}
      onClick={
        isPreviewFrame
          ? (e) => {
              e.preventDefault();
              selectPreviewItem(banner.id, 'banner');
            }
          : undefined
      }
      onKeyDown={
        isPreviewFrame
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectPreviewItem(banner.id, 'banner');
              }
            }
          : undefined
      }
      style={resolvedStyle.containerStyle}
      className={`${themeClass} ${resolvedStyle.className} ${
        isFramedPlacement ? 'max-w-[1440px] mx-auto my-4' : 'w-full'
      } relative transition-all duration-150 ${
        isPreviewFrame ? 'cursor-pointer hover:ring-2 hover:ring-inset hover:ring-[#0F766E]' : ''
      } ${isSelected ? 'ring-2 ring-inset ring-[#FF6B6B]' : ''}`}
    >
      {isPreviewFrame && (
        <span className="pointer-events-none absolute top-1 right-2 rounded-full bg-[#1E293B]/85 px-2 py-0.5 text-xs font-medium text-white">
          {isSelected ? 'Editing Banner' : 'Click to Edit'}
        </span>
      )}
      <div
        className={`max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center gap-2 ${resolvedStyle.alignClass}`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {banner.media_url ? (
            <img
              src={banner.media_url}
              alt={displayTitle || 'Banner'}
              className="size-8 rounded-md object-cover shrink-0 border border-white/25"
            />
          ) : (
            <Sparkles className="size-4 shrink-0" />
          )}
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
            onClick={isPreviewFrame ? (e) => e.preventDefault() : undefined}
            style={resolvedStyle.buttonStyle}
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
  const [fetchedFaqs, setFetchedFaqs] = useState([]);
  const { isPreviewFrame, livePreviewItems, selectedItemId, selectPreviewItem } = useLiveEdit();

  useEffect(() => {
    if (isPreviewFrame && Array.isArray(livePreviewItems)) return undefined;

    let mounted = true;
    cmsService
      .getPublicContents('faq')
      .then((items) => {
        if (mounted && Array.isArray(items)) {
          setFetchedFaqs(items);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isPreviewFrame, livePreviewItems]);

  const faqs = useMemo(() => {
    if (isPreviewFrame && Array.isArray(livePreviewItems)) {
      return livePreviewItems
        .filter((item) => item.content_type === 'faq' && item.status !== 'ARCHIVED')
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }
    return fetchedFaqs;
  }, [isPreviewFrame, livePreviewItems, fetchedFaqs]);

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
          {faqs.map((faq) => {
            const isSelected = isPreviewFrame && selectedItemId === faq.id;
            return (
              <AccordionItem
                key={faq.id}
                value={faq.id}
                onClick={isPreviewFrame ? () => selectPreviewItem(faq.id, 'faq') : undefined}
                className={isSelected ? 'ring-2 ring-inset ring-[#0F766E] rounded-lg' : ''}
              >
                <AccordionTrigger className="text-sm font-semibold text-[#1E293B]">
                  <LiveEditableText
                    value={faq.title}
                    onSave={async (val) => {
                      const updated = await cmsService.updateContent(faq.id, { title: val });
                      setFetchedFaqs((prev) => prev.map((f) => (f.id === faq.id ? updated : f)));
                    }}
                  />
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 text-sm text-[#64748B]">
                  <LiveEditableText
                    value={faq.body || ''}
                    onSave={async (val) => {
                      const updated = await cmsService.updateContent(faq.id, { body: val });
                      setFetchedFaqs((prev) => prev.map((f) => (f.id === faq.id ? updated : f)));
                    }}
                  />
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </section>
  );
}
