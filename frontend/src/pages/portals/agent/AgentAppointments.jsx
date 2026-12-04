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
          <DialogContent className="w-11/12 max-w-4xl max-h-svh overflow-y-auto p-6 sm:p-8 gap-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Settings className="size-5 text-primary" />
                My Scheduling Settings
              </DialogTitle>
            </DialogHeader>

            <AvailabilitySchedulePanel
              agentId={userId}
              agentName={userName}
              appointments={appointments}
            />
          </DialogContent>
        </Dialog>
      </SectionStack>
    </PageContainer>
  );
}
