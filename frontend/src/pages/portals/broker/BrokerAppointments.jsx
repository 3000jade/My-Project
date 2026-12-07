import React, { useCallback, useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { Toaster, useToast } from '@/components/ui/toast';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import AppointmentsPanel from '@/components/appointments/AppointmentsPanel';
import AvailabilitySchedulePanel from '@/components/appointments/AvailabilitySchedulePanel';
import { appointmentService } from '@/services/appointmentService';
import { agentService } from '@/services/agentService';
import { useStaffInquiryTyping } from '@/hooks/useStaffInquiryTyping';

export default function BrokerAppointments() {
  useDashboardHeaderTitle('Appointments');
  const { toast } = useToast();

  const [appointments, setAppointments] = useState([]);
  const [agents, setAgents] = useState([]);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [schedulingOpen, setSchedulingOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aptList, agentList] = await Promise.all([
        appointmentService.getAppointments(),
        agentService.getAgents().catch(() => []),
      ]);
      const normalizedAgents = Array.isArray(agentList) ? agentList : [];
      setAppointments(Array.isArray(aptList) ? aptList : []);
      setAgents(normalizedAgents);
      setSelectedAgentId((prev) => prev || normalizedAgents[0]?.id || '');
    } catch (err) {
      toast({
        title: 'Failed to load appointments',
        description: err?.response?.data?.error || err?.message || 'Unable to load appointments.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, []);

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

  const selectedAgent = agents.find((a) => String(a.id) === String(selectedAgentId));

  return (
    <PageContainer variant="portal">
      <Toaster />
      <SectionStack gap="6">
        <AppointmentsPanel
          role="broker"
          appointments={appointments}
          agents={agents}
          loading={loading}
          onRefresh={loadData}
          onOpenSchedulingSettings={() => setSchedulingOpen(true)}
          schedulingSettingsLabel="Agent Scheduling"
        />

        <Dialog open={schedulingOpen} onOpenChange={setSchedulingOpen}>
          <DialogContent className="w-11/12 max-w-4xl max-h-svh overflow-y-auto p-6 sm:p-8 gap-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Settings className="size-5 text-primary" />
                Agent Scheduling Settings
              </DialogTitle>
            </DialogHeader>

            <SectionStack gap="4">
              <Card className="border-outline bg-surface">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                  <Label htmlFor="broker-sched-agent" className="shrink-0">
                    Select Agent
                  </Label>
                  <NativeSelect
                    id="broker-sched-agent"
                    value={selectedAgentId}
                    onChange={(e) => setSelectedAgentId(e.target.value)}
                    className="w-full sm:w-80"
                  >
                    {agents.length === 0 ? (
                      <NativeSelectOption value="">No agents available</NativeSelectOption>
                    ) : (
                      agents.map((a) => (
                        <NativeSelectOption key={a.id} value={a.id}>
                          {a.full_name || a.name || a.email}
                        </NativeSelectOption>
                      ))
                    )}
                  </NativeSelect>
                </CardContent>
              </Card>

              <AvailabilitySchedulePanel
                agentId={selectedAgentId}
                agentName={selectedAgent?.full_name || selectedAgent?.name || ''}
                appointments={appointments.filter(
                  (a) => String(a.agent_id || '') === String(selectedAgentId)
                )}
              />
            </SectionStack>
          </DialogContent>
        </Dialog>
      </SectionStack>
    </PageContainer>
  );
}
