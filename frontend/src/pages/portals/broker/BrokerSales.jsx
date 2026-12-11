import React, { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui';
import { Building2, FileText } from 'lucide-react';
import SalesRegistryTab from './components/sales/SalesRegistryTab';
import SalesReportsTab from './components/sales/SalesReportsTab';

export default function BrokerSales() {
  const [activeTab, setActiveTab] = useState('sales');

  return (
    <div
      className="flex flex-col gap-5 w-full min-w-0 max-w-full font-sans"
      data-testid="broker-sales-portal"
    >
      <Toaster />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col gap-5 w-full min-w-0">
        <div className="flex items-center justify-between gap-4 print:hidden">
          <TabsList>
            <TabsTrigger value="sales" className="gap-2">
              <Building2 className="size-4" />
              <span>Property Sales</span>
            </TabsTrigger>
            <TabsTrigger value="reports" className="gap-2">
              <FileText className="size-4" />
              <span>Reports</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="sales" className="mt-0">
          <SalesRegistryTab />
        </TabsContent>

        <TabsContent value="reports" className="mt-0">
          <SalesReportsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
