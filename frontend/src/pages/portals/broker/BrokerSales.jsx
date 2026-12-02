import React, { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui';
import { BarChart3, FileSpreadsheet } from 'lucide-react';
import SalesMonitoringView from './components/sales/SalesMonitoringView';
import SalesRegistryTab from './components/sales/SalesRegistryTab';

export default function BrokerSales() {
  const [activeTab, setActiveTab] = useState('monitoring');

  return (
    <div
      className="flex flex-col gap-6 w-full min-w-0 max-w-full font-sans"
      data-testid="broker-sales-portal"
    >
      <Toaster />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col gap-6 w-full min-w-0">
        <div className="flex items-center justify-between gap-4 print:hidden">
          <TabsList>
            <TabsTrigger value="monitoring" className="gap-2">
              <BarChart3 className="size-4" />
              <span>Sales Monitoring</span>
            </TabsTrigger>
            <TabsTrigger value="registry" className="gap-2">
              <FileSpreadsheet className="size-4" />
              <span>Sales Registry</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="monitoring" className="mt-0">
          <SalesMonitoringView />
        </TabsContent>

        <TabsContent value="registry" className="mt-0">
          <SalesRegistryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
