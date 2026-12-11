import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { toast } from 'sonner';
import AuthContext from '@/context/AuthContext';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import AppointmentsPanel from '@/components/appointments/AppointmentsPanel';
import AvailabilitySchedulePanel from '@/components/appointments/AvailabilitySchedulePanel';
import { appointmentService } from '@/services/appointmentService';
import { useStaffInquiryTyping } from '@/hooks/useStaffInquiryTyping';

export default function AgentAppointments() {
  useDashboardHeaderTitle('Appointments');
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id || null;
  const userName = auth?.user?.full_name || auth?.user?.name || '';

  const [appointments, setAppointments] = useState([]);
  const [schedulingOpen, setSchedulingOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await appointmentService.getAppointments(userId ? { agentId: userId } : {});
      setAppointments(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useStaffInquiryTyping({
    onStatusChange: (payload) => {
      if (payload?.appointment || payload?.status === 'scheduled') {
        loadData();
      }
    },
  });

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <AppointmentsPanel
          role="agent"
          appointments={appointments}
          currentUserId={userId}
          loading={loading}
          onRefresh={loadData}
          onOpenSchedulingSettings={() => setSchedulingOpen(true)}
          schedulingSettingsLabel="My Scheduling"
        />

        <Dialog open={schedulingOpen} onOpenChange={setSchedulingOpen}>
          <DialogContent
            data-lenis-prevent="true"
            className="w-11/12 max-w-3xl max-h-[88svh] flex flex-col overflow-hidden p-0 gap-0 bg-surface border border-outline"
          >
            <div className="shrink-0 px-6 py-4 border-b border-outline">
              <DialogHeader className="pr-10">
                <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-on-surface">
                  <Settings className="size-4 text-primary shrink-0" aria-hidden="true" />
                  My Scheduling Settings
                </DialogTitle>
              </DialogHeader>
            </div>

            <AvailabilitySchedulePanel
              embedded
              agentId={userId}
              agentName={userName}
              appointments={appointments}
              onClose={() => setSchedulingOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </SectionStack>
    </PageContainer>
  );
}
