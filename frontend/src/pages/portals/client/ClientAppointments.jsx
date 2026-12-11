import React, { useCallback, useEffect, useState } from 'react';
import { Toaster, useToast } from '@/components/ui/toast';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import AppointmentsPanel from '@/components/appointments/AppointmentsPanel';
import { useAuth } from '@/context/AuthContext';
import { appointmentService } from '@/services/appointmentService';
import { connectInquiriesSocket } from '@/services/inquiriesSocket';

export default function ClientAppointments() {
  useDashboardHeaderTitle('Appointments');
  const { toast } = useToast();
  const { user } = useAuth();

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

  useEffect(() => {
    const disconnect = connectInquiriesSocket({
      onEvent: (eventType, payload) => {
        if (
          eventType === 'inquiry:status' &&
          (payload?.appointment || payload?.status === 'scheduled')
        ) {
          loadData();
        }
      },
    });
    return () => disconnect?.();
  }, [loadData]);

  return (
    <PageContainer variant="portal">
      <Toaster />
      <SectionStack gap="6">
        <AppointmentsPanel
          role="client"
          appointments={appointments}
          currentUserId={user?.id || null}
          currentUser={user}
          loading={loading}
          onRefresh={loadData}
        />
      </SectionStack>
    </PageContainer>
  );
}
