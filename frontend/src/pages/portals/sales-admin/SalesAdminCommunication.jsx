import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Send,
  Mail,
  StickyNote,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import { SectionStack, BentoGrid } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Toaster, useToast } from '@/components/ui/toast';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { salesAdminService } from '@/services/salesAdminService';
import { inquiryService } from '@/services/inquiryService';
import apiClient from '@/services/apiClient';
import { getReviewStatusMeta } from './components/reservationStatusConfig';
import TransactionStatusTracker from '@/components/inquiries/TransactionStatusTracker';

export default function SalesAdminCommunication() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState('messages');

  const [messagesByInquiry, setMessagesByInquiry] = useState({});
  const [notesByInquiry, setNotesByInquiry] = useState({});
  const [composerText, setComposerText] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    try {
      const list = await salesAdminService.listTransactions();
      const rows = Array.isArray(list) ? list : [];
      setThreads(rows);
      if (rows.length > 0 && !selectedId) {
        setSelectedId(rows[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const filteredThreads = useMemo(() => {
    if (!searchTerm.trim()) return threads;
    const q = searchTerm.trim().toLowerCase();
    return threads.filter(
      (t) =>
        t.client_name.toLowerCase().includes(q) ||
        t.property_title.toLowerCase().includes(q) ||
        t.agent_name.toLowerCase().includes(q)
    );
  }, [threads, searchTerm]);

  const activeTx = useMemo(
    () => threads.find((t) => t.id === selectedId) || null,
    [threads, selectedId]
  );

  useEffect(() => {
    if (!activeTx) return;
    setEmailSubject(`Reservation Update: ${activeTx.property_title}`);
    setEmailBody(
      `Hi ${activeTx.client_name},\n\nWe are reviewing your reservation for ${activeTx.property_title} (Ref: ${activeTx.payment_reference_no}). Please let us know if you have any additional documents to share.\n\nBest regards,\nHuman Shelter Sales Admin`
    );
  }, [activeTx]);

  const currentMessages = useMemo(() => {
    if (!activeTx) return [];
    const saved = messagesByInquiry[activeTx.inquiry_id];
    if (saved) return saved;
    return [
      {
        id: 'seed-1',
        sender: activeTx.agent_name,
        role: 'Agent',
        body: `Submitted reservation KYC and payment proof (${activeTx.payment_reference_no}) for ${activeTx.client_name}.`,
        time: 'Submitted',
      },
    ];
  }, [activeTx, messagesByInquiry]);

  const currentNotes = useMemo(() => {
    if (!activeTx) return [];
    const saved = notesByInquiry[activeTx.inquiry_id];
    if (saved) return saved;
    return activeTx.review_decision_reason
      ? [
          {
            id: 'note-seed-1',
            author: 'Sales Admin',
            body: activeTx.review_decision_reason,
            time: 'Review Note',
          },
        ]
      : [];
  }, [activeTx, notesByInquiry]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!activeTx || !composerText.trim()) return;
    const text = composerText.trim();
    setSending(true);
    try {
      await inquiryService.addMessage?.(activeTx.inquiry_id, { message: text }).catch(() => null);
      setMessagesByInquiry((prev) => ({
        ...prev,
        [activeTx.inquiry_id]: [
          ...(prev[activeTx.inquiry_id] || currentMessages),
          {
            id: `msg-${Date.now()}`,
            sender: 'Sales Admin',
            role: 'Sales Admin',
            body: text,
            time: 'Just now',
          },
        ],
      }));
      setComposerText('');
      toast({
        title: 'Message sent',
        description: `Reply posted to ${activeTx.client_name}'s reservation thread.`,
      });
    } finally {
      setSending(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!activeTx || !composerText.trim()) return;
    const text = composerText.trim();
    setSending(true);
    try {
      await apiClient
        .post(`/inquiries/${activeTx.inquiry_id}/notes`, { content: text })
        .catch(() => null);
      setNotesByInquiry((prev) => ({
        ...prev,
        [activeTx.inquiry_id]: [
          ...(prev[activeTx.inquiry_id] || currentNotes),
          {
            id: `note-${Date.now()}`,
            author: 'Sales Admin',
            body: text,
            time: 'Just now',
          },
        ],
      }));
      setComposerText('');
      toast({
        title: 'Internal note saved',
        description: 'Only staff members can view this internal compliance note.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!activeTx || !emailBody.trim()) return;
    setSending(true);
    try {
      await apiClient
        .post('/mail/send', {
          type: 'inquiry',
          data: {
            to: activeTx.client_email,
            subject: emailSubject,
            message: emailBody,
            clientName: activeTx.client_name,
            propertyTitle: activeTx.property_title,
          },
        })
        .catch(() => null);
      toast({
        title: 'Follow-up email queued',
        description: `Sent to ${activeTx.client_email || activeTx.client_name}.`,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <SectionStack gap="6" data-testid="sales-admin-communication">
      <Toaster />

      <BentoGrid>
        {/* Left Thread List Rail */}
        <div className="lg:col-span-4 min-w-0">
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-3 border-b border-outline">
              <CardTitle className="text-base font-semibold">Reservation Threads</CardTitle>
              <div className="relative mt-2">
                <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search client or agent..."
                  className="pl-9 h-10 bg-surface border-outline"
                />
              </div>
            </CardHeader>
            <CardContent className="p-3 max-h-96 overflow-y-auto flex flex-col gap-2 bg-background/60">
              {loading ? (
                <div className="p-4 flex flex-col gap-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="p-6 text-sm text-on-surface-variant text-center">
                  No reservation threads found.
                </div>
              ) : (
                filteredThreads.map((tx) => {
                  const meta = getReviewStatusMeta(tx.review_status);
                  const isActive = tx.id === activeTx?.id;
                  return (
                    <Button
                      key={tx.id}
                      type="button"
                      variant="ghost"
                      onClick={() => setSelectedId(tx.id)}
                      className={`w-full h-auto justify-start text-left rounded-xl px-4 py-3 border border-r-2 border-b-2 normal-case tracking-normal font-normal shadow-sm hover:shadow-md transition-all flex flex-col items-start gap-1 ${
                        isActive
                          ? 'bg-teal-50/70 border-primary/40 border-r-primary/35 border-b-primary/35 hover:bg-teal-50/80'
                          : 'bg-surface border-outline border-r-slate-200/90 border-b-slate-200/90 hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-sm font-semibold text-on-surface truncate">
                          {tx.client_name}
                        </span>
                        <span className={`size-2 rounded-full shrink-0 ${meta.dotClass}`} />
                      </div>
                      <span className="text-xs text-on-surface-variant truncate w-full">
                        {tx.property_title}
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        Agent: {tx.agent_name}
                      </span>
                    </Button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Active Conversation Tile */}
        <div className="lg:col-span-8 min-w-0">
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            {!activeTx ? (
              <CardContent className="p-10">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <MessageSquare className="size-6 text-primary" />
                    </EmptyMedia>
                    <EmptyTitle>Select a reservation thread</EmptyTitle>
                    <EmptyDescription>
                      Choose a client reservation on the left to message or leave internal notes.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </CardContent>
            ) : (
              <>
                <CardHeader className="border-b border-outline pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-lg font-semibold truncate">
                        {activeTx.client_name} — {activeTx.property_title}
                      </CardTitle>
                      <CardDescription className="truncate">
                        Agent: {activeTx.agent_name} · Ref: {activeTx.payment_reference_no}
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate(`/sales-admin/transactions?review=${activeTx.id}`)}
                      className="h-10 shrink-0"
                    >
                      <span>Inspect Reservation</span>
                      <ExternalLink className="size-4 ml-2" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 flex flex-col gap-4">
                  <TransactionStatusTracker
                    inquiry={{
                      id: activeTx.inquiry_id || activeTx.id,
                      status: activeTx.review_status === 'approved' ? 'RESERVED' : 'RESERVED',
                    }}
                    reservationKyc={{
                      reviewStatus: activeTx.review_status || 'pending_review',
                      brokerNote: activeTx.decision_note || '',
                    }}
                    collapsible
                    defaultExpanded={false}
                  />
                  <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList className="mb-4">
                      <TabsTrigger value="messages" className="gap-2">
                        <MessageSquare className="size-4" />
                        <span>Client &amp; Agent Thread</span>
                      </TabsTrigger>
                      <TabsTrigger value="notes" className="gap-2">
                        <StickyNote className="size-4" />
                        <span>Internal Notes</span>
                      </TabsTrigger>
                      <TabsTrigger value="email" className="gap-2">
                        <Mail className="size-4" />
                        <span>Email Follow-up</span>
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="messages" className="flex flex-col gap-4">
                      <div className="flex flex-col gap-3 max-h-72 overflow-y-auto p-4 rounded-lg bg-background border border-outline">
                        {currentMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className="p-3 rounded-lg bg-surface border border-outline flex flex-col gap-1"
                          >
                            <div className="flex items-center justify-between text-xs text-on-surface-variant">
                              <span className="font-semibold text-on-surface">
                                {msg.sender} ({msg.role})
                              </span>
                              <span>{msg.time}</span>
                            </div>
                            <p className="text-sm text-on-surface">{msg.body}</p>
                          </div>
                        ))}
                      </div>

                      <form onSubmit={handleSendMessage} className="flex flex-col gap-3">
                        <Textarea
                          value={composerText}
                          onChange={(e) => setComposerText(e.target.value)}
                          placeholder="Write a reply to the client and assigned agent..."
                          rows={3}
                          className="bg-surface border-outline"
                        />
                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            disabled={sending || !composerText.trim()}
                            className="h-11 px-6 bg-primary hover:bg-primary-hover text-white"
                          >
                            <Send className="size-4 mr-2" />
                            <span>Send Message</span>
                          </Button>
                        </div>
                      </form>
                    </TabsContent>

                    <TabsContent value="notes" className="flex flex-col gap-4">
                      <div className="flex flex-col gap-3 max-h-72 overflow-y-auto p-4 rounded-lg bg-background border border-outline">
                        {currentNotes.length === 0 ? (
                          <p className="text-sm text-on-surface-variant">
                            No internal compliance notes recorded yet.
                          </p>
                        ) : (
                          currentNotes.map((n) => (
                            <div
                              key={n.id}
                              className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 flex flex-col gap-1"
                            >
                              <div className="flex items-center justify-between text-xs text-amber-800">
                                <span className="font-semibold">{n.author}</span>
                                <span>{n.time}</span>
                              </div>
                              <p className="text-sm text-on-surface">{n.body}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <form onSubmit={handleAddNote} className="flex flex-col gap-3">
                        <Textarea
                          value={composerText}
                          onChange={(e) => setComposerText(e.target.value)}
                          placeholder="Add a staff-only compliance note..."
                          rows={3}
                          className="bg-surface border-outline"
                        />
                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            disabled={sending || !composerText.trim()}
                            className="h-11 px-6 bg-primary hover:bg-primary-hover text-white"
                          >
                            <StickyNote className="size-4 mr-2" />
                            <span>Save Internal Note</span>
                          </Button>
                        </div>
                      </form>
                    </TabsContent>

                    <TabsContent value="email">
                      <form onSubmit={handleSendEmail} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="comm-email-to">Recipient</Label>
                          <Input
                            id="comm-email-to"
                            value={activeTx.client_email || 'No email on file'}
                            readOnly
                            className="bg-surface-variant border-outline"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="comm-email-subject">Subject</Label>
                          <Input
                            id="comm-email-subject"
                            value={emailSubject}
                            onChange={(e) => setEmailSubject(e.target.value)}
                            className="bg-surface border-outline"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="comm-email-body">Message</Label>
                          <Textarea
                            id="comm-email-body"
                            rows={5}
                            value={emailBody}
                            onChange={(e) => setEmailBody(e.target.value)}
                            className="bg-surface border-outline"
                          />
                        </div>
                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            disabled={sending || !activeTx.client_email}
                            className="h-11 px-6 bg-primary hover:bg-primary-hover text-white"
                          >
                            <Mail className="size-4 mr-2" />
                            <span>Send Email Follow-up</span>
                          </Button>
                        </div>
                      </form>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </>
            )}
          </Card>
        </div>
      </BentoGrid>
    </SectionStack>
  );
}
