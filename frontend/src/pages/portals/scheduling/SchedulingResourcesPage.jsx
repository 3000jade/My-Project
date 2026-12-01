import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import WorkingHoursEditor from '@/components/scheduling/WorkingHoursEditor';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

const RESOURCE_TYPES = ['agent', 'room', 'property', 'vehicle', 'custom'];

export default function SchedulingResourcesPage() {
  useDashboardHeaderTitle('Resources & Hours');

  const [resources, setResources] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [name, setName] = useState('');
  const [resourceType, setResourceType] = useState('room');
  const [timezone, setTimezone] = useState('Asia/Manila');
  const [error, setError] = useState(null);

  const loadResources = useCallback(async () => {
    try {
      const list = await schedulingService.listResources({ include_inactive: true });
      setResources(list);
      if (!selectedId && list[0]?.id) setSelectedId(list[0].id);
    } catch (err) {
      setError(err);
    }
  }, [selectedId]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    try {
      const created = await schedulingService.createResource({
        name: name.trim(),
        resource_type: resourceType,
        timezone,
      });
      setName('');
      setSelectedId(created.id);
      await loadResources();
    } catch (err) {
      setError(err);
    }
  };

  const selected = resources.find((r) => r.id === selectedId);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />

        <Card className="border-outline bg-surface">
          <CardHeader className="border-b border-outline">
            <CardTitle className="text-base font-semibold">Add Bookable Resource</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="flex flex-col gap-2">
                <Label htmlFor="res-name">Resource Name</Label>
                <Input id="res-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Boardroom B" required />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="res-type">Type</Label>
                <select
                  id="res-type"
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value)}
                  className="h-10 rounded-md border border-outline bg-surface px-4 text-sm"
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="res-tz">Timezone</Label>
                <Input id="res-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              </div>
              <Button type="submit" className="gap-1">
                <Plus className="size-4" /> Add Resource
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-4 border-outline bg-surface">
            <CardHeader className="border-b border-outline">
              <CardTitle className="text-base font-semibold">Resources</CardTitle>
            </CardHeader>
            <CardContent className="p-4 flex flex-col gap-2">
              {resources.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`flex items-center justify-between rounded-lg border p-4 text-left transition-colors ${
                    r.id === selectedId ? 'border-primary bg-tertiary-container/40' : 'border-outline bg-surface'
                  }`}
                >
                  <span className="text-sm font-medium text-on-surface">{r.name}</span>
                  <Badge variant="outline">{r.resource_type}</Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            {selected ? (
              <WorkingHoursEditor resourceId={selected.id} resourceName={selected.name} />
            ) : (
              <p className="text-sm text-on-surface-variant">Select a resource to configure its hours.</p>
            )}
          </div>
        </div>
      </SectionStack>
    </PageContainer>
  );
}
