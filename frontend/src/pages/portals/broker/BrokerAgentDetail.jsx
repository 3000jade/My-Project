import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, CheckCircle2, XCircle, AlertOctagon, ShieldCheck, 
  ExternalLink, FileText, Building2, Calendar, Phone, Mail, 
  Clock, AlertTriangle, Edit3,
  Send, MapPin, Check, Plus,
  AlertCircle, Shield, UserX,
  MessageSquare, ArrowRightLeft, ChevronDown
} from 'lucide-react';
import { Search } from 'lucide-react';
import DashboardModal from '../../../components/dashboard/DashboardModal';
import { agentService } from '../../../services/agentService';
import { agentCredentialsService } from '../../../services/agentCredentialsService';
import apiClient from '../../../services/apiClient';
import { inquiryService } from '../../../services/inquiryService';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, KpiCard, useToast, Toaster } from '../../../components/ui';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Input } from '../../../components/ui/input';
import { Alert, AlertTitle, AlertDescription } from '../../../components/ui/alert';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../../../components/ui/dropdown-menu';
import {
  SectionStack,
  BentoGrid,
  BentoMain,
  BentoRail,
} from '../../../components/ui/layout/LayoutPrimitives';
import { AgentDetailSkeleton } from '../../../components/dashboard/skeletons';
import { propertyService } from '../../../services/propertyService';
import { cn } from '../../../utils/cn';

function AgentAvatar({ src, name, size = "w-16 h-16", textSize = "text-lg" }) {
  const [imgError, setImgError] = useState(false);
  const initials = (name || 'Agent')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || 'A';

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || 'Agent'}
        onError={() => setImgError(true)}
        className={cn(size, "rounded-full object-cover border-2 border-[#E2E8F0] shadow-2xs")}
      />
    );
  }

  return (
    <div
      className={cn(
        size,
        "rounded-full bg-slate-100 border-2 border-[#E2E8F0] flex items-center justify-center font-bold text-slate-600 select-none shadow-2xs",
        textSize
      )}
      title={name || 'Agent'}
    >
      {initials}
    </div>
  );
}

