import React, { useCallback, useEffect, useState } from 'react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import SlotPickerPanel from '@/components/scheduling/SlotPickerPanel';
import AllocationListPanel from '@/components/scheduling/AllocationListPanel';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

export default function SchedulingWorkspacePage() {
  useDashboardHeaderTitle('Schedule & Slots');

  const [resources, setResources] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [resList, allocList] = await Promise.all([
        schedulingService.listResources(),
        schedulingService.listAllocations(),
      ]);
      setResources(Array.isArray(resList) ? resList : []);
      setAllocations(Array.isArray(allocList) ? allocList : []);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        <SlotPickerPanel resources={resources} onBooked={loadData} />
        <AllocationListPanel allocations={allocations} resources={resources} onChanged={loadData} />
      </SectionStack>
    </PageContainer>
  );
}
