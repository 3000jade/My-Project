import React, { useContext, useEffect, useState } from 'react';
import AuthContext from '@/context/AuthContext';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import WorkingHoursEditor from '@/components/scheduling/WorkingHoursEditor';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

export default function AgentSchedulingAvailabilityPage() {
  useDashboardHeaderTitle('My Hours & Blackouts');
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id;

  const [ownResource, setOwnResource] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    schedulingService
      .listResources({ include_inactive: true })
      .then((list) => {
        const match = (list || []).find((r) => r.linked_user_id === userId);
        setOwnResource(match || null);
      })
      .catch(setError)
      .finally(() => setLoaded(true));
  }, [userId]);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        {loaded && ownResource ? (
          <WorkingHoursEditor resourceId={ownResource.id} resourceName={ownResource.name} />
        ) : loaded ? (
          <p className="text-sm text-on-surface-variant">
            No scheduling resource is linked to your account yet. Ask your broker to link your profile under Resources & Hours.
          </p>
        ) : null}
      </SectionStack>
    </PageContainer>
  );
}