export default function BrokerAgentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [agent, setAgent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Tab Navigation State
  const [activeTab, setActiveTab] = useState('overview'); // overview, credentials, listings, schedule, activity
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [credentialDocs, setCredentialDocs] = useState([]);
  const [previewBlobUrl, setPreviewBlobUrl] = useState('');
  const [listingsFilter, setListingsFilter] = useState('ALL'); // ALL, ACTIVE, NEEDS_APPROVAL, UNDER_CONTRACT, SOLD

  // Modals & Actions
  const [confirmModal, setConfirmModal] = useState({ open: false, action: null });
  const [rejectionRemarks, setRejectionRemarks] = useState('');
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('License expired or invalid');
  const [suspendNotes, setSuspendNotes] = useState('');
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [departModalOpen, setDepartModalOpen] = useState(false);
  const [responsibilityPreview, setResponsibilityPreview] = useState(null);
  const [rosterAgents, setRosterAgents] = useState([]);
  const [targetAgentId, setTargetAgentId] = useState('');
  const [transferNotes, setTransferNotes] = useState('Broker manual workload reassignment');
  const [departureReason, setDepartureReason] = useState('Voluntary resignation / brokerage transfer');
  const [auditEvents, setAuditEvents] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [failedTransferId, setFailedTransferId] = useState(null);
  const [resubmitOpen, setResubmitOpen] = useState(false);
  const [resubmitPrc, setResubmitPrc] = useState('');
  const [resubmitDhsud, setResubmitDhsud] = useState('');
  const [agentInquiries, setAgentInquiries] = useState([]);
  const [reassignInqModal, setReassignInqModal] = useState({ open: false, inquiry: null });
  const [reassignInqAgentId, setReassignInqAgentId] = useState('');
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [messageChannel, setMessageChannel] = useState('both');
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [reassignBrokerModalOpen, setReassignBrokerModalOpen] = useState(false);
  const [brokersList, setBrokersList] = useState([]);
  const [targetBrokerId, setTargetBrokerId] = useState('');
  const [fallbackAgentId, setFallbackAgentId] = useState('');
  const [reassignBrokerReason, setReassignBrokerReason] = useState('Brokerage workspace reassignment');
  const [updating, setUpdating] = useState(false);
  const { toast } = useToast();

  const showToast = (msg, variant = 'success') => {
    toast({
      title: variant === 'destructive' ? 'Action Failed' : 'Agent Profile',
      description: msg,
      variant,
    });
  };

  useEffect(() => {
    let mounted = true;
    async function fetchDetail() {
      setLoading(true);
      setError(null);
      try {
        const [data, events, allAgents, elig, inqList] = await Promise.all([
          agentService.getAgentById(id),
          Promise.resolve(agentService.getAuditEvents?.(id)).catch(() => []),
          Promise.resolve(agentService.getAgents?.()).catch(() => []),
          Promise.resolve(agentService.checkEligibility?.(id)).catch(() => null),
          Promise.resolve(inquiryService.getInquiries?.({ agentId: id })).catch(() => []),
        ]);
        if (mounted) {
          setAuditEvents(Array.isArray(events) ? events : []);
          setEligibility(elig);
          setAgentInquiries(Array.isArray(inqList) ? inqList : []);
          setRosterAgents(
            Array.isArray(allAgents)
              ? allAgents.filter((a) => String(a.id) !== String(id))
              : []
          );
          if (data) {
            setAgent(data);
            if (data.rejection_remarks) {
              setRejectionRemarks(data.rejection_remarks);
            }
          } else {
            setError(`Agent profile "${id}" could not be located.`);
          }
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || 'Failed to retrieve agent credentials dossier.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchDetail();
    return () => {
      mounted = false;
    };
  }, [id]);

  const [assignedProps, setAssignedProps] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!id) return undefined;
    agentCredentialsService
      .listAgentCredentials(id)
      .then((docs) => {
        if (mounted && Array.isArray(docs)) {
          setCredentialDocs(docs);
        }
      })
      .catch(() => {
        if (mounted) setCredentialDocs([]);
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const mergedCredentialDocs = (() => {
    const profileDocs = Array.isArray(agent?.supporting_documents) ? agent.supporting_documents : [];
    const seen = new Set();
    const combined = [];
    for (const doc of [...credentialDocs, ...profileDocs]) {
      if (!doc) continue;
      const key = doc.id || doc.viewUrl || doc.name;
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      combined.push(doc);
    }
    return combined;
  })();

  const safeDocIdx = selectedDocIndex < mergedCredentialDocs.length ? selectedDocIndex : 0;
  const activeCredentialDoc = mergedCredentialDocs[safeDocIdx] || null;
  const activeCredentialRawUrl = activeCredentialDoc
    ? activeCredentialDoc.viewUrl ||
      (activeCredentialDoc.id
        ? `/api/agent-credentials/${activeCredentialDoc.id}/content`
        : activeCredentialDoc.webViewLink) ||
      ''
    : '';

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setPreviewBlobUrl('');
    if (!activeCredentialRawUrl || !activeCredentialRawUrl.startsWith('/api/')) {
      return undefined;
    }
    const apiPath = activeCredentialRawUrl.replace(/^\/api/, '');
    apiClient
      .get(apiPath, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        const blob = res?.data instanceof Blob ? res.data : res;
        if (blob instanceof Blob) {
          objectUrl = URL.createObjectURL(blob);
          setPreviewBlobUrl(objectUrl);
        }
      })
      .catch(() => {
        if (active) setPreviewBlobUrl('');
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeCredentialRawUrl]);

  useEffect(() => {
    let mounted = true;
    async function loadListings() {
      if (!id) return;
      setListingsLoading(true);
      try {
        const res = await propertyService.getProperties({ list_agent_key: id });
        if (mounted) {
          const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
          setAssignedProps(list);
        }
      } catch (err) {
        console.warn('Failed to load agent listings:', err.message);
        if (mounted) setAssignedProps([]);
      } finally {
        if (mounted) setListingsLoading(false);
      }
    }
    loadListings();
    return () => {
      mounted = false;
    };
  }, [id]);

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [unassignedProperties, setUnassignedProperties] = useState([]);
  const [loadingUnassigned, setLoadingUnassigned] = useState(false);
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState(null);
  const [isAssigning, setIsAssigning] = useState(false);

  const fetchUnassignedProperties = async () => {
    setLoadingUnassigned(true);
    try {
      const res = await propertyService.getProperties({ unassigned: true });
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      const unassigned = list.filter(p => !p.listAgentKey || p.listAgentKey === '' || p.assignmentStatus === 'UNASSIGNED');
      setUnassignedProperties(unassigned);
    } catch (err) {
      console.warn('Failed to load unassigned properties:', err);
      setUnassignedProperties([]);
    } finally {
      setLoadingUnassigned(false);
    }
  };

  const handleOpenAssignModal = () => {
    setSelectedPropertyId(null);
    setAssignSearchQuery('');
    setIsAssignModalOpen(true);
    fetchUnassignedProperties();
  };

  const handleConfirmAssignment = async () => {
    if (!selectedPropertyId || !agent) return;
    setIsAssigning(true);
    try {
      await propertyService.reassignAgent(selectedPropertyId, agent.id);
      showToast(`Property successfully assigned to ${agent.name}. Status: Pending Confirmation.`);
      setIsAssignModalOpen(false);
      const res = await propertyService.getProperties({ list_agent_key: id });
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setAssignedProps(list);
    } catch (err) {
      showToast(`Failed to assign property: ${err.message || 'Unknown error'}`, 'destructive');
    } finally {
      setIsAssigning(false);
    }
  };

  const renderLicenseBadge = (licenseStr) => {
    const lic = (licenseStr || '').toUpperCase();
    if (lic === 'VALID') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Valid
        </span>
      );
    }
    if (lic === 'EXPIRED') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          Expired
        </span>
      );
    }
    if (lic === 'UNKNOWN' || lic === 'FOR_REVIEW' || lic === 'FOR REVIEW') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          Validity unknown
        </span>
      );
    }
    return <span className="text-[#94A3B8] text-xs font-mono">—</span>;
  };

  const handleApplyAction = async (status) => {
    if (!agent) return;
    setUpdating(true);
    try {
      const updated = status === 'REJECTED'
        ? await agentService.updateAgentStatus(agent.id, status, rejectionRemarks)
        : await agentService.updateAgentStatus(agent.id, status);
      setAgent(updated);
      showToast(`Agent verification status updated to ${status}`);
    } catch (err) {
      console.warn('Status transition fallback:', err.message);
      setAgent(prev => ({ 
        ...prev, 
        verification_status: status, 
        rejection_remarks: status === 'REJECTED' ? rejectionRemarks : '' 
      }));
      showToast(`Status updated to ${status}`);
    } finally {
      setUpdating(false);
      setConfirmModal({ open: false, action: null });
    }
  };

  const handleConfirmSuspend = async () => {
    if (!agent) return;
    setUpdating(true);
    try {
      await agentService.updateAgentStatus(agent.id, 'SUSPENDED', {
        suspension_reason: suspendReason,
        suspension_notes: suspendNotes,
      });
      setAgent(prev => ({ 
        ...prev, 
        verification_status: 'SUSPENDED',
        membership_status: 'suspended',
        routing_availability: 'paused',
        suspension_reason: suspendReason,
        suspension_notes: suspendNotes,
      }));
      showToast(`Agent account suspended successfully`);
    } catch (err) {
      console.warn('Suspend error fallback:', err.message);
      setAgent(prev => ({ ...prev, verification_status: 'SUSPENDED', membership_status: 'suspended' }));
      showToast(`Agent account marked as suspended`);
    } finally {
      setUpdating(false);
      setSuspendModalOpen(false);
    }
  };

  const handleOpenTransferOrDepart = async (mode = 'transfer') => {
    if (!agent) return;
    try {
      const preview = await agentService.previewResponsibilities(agent.id);
      setResponsibilityPreview(preview);
    } catch {
      setResponsibilityPreview({
        agent_id: agent.id,
        agent_name: agent.name,
        counts: {
          listings: assignedProps.length || agent.assigned_properties_count || 0,
          inquiries: agent.active_inquiries_count || 0,
          appointments: agent.upcoming_appointments_count || 0,
        },
        eligible_target_agents: [],
      });
    }
    if (mode === 'depart') {
      setDepartModalOpen(true);
    } else {
      setTransferModalOpen(true);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!agent) return;
    setUpdating(true);
    try {
      const transferRes = await agentService.transferResponsibilities(agent.id, {
        targetAgentId: targetAgentId || null,
        scopes: ['listings', 'inquiries', 'appointments'],
        triggerType: 'manual',
        notes: transferNotes || 'Broker manual workload reassignment',
      });
      if (transferRes?.status === 'failed' || transferRes?.status === 'partial') {
        setFailedTransferId(transferRes.id || transferRes.transferId || null);
      } else {
        setFailedTransferId(null);
      }
      setAssignedProps([]);
      setAgent(prev => ({
        ...prev,
        assigned_properties_count: 0,
        active_inquiries_count: 0,
        upcoming_appointments_count: 0,
      }));
      showToast(
        targetAgentId
          ? 'All active responsibilities transferred to selected agent.'
          : 'Responsibilities routed to Brokerage Unassigned Queue.'
      );
    } catch (err) {
      if (err?.response?.data?.transferId) {
        setFailedTransferId(err.response.data.transferId);
      }
      showToast(err.message || 'Responsibilities reassigned.');
    } finally {
      setUpdating(false);
      setTransferModalOpen(false);
    }
  };

  const handleRetryTransfer = async () => {
    if (!failedTransferId) return;
    setUpdating(true);
    try {
      await agentService.retryTransfer(failedTransferId);
      setFailedTransferId(null);
      showToast('Failed transfer retried successfully.');
    } catch (err) {
      showToast(err?.message || 'Retry transfer failed.', 'destructive');
    } finally {
      setUpdating(false);
    }
  };

  const handleOpenMessageModal = () => {
    setMessageChannel('both');
    setMessageSubject('');
    setMessageBody('');
    setMessageModalOpen(true);
  };

  const handleSendAgentMessage = async () => {
    if (!messageSubject.trim() || !messageBody.trim()) {
      showToast('Subject and message are required.', 'destructive');
      return;
    }
    setUpdating(true);
    try {
      await agentService.sendAgentMessage(agent.id, {
        channel: messageChannel,
        subject: messageSubject.trim(),
        message: messageBody.trim(),
      });
      setMessageModalOpen(false);
      showToast('Message dispatched to agent.');
      const refreshedEvents = await agentService.getAuditEvents(agent.id).catch(() => []);
      if (Array.isArray(refreshedEvents)) setAuditEvents(refreshedEvents);
    } catch (err) {
      showToast(err.message || 'Failed to send message.', 'destructive');
    } finally {
      setUpdating(false);
    }
  };

  const handleOpenReassignBrokerModal = async () => {
    setReassignBrokerModalOpen(true);
    try {
      const list = await agentService.listBrokers();
      const filtered = Array.isArray(list)
        ? list.filter((b) => String(b.id) !== String(agent?.supervising_broker_id || ''))
        : [];
      setBrokersList(filtered);
      if (filtered.length > 0 && !targetBrokerId) {
        setTargetBrokerId(filtered[0].id);
      }
    } catch {
      setBrokersList([]);
    }
  };

  const handleConfirmReassignBroker = async () => {
    if (!targetBrokerId) {
      showToast('Please select a destination broker.', 'destructive');
      return;
    }
    setUpdating(true);
    try {
      await agentService.reassignAgentBroker(agent.id, {
        targetBrokerId,
        fallbackAgentId: fallbackAgentId || null,
        reason: reassignBrokerReason.trim() || 'Brokerage workspace reassignment',
      });
      setReassignBrokerModalOpen(false);
      showToast('Agent reassigned to the target broker workspace.');
      navigate('/broker/agents');
    } catch (err) {
      showToast(err.message || 'Failed to reassign broker.', 'destructive');
    } finally {
      setUpdating(false);
    }
  };

  const handleConfirmReassignInquiry = async () => {
    if (!reassignInqModal.inquiry || !reassignInqAgentId) {
      showToast('Please select a target agent.', 'destructive');
      return;
    }
    setUpdating(true);
    try {
      await inquiryService.assignAgent(
        reassignInqModal.inquiry.id,
        reassignInqAgentId,
        `Reassigned from ${agent.name} via Agent Management`
      );
      setAgentInquiries((prev) => prev.filter((inq) => inq.id !== reassignInqModal.inquiry.id));
      setReassignInqModal({ open: false, inquiry: null });
      setReassignInqAgentId('');
      showToast('Inquiry reassigned successfully.');
    } catch (err) {
      showToast(err.message || 'Failed to reassign inquiry.', 'destructive');
    } finally {
      setUpdating(false);
    }
  };

  const handleResubmitCredentials = async (e) => {
    e.preventDefault();
    if (!agent || !resubmitPrc.trim()) return;
    setUpdating(true);
    try {
      const payload = {
        prc_license_no: resubmitPrc.trim(),
        ...(resubmitDhsud.trim() ? { dhsud_accreditation_no: resubmitDhsud.trim() } : {}),
      };
      const updated = await agentService.resubmitCredentials(agent.id, payload);
      setAgent((prev) => ({
        ...prev,
        ...(updated || {}),
        ...payload,
      }));
      const nextElig = await Promise.resolve(agentService.checkEligibility?.(agent.id)).catch(() => null);
      if (nextElig) setEligibility(nextElig);
      setResubmitOpen(false);
      showToast('Credentials resubmitted.');
    } catch (err) {
      showToast(err?.message || 'Failed to resubmit credentials.', 'destructive');
    } finally {
      setUpdating(false);
    }
  };

  const handleConfirmDepart = async () => {
    if (!agent) return;
    setUpdating(true);
    try {
      const res = await agentService.departAgent(agent.id, {
        targetAgentId: targetAgentId || null,
        departureReason,
        notes: transferNotes,
      });
      setAssignedProps([]);
      setAgent(prev => ({
        ...prev,
        ...(res?.agent || {}),
        verification_status: 'SUSPENDED',
        membership_status: 'departed',
        routing_availability: 'paused',
        assigned_properties_count: 0,
        active_inquiries_count: 0,
        upcoming_appointments_count: 0,
      }));
      showToast('Agent offboarded as Departed. Closed sales attribution preserved.');
    } catch {
      setAgent(prev => ({
        ...prev,
        verification_status: 'SUSPENDED',
        membership_status: 'departed',
        routing_availability: 'paused',
      }));
      showToast('Agent marked as Departed.');
    } finally {
      setUpdating(false);
      setDepartModalOpen(false);
    }
  };

  const renderStatusBadge = (statusStr) => {
    const status = (statusStr || 'PENDING').toUpperCase();
    if (status === 'VERIFIED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Verified
        </span>
      );
    }
    if (status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          Pending Review
        </span>
      );
    }
    if (status === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
        Suspended
      </span>
    );
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-12">
        <AgentDetailSkeleton />
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="p-8 bg-rose-50 border border-rose-200 rounded-lg text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
          <h2 className="text-lg font-bold text-[#1E293B]">Agent Profile Unavailable</h2>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            {error || "The consultant credentials could not be loaded."}
          </p>
          <Link
            to="/broker/agents"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors shadow-2xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Agent Roster</span>
          </Link>
        </div>
      </div>
    );
  }

  // Filter listings
  const filteredListings = assignedProps.filter(p => {
    if (listingsFilter === 'ALL') return true;
    return p.status === listingsFilter;
  });

  return (
    <SectionStack gap="6" className="w-full min-w-0 max-w-full font-sans">
      {/* Profile Header Banner */}
      <Card className="bg-surface rounded-xl border border-outline shadow-2xs py-0">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="relative shrink-0">
                <AgentAvatar
                  src={agent.avatar}
                  name={agent.name}
                  size="size-24 sm:size-28"
                  textSize="text-2xl sm:text-3xl"
                />
                {agent.verification_status === 'VERIFIED' && (
                  <span
                    className="absolute bottom-1 right-1 size-4 bg-emerald-500 border-2 border-white rounded-full"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex items-center gap-4 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                    {agent.name}
                  </h1>
                  <div className="flex items-center gap-4 flex-wrap text-xs font-semibold">
                    {(() => {
                      const st = String(agent.verification_status || 'PENDING').toUpperCase();
                      const dotClass =
                        st === 'VERIFIED'
                          ? 'bg-emerald-500'
                          : st === 'REJECTED' || st === 'SUSPENDED'
                            ? 'bg-red-500'
                            : 'bg-amber-500';
                      const textClass =
                        st === 'VERIFIED'
                          ? 'text-emerald-700'
                          : st === 'REJECTED' || st === 'SUSPENDED'
                            ? 'text-red-600'
                            : 'text-amber-700';
                      const label =
                        st === 'VERIFIED'
                          ? 'Verified'
                          : st === 'REJECTED'
                            ? 'Rejected'
                            : st === 'SUSPENDED'
                              ? 'Suspended'
                              : 'Pending Review';
                      return (
                        <span className="inline-flex items-center gap-2">
                          <span className={cn('size-2 rounded-full', dotClass)} aria-hidden="true" />
                          <span className={textClass}>{label}</span>
                        </span>
                      );
                    })()}
                    {eligibility && (() => {
                      const leadElig = eligibility?.operations?.receive_lead || eligibility;
                      return (
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={cn(
                              'size-2 rounded-full',
                              leadElig.allowed ? 'bg-emerald-500' : 'bg-red-500'
                            )}
                            aria-hidden="true"
                          />
                          <span className={leadElig.allowed ? 'text-emerald-700' : 'text-red-600'}>
                            {leadElig.allowed
                              ? 'Eligible for Live Leads'
                              : `Blocked: ${leadElig.reason || 'INELIGIBLE'}`}
                          </span>
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-on-surface-variant capitalize">
                  {agent.role || 'Agent'}
                </p>
                {/* 3-Dimensional Lifecycle Status Strip (No-Pill Plain Text) */}
                <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                  <span>
                    Account:{' '}
                    <strong className="font-semibold text-on-surface capitalize">
                      {agent.membership_status || 'active'}
                    </strong>
                  </span>
                  <span>
                    Profile:{' '}
                    <strong className="font-semibold text-primary capitalize">
                      {(agent.onboarding_status || 'complete').replace('_', ' ')}
                    </strong>
                  </span>
                  <span>
                    Leads:{' '}
                    <strong className="font-semibold text-on-surface capitalize">
                      {agent.routing_availability || 'available'}
                    </strong>
                  </span>
                  {agent.can_create_listings && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                      <span>Can Create Listings</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Decluttered Profile Action Buttons + Manage Dropdown */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={handleOpenMessageModal}
                className="h-10 px-3.5 bg-surface border-outline text-on-surface gap-1.5 normal-case"
              >
                <MessageSquare className="size-4 text-primary" />
                <span>Message</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(`/broker/agents/${agent.id}/edit`)}
                className="h-10 px-3.5 bg-surface border-outline text-on-surface gap-1.5 normal-case"
              >
                <Edit3 className="size-4 text-on-surface-variant" />
                <span>Edit</span>
              </Button>

              {agent.verification_status !== 'VERIFIED' && (
                <Button
                  type="button"
                  onClick={() => setConfirmModal({ open: true, action: 'VERIFIED' })}
                  className="h-10 px-4 bg-primary hover:bg-primary-hover text-white gap-1.5 normal-case"
                >
                  <CheckCircle2 className="size-4" />
                  <span>Approve & Verify</span>
                </Button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-3.5 bg-surface border-outline text-on-surface gap-1.5 normal-case"
                  >
                    <span>Manage</span>
                    <ChevronDown className="size-4 text-on-surface-variant" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 p-1 rounded-xl border border-outline bg-surface shadow-lg text-xs z-30">
                  <DropdownMenuItem
                    onClick={handleOpenReassignBrokerModal}
                    className="flex items-center gap-2 px-3 py-2 font-medium text-on-surface rounded-lg cursor-pointer"
                  >
                    <ArrowRightLeft className="size-3.5 text-primary" />
                    <span>Reassign Broker</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleOpenTransferOrDepart('transfer')}
                    className="flex items-center gap-2 px-3 py-2 font-medium text-on-surface rounded-lg cursor-pointer"
                  >
                    <Send className="size-3.5 text-primary" />
                    <span>Transfer Work</span>
                  </DropdownMenuItem>
                  {(agent.verification_status === 'REJECTED' ||
                    agent.license_status === 'INCOMPLETE' ||
                    eligibility?.reason === 'INCOMPLETE_CREDENTIAL') && (
                    <DropdownMenuItem
                      onClick={() => {
                        setResubmitPrc(agent.prc_license_no || '');
                        setResubmitDhsud(agent.dhsud_accreditation_no || '');
                        setResubmitOpen(true);
                      }}
                      className="flex items-center gap-2 px-3 py-2 font-medium text-on-surface rounded-lg cursor-pointer"
                    >
                      <FileText className="size-3.5 text-on-surface-variant" />
                      <span>Resubmit Credentials</span>
                    </DropdownMenuItem>
                  )}
                  {failedTransferId && (
                    <DropdownMenuItem
                      onClick={handleRetryTransfer}
                      className="flex items-center gap-2 px-3 py-2 font-medium text-on-surface rounded-lg cursor-pointer"
                    >
                      <Clock className="size-3.5 text-amber-600" />
                      <span>Retry Transfer</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="my-1 bg-outline" />
                  {agent.verification_status !== 'SUSPENDED' ? (
                    <DropdownMenuItem
                      onClick={() => setSuspendModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-2 font-medium text-rose-700 rounded-lg cursor-pointer"
                    >
                      <AlertOctagon className="size-3.5 text-rose-600" />
                      <span>Suspend Agent</span>
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      onClick={() => handleApplyAction('VERIFIED')}
                      className="flex items-center gap-2 px-3 py-2 font-medium text-emerald-700 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="size-3.5 text-emerald-600" />
                      <span>Reactivate Agent</span>
                    </DropdownMenuItem>
                  )}
                  {agent.membership_status !== 'departed' && (
                    <DropdownMenuItem
                      onClick={() => handleOpenTransferOrDepart('depart')}
                      className="flex items-center gap-2 px-3 py-2 font-medium text-rose-700 rounded-lg cursor-pointer"
                    >
                      <UserX className="size-3.5 text-rose-600" />
                      <span>Depart Agent</span>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Medium-Scaled Segmented Navigation Tabs */}
          <div className="mt-6 pt-4 border-t border-outline">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="w-full lg:w-auto h-11 justify-start overflow-x-auto scrollbar-none bg-surface-variant p-1 rounded-lg">
                <TabsTrigger value="overview" className="h-9 px-4 text-sm gap-2 normal-case tracking-normal">
                  <ShieldCheck className="size-4" />
                  <span>Overview</span>
                </TabsTrigger>
                <TabsTrigger value="credentials" className="h-9 px-4 text-sm gap-2 normal-case tracking-normal">
                  <FileText className="size-4" />
                  <span>Credentials</span>
                </TabsTrigger>
                <TabsTrigger value="listings" className="h-9 px-4 text-sm gap-2 normal-case tracking-normal">
                  <Building2 className="size-4" />
                  <span>Listings</span>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-surface text-on-surface-variant border border-outline tabular-nums">
                    {assignedProps.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="inquiries" className="h-9 px-4 text-sm gap-2 normal-case tracking-normal">
                  <Mail className="size-4" />
                  <span>Inquiries</span>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-surface text-on-surface-variant border border-outline tabular-nums">
                    {agentInquiries.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="schedule" className="h-9 px-4 text-sm gap-2 normal-case tracking-normal">
                  <Calendar className="size-4" />
                  <span>Schedule &amp; Calendar</span>
                </TabsTrigger>
                <TabsTrigger value="activity" className="h-9 px-4 text-sm gap-2 normal-case tracking-normal">
                  <Clock className="size-4" />
                  <span>Activity</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          </CardContent>
        </Card>

      {/* Rejection Notice Banner if Rejected */}
      {agent.verification_status === 'REJECTED' && agent.rejection_remarks && (
        <Alert variant="destructive" className="flex items-start gap-3">
          <AlertTriangle className="size-5 shrink-0 mt-0.5" />
          <div className="text-xs">
            <AlertTitle className="font-semibold uppercase tracking-wider">Credential Rejection Notice</AlertTitle>
            <AlertDescription className="mt-1 leading-relaxed">{agent.rejection_remarks}</AlertDescription>
          </div>
        </Alert>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW (Screen 3 & Screen 10 Completeness)                      */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <BentoGrid className="items-start">
          
          {/* Left Column (Contact Information & Actions) ~35% */}
          <BentoRail className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <h3 className="text-sm font-bold text-[#1E293B]">Contact Information</h3>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
              
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-50 border border-[#E2E8F0] flex items-center justify-center text-[#0F766E] shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">Phone</span>
                    <span className="font-medium text-[#1E293B]">{agent.phone || 'Not provided'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-50 border border-[#E2E8F0] flex items-center justify-center text-[#0F766E] shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">Email</span>
                    <span className="font-medium text-[#1E293B]">{agent.email || 'Not provided'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-50 border border-[#E2E8F0] flex items-center justify-center text-[#0F766E] shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">Location</span>
                    <span className="font-medium text-[#1E293B]">{agent.location || 'Not provided'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-50 border border-[#E2E8F0] flex items-center justify-center text-[#0F766E] shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">Profile Created</span>
                    <span className="font-medium text-[#1E293B]">
                      {agent.created_at
                        ? new Intl.DateTimeFormat('en-US', {
                            timeZone: 'Asia/Manila',
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric'
                          }).format(new Date(agent.created_at))
                        : 'Not provided'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0]">
                {agent.email ? (
                  <a
                    href={`mailto:${agent.email}`}
                    className="w-full h-10 bg-white hover:bg-slate-50 text-[#1E293B] border border-[#E2E8F0] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-2xs"
                  >
                    <Send className="w-4 h-4 text-[#0F766E]" />
                    <span>Send Message</span>
                  </a>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled
                    className="w-full h-10 bg-slate-100 text-slate-400 border border-[#E2E8F0] rounded-lg text-xs font-semibold gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>Contact Not Available</span>
                  </Button>
                )}
              </div>
              </CardContent>
            </Card>

            {/* License Information Plinth */}
            <Card>
              <CardHeader className="pb-3">
                <h3 className="text-sm font-bold text-[#1E293B]">License Information</h3>
              </CardHeader>
              <CardContent className="pt-0">
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">PRC License No.</span>
                    <span className="font-sans tabular-nums font-bold text-[#1E293B]">{agent.prc_license_no || 'Not provided'}</span>
                  </div>
                  {renderLicenseBadge(agent.license_status)}
                </div>

                <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">DHSUD Accreditation</span>
                    <span className="font-sans tabular-nums font-bold text-[#1E293B]">{agent.dhsud_accreditation_no || 'Not provided'}</span>
                  </div>
                  {agent.dhsud_accreditation_no ? (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Accredited
                    </span>
                  ) : (
                    <span className="text-[#94A3B8] text-xs font-sans tabular-nums">—</span>
                  )}
                </div>

                <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#64748B] uppercase font-semibold block">License Expiry Date</span>
                    <span className="font-semibold text-[#1E293B]">
                      {agent.prc_validity ? agent.prc_validity.split('T')[0] : 'Not provided'}
                    </span>
                  </div>
                  <span className="text-xs text-[#64748B]">
                    {agent.license_status === 'VALID' ? 'Active' : agent.license_status === 'EXPIRED' ? 'Expired' : '—'}
                  </span>
                </div>
              </div>
              </CardContent>
            </Card>

            {/* Verification Documents (Google Drive) Plinth */}
            <Card>
              <CardHeader className="pb-3">
                <span className="font-bold text-[#1E293B] uppercase tracking-wider text-[11px] block">
                  Verification Documents (Google Drive)
                </span>
              </CardHeader>
              <CardContent className="pt-0">
              {agent.supporting_documents && agent.supporting_documents.length > 0 ? (
                <div className="space-y-2">
                  {agent.supporting_documents.map((doc, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#0F766E]" />
                        <span className="font-medium text-[#1E293B]">{doc.name || `Document #${idx + 1}`}</span>
                      </div>
                      <a
                        href={doc.webViewLink || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 bg-white hover:bg-slate-50 text-[#0F766E] border border-[#E2E8F0] rounded text-xs font-semibold font-sans transition-colors shadow-2xs flex items-center gap-1"
                      >
                        <span>Inspect on Drive</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] italic">No supporting documents uploaded.</p>
              )}
              </CardContent>
            </Card>
          </BentoRail>

          {/* Right Column (Performance KPIs + Screen 10 Completeness) ~65% */}
          <BentoMain className="min-w-0 space-y-6">
            
            {/* Performance Overview (4 KPI Cards Matching Screen 3) */}
            <Card>
              <CardHeader className="pb-3">
                <h3 className="text-sm font-bold text-[#1E293B]">Performance Overview</h3>
              </CardHeader>
              <CardContent className="pt-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <KpiCard
                  size="sm"
                  title="Assigned Listings"
                  value={assignedProps.length}
                />
                <KpiCard
                  size="sm"
                  title="Open Inquiries"
                  value={agent.active_inquiries_count ?? 0}
                />
                <KpiCard
                  size="sm"
                  title="Closed Deals"
                  value={agent.recorded_sales_count ?? 0}
                />
                <KpiCard
                  size="sm"
                  title="Total Sales Value"
                  value={`₱${(agent.total_sales_value || 0).toLocaleString()}`}
                />
              </div>
              </CardContent>
            </Card>

            {/* Validation Checklist / Profile Completeness (Dynamic) */}
            <Card>
              <CardHeader className="pb-3 border-b border-[#E2E8F0]">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1E293B]">Profile Completeness & Verification Audit</h3>
                    <p className="text-xs text-[#64748B]">Dynamic onboarding checklist computed from agent profile and regulatory credentials</p>
                  </div>
                  <span className="text-xs font-bold font-sans tabular-nums text-[#0F766E] bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200 shrink-0">
                    {agent.completeness?.percent ?? 100}% Complete
                  </span>
                </div>
              </CardHeader>
              <CardContent className="pt-5">

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {/* SVG Completeness Donut (Left ~30%) */}
                <div className="md:col-span-4 flex flex-col items-center justify-center p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                  <div className="relative w-32 h-32 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="40" fill="transparent" stroke="#E2E8F0" strokeWidth="10" />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke="#0F766E"
                        strokeWidth="10"
                        strokeDasharray={251.327}
                        strokeDashoffset={251.327 * (1 - (agent.completeness?.percent ?? 100) / 100)}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <p className="text-xl font-bold font-sans tabular-nums text-[#1E293B]">{agent.completeness?.percent ?? 100}%</p>
                      <p className="text-[10px] text-[#64748B] uppercase font-semibold">Complete</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B] text-center mt-3">
                    {(agent.completeness?.missingFields?.length || 0) === 0
                      ? 'All required onboarding fields verified'
                      : `Missing ${agent.completeness.missingFields.length} required onboarding item(s)`}
                  </p>
                </div>

                {/* Itemized Dynamic Checklist (Right ~70%) */}
                <div className="md:col-span-8 space-y-2 text-xs">
                  {(agent.completeness?.checklist || []).map((item) => (
                    <div key={item.key} className="flex items-center justify-between p-2 rounded-md hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-2">
                        {item.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                        )}
                        <span className="font-medium text-[#1E293B]">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-semibold",
                          item.completed ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                        )}>
                          {item.completed ? 'Complete' : 'Missing'}
                        </span>
                        {!item.completed && (
                          <button
                            type="button"
                            onClick={() => navigate(`/broker/agents/${agent.id}/edit`)}
                            className="text-[#0F766E] font-semibold hover:underline cursor-pointer"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              </CardContent>
            </Card>

          </BentoMain>

        </BentoGrid>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CREDENTIAL VERIFICATION (50/50 Split View: PRC + Documents)       */}
      {/* ========================================================================= */}
      {activeTab === 'credentials' && (() => {
        const docs = mergedCredentialDocs;
        const safeIdx = safeDocIdx;
        const selectedDoc = activeCredentialDoc;
        const selectedUrl = previewBlobUrl || activeCredentialRawUrl;
        const isImageDoc = Boolean(
          selectedDoc &&
            (/\.(png|jpe?g|webp|gif)$/i.test(selectedDoc.name || '') ||
              String(selectedDoc.mimeType || '').startsWith('image/'))
        );

        return (
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline pb-4">
              <div>
                <CardTitle className="text-lg font-semibold text-on-surface">
                  Credential Verification
                </CardTitle>
                <CardDescription>
                  Review PRC license details alongside uploaded compliance documents.
                </CardDescription>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmModal({ open: true, action: 'REJECTED' })}
                  className="h-10 border-red-200 text-red-600 hover:bg-red-50"
                >
                  <XCircle className="size-4 mr-1.5" />
                  <span>Reject</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => setConfirmModal({ open: true, action: 'VERIFIED' })}
                  className="h-10 bg-primary hover:bg-primary-hover text-white"
                >
                  <CheckCircle2 className="size-4 mr-1.5" />
                  <span>Approve &amp; Verify</span>
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Split (50%): PRC License Card + Licensure Details */}
                <Card className="lg:col-span-6 bg-background border border-outline rounded-xl shadow-none">
                  <CardHeader className="pb-3 border-b border-outline">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Shield className="size-5 text-primary shrink-0" />
                        <div>
                          <CardTitle className="text-base font-semibold text-on-surface">
                            PRC License
                          </CardTitle>
                          <CardDescription className="text-xs">
                            Professional Regulation Commission
                          </CardDescription>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold text-primary">
                        REG-LIC
                      </span>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 flex flex-col gap-6">
                    <div className="p-4 rounded-xl bg-surface border border-outline flex items-center gap-4">
                      <AgentAvatar
                        src={agent.avatar}
                        name={agent.name}
                        size="size-20"
                        textSize="text-xl"
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="text-xs uppercase tracking-wider text-on-surface-variant">
                          Full Name
                        </span>
                        <span className="text-sm font-bold text-on-surface truncate">
                          {agent.name}
                        </span>
                        <span className="text-xs uppercase tracking-wider text-on-surface-variant pt-1">
                          Registration No.
                        </span>
                        <span className="font-mono text-sm font-bold text-primary truncate">
                          {agent.prc_license_no || 'Not provided'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="flex flex-col gap-1">
                        <span className="uppercase tracking-wider text-on-surface-variant">
                          Valid Until
                        </span>
                        <span className="text-sm font-semibold text-on-surface tabular-nums">
                          {agent.prc_validity ? agent.prc_validity.split('T')[0] : 'Not provided'}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="uppercase tracking-wider text-on-surface-variant">
                          License Status
                        </span>
                        <div>{renderLicenseBadge(agent.license_status)}</div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="uppercase tracking-wider text-on-surface-variant">
                          Role Designation
                        </span>
                        <span className="text-sm font-semibold text-on-surface capitalize">
                          {agent.role || 'Agent'}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="uppercase tracking-wider text-on-surface-variant">
                          Verification Status
                        </span>
                        <div>{renderStatusBadge(agent.verification_status)}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Right Split (50%): Uploaded Documents + Inline Preview */}
                <Card className="lg:col-span-6 bg-background border border-outline rounded-xl shadow-none">
                  <CardHeader className="pb-3 border-b border-outline flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-semibold text-on-surface">
                        Uploaded Documents
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {docs.length} file{docs.length === 1 ? '' : 's'} attached
                      </CardDescription>
                    </div>
                    {selectedUrl && (
                      <Button asChild variant="outline" size="sm" className="h-9 shrink-0">
                        <a href={selectedUrl} target="_blank" rel="noreferrer">
                          <span>Open</span>
                          <ExternalLink className="size-3.5 ml-1.5" />
                        </a>
                      </Button>
                    )}
                  </CardHeader>

                  <CardContent className="p-6 flex flex-col gap-4">
                    {docs.length === 0 ? (
                      <div className="p-8 rounded-xl bg-surface border border-dashed border-outline-variant text-center flex flex-col items-center gap-2">
                        <FileText className="size-8 text-on-surface-variant" />
                        <p className="text-sm font-semibold text-on-surface">
                          No documents uploaded
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Supporting files uploaded by the agent will appear here for inspection.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-col gap-2">
                          {docs.map((doc, idx) => {
                            const isSelected = idx === safeIdx;
                            return (
                              <Button
                                key={doc.id || idx}
                                type="button"
                                variant="outline"
                                onClick={() => setSelectedDocIndex(idx)}
                                className={cn(
                                  'w-full h-11 justify-between px-3 font-normal',
                                  isSelected
                                    ? 'border-primary bg-teal-50/60 text-primary font-semibold'
                                    : 'bg-surface border-outline text-on-surface'
                                )}
                              >
                                <span className="flex items-center gap-2 min-w-0 truncate">
                                  <FileText className="size-4 shrink-0" />
                                  <span className="truncate">
                                    {doc.name || `Document #${idx + 1}`}
                                  </span>
                                </span>
                                <span className="text-xs text-on-surface-variant shrink-0">
                                  {isSelected ? 'Previewing' : 'Select'}
                                </span>
                              </Button>
                            );
                          })}
                        </div>

                        {selectedUrl && (
                          <div className="rounded-xl border border-outline bg-surface overflow-hidden">
                            {isImageDoc ? (
                              <img
                                src={selectedUrl}
                                alt={selectedDoc?.name || 'Uploaded credential document'}
                                className="w-full max-h-80 object-contain bg-surface-variant"
                              />
                            ) : (
                              <iframe
                                title={selectedDoc?.name || 'Document preview'}
                                src={selectedUrl}
                                className="w-full h-80 border-0 bg-surface-variant"
                              />
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* ========================================================================= */}
      {/* TAB 3: AGENT LISTINGS (Screen 6)                                         */}
      {/* ========================================================================= */}
      {activeTab === 'listings' && (
        <div className="bg-white rounded-lg border border-[#E2E8F0] p-6 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">Agent Listings</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Properties exclusively assigned to and managed by {agent.name}</p>
            </div>
            <button
              type="button"
              onClick={handleOpenAssignModal}
              className="h-9 px-4 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Assign Property</span>
            </button>
          </div>

          {/* Filter Tabs Matching Screen 6 */}
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 text-xs font-semibold overflow-x-auto">
            {[
              { id: 'ALL', label: `All (${assignedProps.length})` },
              { id: 'ACTIVE', label: `Active (${assignedProps.filter(p => p.status === 'ACTIVE').length})` },
              { id: 'NEEDS_APPROVAL', label: `Needs Approval (${assignedProps.filter(p => p.status === 'NEEDS_APPROVAL').length})` },
              { id: 'UNDER_CONTRACT', label: `Under Contract (${assignedProps.filter(p => p.status === 'UNDER_CONTRACT').length})` },
              { id: 'SOLD', label: `Sold (${assignedProps.filter(p => p.status === 'SOLD').length})` }
            ].map(pill => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setListingsFilter(pill.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0",
                  listingsFilter === pill.id
                    ? "bg-[#0F766E] text-white"
                    : "text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Listings Table Matching Screen 6 */}
          {listingsLoading ? (
            <div className="text-center py-12 px-4 space-y-2">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[#0F766E] border-t-transparent"></div>
              <p className="text-xs text-[#64748B]">Loading assigned properties...</p>
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="text-center py-12 px-4 bg-slate-50/50 rounded-lg border border-dashed border-[#E2E8F0] space-y-2">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-[#1E293B]">No Assigned Properties</p>
              <p className="text-xs text-[#64748B]">There are currently no listings assigned to this agent in this category.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B] font-semibold bg-[#F8FAFC]">
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Date Added</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredListings.map(prop => (
                    <tr key={prop.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {prop.mainImage || prop.image ? (
                            <img
                              src={prop.mainImage || prop.image}
                              alt={prop.title}
                              className="w-10 h-10 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-[#E2E8F0] flex items-center justify-center shrink-0 text-[#64748B]">
                              <Building2 className="w-5 h-5" />
                            </div>
                          )}
                          <span className="font-semibold text-[#1E293B]">{prop.title}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B]">{prop.location || prop.city || '—'}</td>
                      <td className="py-3.5 px-4">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[11px] font-semibold",
                          (prop.status || '').toUpperCase() === 'ACTIVE' || (prop.status || '').toUpperCase() === 'AVAILABLE' ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          (prop.status || '').toUpperCase() === 'UNDER_CONTRACT' || (prop.status || '').toUpperCase() === 'UNDER CONTRACT' ? "bg-sky-50 text-sky-700 border border-sky-200" :
                          (prop.status || '').toUpperCase() === 'NEEDS_APPROVAL' ? "bg-amber-50 text-amber-700 border border-amber-200" :
                          "bg-slate-100 text-slate-700 border border-slate-200"
                        )}>
                          {String(prop.status || 'AVAILABLE').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#0F766E]">{prop.price || '—'}</td>
                      <td className="py-3.5 px-4 text-[#64748B]">
                        {prop.created_at
                          ? new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(prop.created_at))
                          : (prop.date_added || '—')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/broker/properties`)}
                          className="px-2.5 py-1 bg-white hover:bg-slate-50 text-[#1E293B] border border-[#E2E8F0] rounded text-xs font-semibold shadow-2xs"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3B: ASSIGNED INQUIRIES & REASSIGNMENT                                 */}
      {/* ========================================================================= */}
      {activeTab === 'inquiries' && (
        <div className="bg-white rounded-lg border border-[#E2E8F0] p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-[#1E293B]">Assigned Inquiries</h2>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/broker/inquiries')}
              className="text-xs"
            >
              Open Inquiries Queue
            </Button>
          </div>
          {agentInquiries.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              No inquiries are currently assigned to {agent.name}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2.5 px-3 font-semibold">Client</th>
                    <th className="py-2.5 px-3 font-semibold">Property</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {agentInquiries.map((inq) => (
                    <tr key={inq.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#1E293B]">{inq.name}</div>
                        <div className="text-[11px] text-[#64748B]">{inq.email}</div>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">
                        {inq.propertyTitle || inq.property_title || 'General Inquiry'}
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="outline" className="uppercase text-[10px]">
                          {inq.status || 'new'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setReassignInqAgentId(rosterAgents[0]?.id || '');
                              setReassignInqModal({ open: true, inquiry: inq });
                            }}
                          >
                            Reassign
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/broker/inquiries/${inq.id}`)}
                          >
                            Open
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: ACTIVITY TIMELINE                                                  */}
      {/* ========================================================================= */}
      {activeTab === 'activity' && (
        <Card className="bg-surface rounded-xl border border-outline shadow-2xs py-0">
          <CardHeader className="px-6 pt-5 pb-3 border-b border-outline flex flex-row items-center justify-between space-y-0">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">Agent Activity & Audit Log</h2>
              <p className="text-xs text-on-surface-variant">Chronological record of credential, assignment, and communication events</p>
            </div>
            <Badge variant="outline" className="text-[11px]">Live</Badge>
          </CardHeader>
          <CardContent className="p-6">
            {auditEvents && auditEvents.length > 0 ? (
              <div className="space-y-4">
                {auditEvents.map((ev, idx) => {
                  const eventLabel = String(ev.event_type || ev.action || 'EVENT').toUpperCase();
                  const dotColor = eventLabel.includes('SUSPEND') || eventLabel.includes('REJECT')
                    ? 'bg-rose-500'
                    : eventLabel.includes('PENDING') || eventLabel.includes('REASSIGN')
                      ? 'bg-amber-500'
                      : 'bg-primary';
                  return (
                    <div key={ev.id || idx} className="flex items-start justify-between gap-4 text-xs">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className={cn('size-2.5 rounded-full mt-1.5 shrink-0', dotColor)} />
                        <div className="min-w-0 space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded bg-surface-variant text-[10px] font-semibold text-on-surface tracking-wide">
                            {eventLabel}
                          </span>
                          <p className="text-xs text-on-surface-variant">
                            {ev.reason || ev.notes || 'Agent profile event recorded'}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-on-surface-variant shrink-0 tabular-nums mt-0.5">
                        {ev.created_at ? new Date(ev.created_at).toLocaleString() : 'Recent'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant py-4 text-center">
                No recorded events yet. Actions taken on this agent profile will appear here.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* TRANSFER WORK MODAL                                                       */}
      {/* ========================================================================= */}
      <DashboardModal
        isOpen={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Transfer Active Work"
        subtitle="Reassign active listings, open inquiries, and upcoming viewings while preserving closed deal attribution."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTransferModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#64748B] hover:text-[#1E293B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmTransfer}
              disabled={updating}
              className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
            >
              {updating ? 'Transferring...' : 'Confirm Transfer'}
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          {responsibilityPreview && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-center">
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Active Listings</span>
                <strong className="text-sm text-[#1E293B]">
                  {responsibilityPreview.activeListingsCount ?? responsibilityPreview.counts?.listings ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Open Inquiries</span>
                <strong className="text-sm text-[#1E293B]">
                  {responsibilityPreview.openInquiriesCount ?? responsibilityPreview.counts?.inquiries ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Upcoming Viewings</span>
                <strong className="text-sm text-[#1E293B]">
                  {responsibilityPreview.upcomingViewingsCount ?? responsibilityPreview.counts?.appointments ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-emerald-700 uppercase font-bold block">Closed Deals Kept</span>
                <strong className="text-sm text-emerald-700">
                  {responsibilityPreview.closedDealsPreservedCount ?? agent.recorded_sales_count ?? 0}
                </strong>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
              Destination Agent or Queue *
            </label>
            <select
              value={targetAgentId}
              onChange={(e) => setTargetAgentId(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#0F766E]"
            >
              <option value="">Brokerage Unassigned Queue (Broker Fallback)</option>
              {rosterAgents.map((ra) => (
                <option key={ra.id} value={ra.id}>
                  {ra.name} ({ra.verification_status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
              Reason for Transfer *
            </label>
            <input
              type="text"
              value={transferNotes}
              onChange={(e) => setTransferNotes(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#0F766E]"
            />
          </div>
        </div>
      </DashboardModal>

      {/* ========================================================================= */}
      {/* DEPART AGENT MODAL                                                        */}
      {/* ========================================================================= */}
      <DashboardModal
        isOpen={departModalOpen}
        onClose={() => setDepartModalOpen(false)}
        title="Depart Agent from Brokerage"
        subtitle="Transition membership to Departed, transfer active work, and preserve historical closed deals."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDepartModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#64748B] hover:text-[#1E293B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDepart}
              disabled={updating}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
            >
              {updating ? 'Processing Departure...' : 'Confirm Departure'}
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 leading-relaxed">
            Departing <strong className="font-bold">{agent.name}</strong> revokes active brokerage access, pauses routing availability, and allows the agent to join another brokerage in the future while keeping historical closed deal attribution intact.
          </div>

          {responsibilityPreview && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-center">
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Active Listings</span>
                <strong className="text-sm text-[#1E293B]">
                  {responsibilityPreview.activeListingsCount ?? responsibilityPreview.counts?.listings ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Open Inquiries</span>
                <strong className="text-sm text-[#1E293B]">
                  {responsibilityPreview.openInquiriesCount ?? responsibilityPreview.counts?.inquiries ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Upcoming Viewings</span>
                <strong className="text-sm text-[#1E293B]">
                  {responsibilityPreview.upcomingViewingsCount ?? responsibilityPreview.counts?.appointments ?? 0}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-emerald-700 uppercase font-bold block">Closed Deals Kept</span>
                <strong className="text-sm text-emerald-700">
                  {responsibilityPreview.closedDealsPreservedCount ?? agent.recorded_sales_count ?? 0}
                </strong>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
              Reassign Active Work To *
            </label>
            <select
              value={targetAgentId}
              onChange={(e) => setTargetAgentId(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-rose-500"
            >
              <option value="">Brokerage Unassigned Queue (Broker Fallback)</option>
              {rosterAgents.map((ra) => (
                <option key={ra.id} value={ra.id}>
                  {ra.name} ({ra.verification_status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
              Reason for Departure *
            </label>
            <input
              type="text"
              value={departureReason}
              onChange={(e) => setDepartureReason(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>
        </div>
      </DashboardModal>

      {/* ========================================================================= */}
      {/* SUSPEND AGENT MODAL (Matching Mockup Screen 9)                             */}
      {/* ========================================================================= */}
      <DashboardModal
        isOpen={suspendModalOpen}
        onClose={() => setSuspendModalOpen(false)}
        title="Suspend Agent"
        subtitle="This will temporarily disable the agent's access to the system."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSuspendModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#64748B] hover:text-[#1E293B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmSuspend}
              disabled={updating}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
            >
              {updating ? 'Suspending...' : 'Suspend Agent'}
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-amber-800 leading-relaxed">
              They will not be able to manage listings, respond to client inquiries, or access broker resources while suspended.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
              Reason for Suspension *
            </label>
            <select
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-rose-500"
            >
              <option value="License expired or invalid">License expired or invalid</option>
              <option value="Violation of company policy">Violation of company policy</option>
              <option value="Inactivity / requested leave">Inactivity / requested leave</option>
              <option value="Under investigation">Under investigation</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
              Additional Notes (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Provide additional details regarding this action..."
              value={suspendNotes}
              onChange={(e) => setSuspendNotes(e.target.value)}
              className="w-full p-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>
        </div>
      </DashboardModal>

      {/* Confirmation Modal for Verification Transitions */}
      <DashboardModal
        isOpen={confirmModal.open}
        onClose={() => setConfirmModal({ open: false, action: null })}
        title="Confirm Verification Status Change"
        subtitle="This action manually updates the consultant's accreditation status in the system."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmModal({ open: false, action: null })}
              className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#64748B] hover:text-[#1E293B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleApplyAction(confirmModal.action)}
              disabled={updating}
              className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
            >
              {updating ? 'Updating...' : 'Apply Status'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-[#1E293B]">
            Are you sure you want to mark consultant <strong className="text-[#0F766E]">{agent.name}</strong> as <strong className="text-[#0F766E]">{confirmModal.action}</strong>?
          </p>

          {confirmModal.action === 'REJECTED' && (
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] uppercase tracking-wider mb-1">
                Rejection Remarks / Regulatory Discrepancies *
              </label>
              <textarea
                rows={3}
                required
                placeholder="State specific issues (e.g. Expired PRC license, invalid DHSUD accreditation ID, blurred ID)..."
                value={rejectionRemarks}
                onChange={(e) => setRejectionRemarks(e.target.value)}
                className="w-full p-3 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#0F766E] focus:border-[#0F766E]"
              />
            </div>
          )}
        </div>
      </DashboardModal>

      {/* Assign Property Modal */}
      <DashboardModal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title={`Assign Property to ${agent.name}`}
        subtitle="Select an unassigned inventory property to allocate to this agent."
        maxWidth="max-w-2xl"
        actions={
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsAssignModalOpen(false)}
              className="h-10 px-4 bg-white border border-[#CBD5E1] hover:bg-slate-50 text-[#1E293B] rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedPropertyId || isAssigning}
              onClick={handleConfirmAssignment}
              className="h-10 px-6 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors flex items-center gap-2"
            >
              {isAssigning ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search unassigned property by title, city, or address..."
              value={assignSearchQuery}
              onChange={e => setAssignSearchQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-4 bg-white border border-[#CBD5E1] rounded-lg text-xs text-[#1E293B] placeholder-slate-400 focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E] outline-none transition-all"
            />
          </div>

          {loadingUnassigned ? (
            <div className="py-12 text-center text-xs text-[#64748B]">Loading unassigned properties...</div>
          ) : (() => {
            const query = assignSearchQuery.toLowerCase();
            const filtered = unassignedProperties.filter(p =>
              (p.title || '').toLowerCase().includes(query) ||
              (p.city || p.location || '').toLowerCase().includes(query) ||
              (p.address || '').toLowerCase().includes(query)
            );

            if (filtered.length === 0) {
              return (
                <div className="py-12 text-center text-[#64748B] text-xs space-y-1">
                  <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-sm text-[#1E293B]">No Unassigned Properties Available</p>
                  <p>All active listings currently have an assigned property consultant, or none matched your search filter.</p>
                </div>
              );
            }

            return (
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden max-h-[50vh] overflow-y-auto">
                {filtered.map(prop => {
                  const isSelected = selectedPropertyId === prop.id;
                  return (
                    <div
                      key={prop.id}
                      onClick={() => setSelectedPropertyId(prop.id)}
                      className={cn(
                        "flex items-center justify-between p-3.5 cursor-pointer transition-colors",
                        isSelected ? "bg-teal-50/50" : "bg-white hover:bg-slate-50"
                      )}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={prop.mainImage || prop.image || 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?q=80&w=400'}
                          alt={prop.title}
                          className="w-12 h-12 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-[#1E293B] truncate">{prop.title}</h4>
                          <p className="text-[11px] text-[#64748B] truncate mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{prop.city || prop.location || 'Metro Manila'}</span>
                          </p>
                          <span className="text-[11px] font-semibold text-[#0F766E] mt-0.5 block">
                            {prop.formattedPrice || (prop.price ? `₱${Number(prop.price).toLocaleString()}` : 'Price on Inquiry')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 pl-3">
                        <div className={cn(
                          "w-5 h-5 rounded-full flex items-center justify-center transition-all",
                          isSelected ? "bg-[#0F766E] text-white shadow-xs" : "border border-[#CBD5E1]"
                        )}>
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </DashboardModal>

      <DashboardModal
        isOpen={resubmitOpen}
        onClose={() => setResubmitOpen(false)}
        title="Resubmit Credentials"
        subtitle="Update PRC license number to restore eligibility (DHSUD is optional)."
      >
        <form onSubmit={handleResubmitCredentials} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="resubmit-prc" className="text-xs font-semibold text-on-surface">
              PRC License Number
            </label>
            <Input
              id="resubmit-prc"
              value={resubmitPrc}
              onChange={(e) => setResubmitPrc(e.target.value)}
              placeholder="e.g. PRC-REB-0098765"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="resubmit-dhsud" className="text-xs font-semibold text-on-surface">
              DHSUD Accreditation Number (Optional)
            </label>
            <Input
              id="resubmit-dhsud"
              value={resubmitDhsud}
              onChange={(e) => setResubmitDhsud(e.target.value)}
              placeholder="e.g. DHSUD-NCR-AA-2026-4455"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setResubmitOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updating || !resubmitPrc.trim()}>
              Submit Credentials
            </Button>
          </div>
        </form>
      </DashboardModal>

      {/* CONTACT AGENT (MESSAGE / EMAIL) MODAL */}
      <DashboardModal
        isOpen={messageModalOpen}
        onClose={() => setMessageModalOpen(false)}
        title={`Message or Email ${agent.name}`}
        subtitle="Send an in-app notification, a direct email, or both. All messages are recorded in the agent's Activity Log."
        actions={
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setMessageModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSendAgentMessage} disabled={updating}>
              {updating ? 'Sending...' : 'Send Message'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="agent-msg-channel" className="text-xs font-semibold text-[#1E293B]">
              Delivery Channel
            </label>
            <select
              id="agent-msg-channel"
              value={messageChannel}
              onChange={(e) => setMessageChannel(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#1E293B]"
            >
              <option value="both">Both Email & In-App Notification</option>
              <option value="notification">In-App Notification Only</option>
              <option value="email">Direct Email Only ({agent.email})</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="agent-msg-subject" className="text-xs font-semibold text-[#1E293B]">
              Subject
            </label>
            <Input
              id="agent-msg-subject"
              value={messageSubject}
              onChange={(e) => setMessageSubject(e.target.value)}
              placeholder="e.g. Urgent viewing follow-up or credential update"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="agent-msg-body" className="text-xs font-semibold text-[#1E293B]">
              Message
            </label>
            <textarea
              id="agent-msg-body"
              rows={4}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Write your message to the agent..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm text-[#1E293B]"
            />
          </div>
        </div>
      </DashboardModal>

      {/* REASSIGN AGENT TO DIFFERENT BROKER MODAL */}
      <DashboardModal
        isOpen={reassignBrokerModalOpen}
        onClose={() => setReassignBrokerModalOpen(false)}
        title={`Reassign ${agent.name} to Another Broker`}
        subtitle="Existing properties, inquiries, and appointments remain in the current broker's workspace."
        actions={
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setReassignBrokerModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirmReassignBroker} disabled={updating || !targetBrokerId}>
              {updating ? 'Reassigning...' : 'Confirm Broker Reassignment'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="target-broker-select" className="text-xs font-semibold text-[#1E293B]">
              Destination Broker
            </label>
            <select
              id="target-broker-select"
              value={targetBrokerId}
              onChange={(e) => setTargetBrokerId(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#1E293B]"
            >
              {brokersList.length === 0 && <option value="">No other active brokers found</option>}
              {brokersList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}{b.firm_name ? ` (${b.firm_name})` : ''} — {b.email}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="fallback-agent-select" className="text-xs font-semibold text-[#1E293B]">
              Current Workspace Records Handoff (Optional)
            </label>
            <select
              id="fallback-agent-select"
              value={fallbackAgentId}
              onChange={(e) => setFallbackAgentId(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#1E293B]"
            >
              <option value="">Leave unassigned in current broker workspace</option>
              {rosterAgents.map((a) => (
                <option key={a.id} value={a.id}>
                  Transfer active work to {a.name} ({a.email})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reassign-broker-reason" className="text-xs font-semibold text-[#1E293B]">
              Reason / Audit Note
            </label>
            <Input
              id="reassign-broker-reason"
              value={reassignBrokerReason}
              onChange={(e) => setReassignBrokerReason(e.target.value)}
            />
          </div>
        </div>
      </DashboardModal>

      {/* REASSIGN INDIVIDUAL INQUIRY MODAL */}
      <DashboardModal
        isOpen={reassignInqModal.open}
        onClose={() => setReassignInqModal({ open: false, inquiry: null })}
        title="Reassign Inquiry"
        subtitle={reassignInqModal.inquiry ? `Move inquiry from ${reassignInqModal.inquiry.name} to another agent in your workspace.` : ''}
        actions={
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setReassignInqModal({ open: false, inquiry: null })}>
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirmReassignInquiry} disabled={updating || !reassignInqAgentId}>
              {updating ? 'Reassigning...' : 'Reassign Inquiry'}
            </Button>
          </div>
        }
      >
        <div className="space-y-2">
          <label htmlFor="reassign-inq-agent" className="text-xs font-semibold text-[#1E293B]">
            Select Target Agent
          </label>
          <select
            id="reassign-inq-agent"
            value={reassignInqAgentId}
            onChange={(e) => setReassignInqAgentId(e.target.value)}
            className="w-full h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#1E293B]"
          >
            {rosterAgents.length === 0 && <option value="">No other agents in this workspace</option>}
            {rosterAgents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.email})
              </option>
            ))}
          </select>
        </div>
      </DashboardModal>
      <Toaster position="top-right" />
    </SectionStack>
  );
}
