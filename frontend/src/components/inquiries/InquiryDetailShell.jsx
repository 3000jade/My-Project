import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import PageHeader from '../dashboard/PageHeader';
import {
  Alert,
  AlertTitle,
  AlertDescription,
  ShadcnButton as Button,
  Toaster,
} from '../ui';
import { InquiryDetailSkeleton } from '../dashboard/skeletons';

export default function InquiryDetailShell({
  testId,
  loading = false,
  error = null,
  inquiry = null,
  backTo = '/inquiries',
  backLabel = 'Back to Inquiries',
  breadcrumbs = [],
  title,
  subtitle,
  badge,
  headerActions,
  children,
}) {

  if (loading) {
    return (
      <div className="w-full min-w-0 max-w-full py-2">
        <InquiryDetailSkeleton />
      </div>
    );
  }

  if (error || !inquiry) {
    return (
      <div className="flex flex-col gap-6 w-full min-w-0 max-w-full font-sans">
        <PageHeader title="Inquiry Not Found" breadcrumbs={breadcrumbs} />
        <Alert variant="destructive" className="p-6 flex flex-col items-center text-center gap-3">
          <AlertCircle className="size-8" />
          <AlertTitle className="text-lg font-bold">Inquiry Record Unavailable</AlertTitle>
          <AlertDescription className="text-sm max-w-md">
            {error || 'The inquiry record could not be loaded.'}
          </AlertDescription>
          <Button asChild className="mt-2 h-11">
            <Link to={backTo}>
              <ArrowLeft data-icon="inline-start" />
              <span>{backLabel}</span>
            </Link>
          </Button>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full min-w-0 max-w-full font-sans pb-12" data-testid={testId}>
      <Toaster />
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={breadcrumbs}
        badge={badge}
        actions={headerActions}
      />

      {children}
    </div>
  );
}
