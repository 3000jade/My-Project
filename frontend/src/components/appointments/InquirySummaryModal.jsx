import React from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ExternalLink,
  FileDown,
  MessageSquareText,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  getMockInquirySummary,
  printInquirySummaryPdf,
} from '@/mockData/mockAppointmentScheduling';

export default function InquirySummaryModal({
  appointment = null,
  role = 'broker',
  open = false,
  onOpenChange,
}) {
  if (!appointment) return null;

  const summary = getMockInquirySummary(appointment);
  const inquiryPath =
    role === 'client'
      ? `/client/inquiries/${summary.inquiry_id}`
      : role === 'agent'
        ? `/agent/inquiries/${summary.inquiry_id}`
        : `/broker/inquiries/${summary.inquiry_id}`;

  const handleDownloadPdf = () => {
    const ok = printInquirySummaryPdf(appointment, summary);
    if (!ok) {
      toast.error('Please allow pop-ups in your browser to save or print the PDF summary.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-11/12 max-w-3xl max-h-svh overflow-y-auto p-6 sm:p-8 gap-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <MessageSquareText className="size-5 text-primary" />
            Inquiry Conversation Summary
          </DialogTitle>
        </DialogHeader>

        {/* Appointment Context Strip */}
        <div className="rounded-xl border border-outline bg-surface-variant/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-sm text-on-surface">
              {appointment.property_title}
            </span>
            <span className="text-on-surface-variant flex items-center gap-1.5">
              <UserCheck className="size-3.5 text-primary" />
              Client: <strong className="text-on-surface">{appointment.client_name}</strong> ·
              Agent:{' '}
              <strong className="text-on-surface">
                {appointment.agent_name || 'Unassigned Queue'}
              </strong>
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant tabular-nums">
            <Calendar className="size-3.5 text-primary" />
            {appointment.appointment_date} · {appointment.appointment_time}
          </span>
        </div>

        {/* Structured Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border-l-2 border-primary pl-3.5 flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Key Requests
            </span>
            <p className="text-sm text-on-surface leading-relaxed">{summary.key_requests}</p>
          </div>

          <div className="border-l-2 border-primary pl-3.5 flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Budget &amp; Financing
            </span>
            <p className="text-sm text-on-surface leading-relaxed">{summary.budget_financing}</p>
          </div>

          <div className="border-l-2 border-primary pl-3.5 flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Agreed Details
            </span>
            <p className="text-sm text-on-surface leading-relaxed">{summary.agreed_details}</p>
          </div>
        </div>

        <Separator />

        {/* Recent Client & Agent Messages */}
        <div className="flex flex-col gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Recent Conversation
          </span>
          <div className="flex flex-col gap-2.5">
            {summary.messages.map((msg) => {
              const isClient = msg.sender_role === 'client';
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl border px-4 py-3 flex flex-col gap-1.5 ${
                    isClient
                      ? 'border-outline bg-surface'
                      : 'border-primary/25 bg-primary/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-on-surface">{msg.sender_name}</span>
                      <Badge variant="outline" className="text-xs py-0 h-5 font-normal">
                        {isClient ? 'Client' : 'Agent'}
                      </Badge>
                    </div>
                    <span className="text-on-surface-variant tabular-nums">{msg.timestamp}</span>
                  </div>
                  <p className="text-sm text-on-surface leading-relaxed">{msg.body}</p>
                </div>
              );
            })}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 pt-2">
          <Button type="button" variant="outline" asChild className="gap-1.5">
            <Link to={inquiryPath}>
              <ExternalLink className="size-4" />
              Open Full Inquiry
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
              Close
            </Button>
            <Button type="button" onClick={handleDownloadPdf} className="gap-1.5">
              <FileDown className="size-4" />
              Download PDF Summary
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
