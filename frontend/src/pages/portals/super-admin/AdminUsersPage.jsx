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
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex justify-end">
          <TabsList>
            <TabsTrigger value="users" className="gap-2">
              <Users className="size-4" />
              <span>Users &amp; Roles</span>
            </TabsTrigger>
            <TabsTrigger value="sessions" className="gap-2">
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
