export const REVIEW_STATUS_META = Object.freeze({
  pending_review: {
    label: 'Pending Review',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  needs_revision: {
    label: 'Needs Revision',
    dotClass: 'bg-[#FF8559]',
    textClass: 'text-[#DC2626]',
    badgeClass: 'bg-red-50 text-red-600 border-red-200',
  },
  approved: {
    label: 'Approved',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    dotClass: 'bg-red-500',
    textClass: 'text-red-600',
    badgeClass: 'bg-red-50 text-red-600 border-red-200',
  },
  draft: {
    label: 'Draft',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-600',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
});

export function getReviewStatusMeta(status) {
  return REVIEW_STATUS_META[status] || REVIEW_STATUS_META.pending_review;
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeHours(iso) {
  if (!iso) return '—';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '—';
  const diffHours = Math.max(1, Math.round((Date.now() - ts) / 3600000));
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d ago`;
}
