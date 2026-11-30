import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/utils/cn';

const VIEWPORT_WIDTH_CLASSES = {
  desktop: 'w-full max-w-full',
  tablet: 'w-full max-w-[768px] mx-auto',
  mobile: 'w-full max-w-[390px] mx-auto',
};

/**
 * Framed browser-like preview container that constrains the CMS canvas
 * to desktop, tablet, or mobile widths and displays the active preview mode.
 */
export default function LivePreviewFrame({
  viewport = 'desktop',
  urlHint = '/',
  previewMode = 'published',
  children,
}) {
  const isDraft = previewMode === 'draft';
  const widthClass = VIEWPORT_WIDTH_CLASSES[viewport] || VIEWPORT_WIDTH_CLASSES.desktop;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-2.5 rounded-full bg-red-400 shrink-0" />
          <span className="size-2.5 rounded-full bg-amber-400 shrink-0" />
          <span className="size-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span className="ml-2 text-xs font-medium text-[#64748B] bg-[#FFFFFF] border border-[#E2E8F0] rounded-md px-2.5 py-0.5 truncate">
            humanshelter.ph{urlHint}
          </span>
        </div>

        <Badge variant={isDraft ? 'warning' : 'default'}>
          {isDraft ? 'Draft Preview' : 'Live Visitor View'}
        </Badge>
      </div>

      <div className="bg-[#F8FAFC] p-0 sm:p-2 md:p-4 overflow-x-auto">
        <div
          data-testid="live-preview-canvas"
          className={cn(
            'bg-[#FFFFFF] transition-all duration-200',
            viewport !== 'desktop' && 'rounded-lg border border-[#E2E8F0] shadow-xs overflow-hidden',
            widthClass
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
