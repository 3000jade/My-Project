import React, { useCallback, useEffect, useState } from 'react';
import { Toaster, useToast } from '@/components/ui/toast';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import AppointmentsPanel from '@/components/appointments/AppointmentsPanel';
import { appointmentService } from '@/services/appointmentService';

export default function ClientAppointments() {
  useDashboardHeaderTitle('Appointments');
  const { toast } = useToast();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await appointmentService.getAppointments();
      setAppointments(Array.isArray(list) ? list : []);
    } catch (err) {
      toast({
        title: 'Failed to load appointments',
        description: err?.response?.data?.error || err?.message || 'Unable to load your appointments.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <PageContainer variant="portal">
      <Toaster />
      <SectionStack gap="6">
        <AppointmentsPanel
          role="client"
          appointments={appointments}
          loading={loading}
          onRefresh={loadData}
        />
      </SectionStack>
    </PageContainer>
  );
}
