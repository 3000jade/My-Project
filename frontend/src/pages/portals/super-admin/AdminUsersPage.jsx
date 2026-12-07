import React, { useState } from 'react';
import {
  RolePermissionEditor,
  AdminSessionManagementPanel,
} from '../../../components/auth';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Users, Monitor } from 'lucide-react';

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState('users');

  return (
    <div className="w-full min-w-0 max-w-full p-4 md:p-6 lg:p-8 flex flex-col gap-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col gap-6">
        <div className="flex justify-end">
          <TabsList className="h-10">
            <TabsTrigger value="users" className="gap-2 px-4 text-sm">
              <Users className="size-4" />
              <span>Users &amp; Roles</span>
            </TabsTrigger>
            <TabsTrigger value="sessions" className="gap-2 px-4 text-sm">
              <Monitor className="size-4" />
              <span>Active Sessions</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="users">
          <RolePermissionEditor />
        </TabsContent>

        <TabsContent value="sessions">
          <AdminSessionManagementPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
