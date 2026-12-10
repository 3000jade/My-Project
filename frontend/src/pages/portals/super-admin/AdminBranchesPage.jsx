import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Building2,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Users,
  Phone,
  Clock,
  Search,
  Loader2,
} from 'lucide-react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import KpiCard from '@/components/ui/cards/KpiCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { Toaster, useToast } from '@/components/ui/toast';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { branchService } from '@/services/branchService';

const EMPTY_FORM = {
  name: '',
  address: '',
  phone: '',
  email: '',
  office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
  is_active: true,
};

export default function AdminBranchesPage() {
  useDashboardHeaderTitle('Branch Management');
  const { toast } = useToast();

  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await branchService.listBranches({ includeInactive: true });
      setBranches(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to load office branches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        String(b.name || '').toLowerCase().includes(q) ||
        String(b.address || '').toLowerCase().includes(q)
    );
  }, [branches, search]);

  const stats = useMemo(() => {
    const active = branches.filter((b) => b.is_active !== false).length;
    const totalBrokers = branches.reduce((acc, b) => acc + Number(b.broker_count || 0), 0);
    const totalAgents = branches.reduce((acc, b) => acc + Number(b.agent_count || 0), 0);
    return { total: branches.length, active, totalBrokers, totalAgents };
  }, [branches]);

  const openCreateModal = () => {
    setEditingBranch(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (branch) => {
    setEditingBranch(branch);
    setForm({
      name: branch.name || '',
      address: branch.address || '',
      phone: branch.phone || '',
      email: branch.email || '',
      office_hours: branch.office_hours || 'Mon–Fri, 8:30 AM – 5:30 PM',
      is_active: branch.is_active !== false,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (form.name.trim().length < 2) {
      setFormError('Branch name must be at least 2 characters.');
      return;
    }
    if (form.address.trim().length < 5) {
      setFormError('Street address must be at least 5 characters.');
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        office_hours: form.office_hours.trim(),
        is_active: Boolean(form.is_active),
      };

      if (editingBranch) {
        const updated = await branchService.updateBranch(editingBranch.id, payload);
        setBranches((prev) => prev.map((b) => (b.id === editingBranch.id ? { ...b, ...updated } : b)));
        toast({
          title: 'Branch Updated',
          description: `${payload.name} details have been saved.`,
          variant: 'success',
        });
      } else {
        const created = await branchService.createBranch(payload);
        setBranches((prev) => [...prev, created]);
        toast({
          title: 'Branch Added',
          description: `${payload.name} is now available for broker and agent assignments.`,
          variant: 'success',
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.response?.data?.error || err?.message || 'Could not save branch.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await branchService.deleteBranch(deleteTarget.id);
      setBranches((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      toast({
        title: 'Branch Deleted',
        description: `${deleteTarget.name} was removed.`,
        variant: 'success',
      });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: 'Cannot Delete Branch',
        description: err?.response?.data?.error || err?.message || 'Failed to delete branch.',
        variant: 'destructive',
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SectionStack data-testid="admin-branches-page" className="w-full min-w-0">
      <Toaster />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Total Branches" value={stats.total} icon={Building2} />
        <KpiCard title="Active Offices" value={stats.active} icon={MapPin} />
        <KpiCard title="Assigned Brokers" value={stats.totalBrokers} icon={Users} />
        <KpiCard title="Assigned Agents" value={stats.totalAgents} icon={Users} />
      </div>

      <Card className="bg-surface border border-outline rounded-xl shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline">
          <CardTitle className="text-lg font-semibold text-on-surface">
            Office Branches Directory
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search branch or address..."
                className="pl-9 h-11 bg-surface border-outline"
              />
            </div>
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-11 px-4 gap-2 bg-primary hover:bg-primary-hover text-white"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add Branch
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 flex flex-col gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="p-6">
              <Alert variant="destructive">
                <AlertDescription className="flex items-center justify-between gap-4">
                  <span>{error}</span>
                  <Button type="button" variant="outline" size="sm" onClick={loadBranches}>
                    {ACTION_LABELS.retry}
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8">
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Building2 className="size-6 text-primary" />
                  </EmptyMedia>
                  <EmptyTitle>No office branches yet</EmptyTitle>
                  <EmptyDescription>
                    Add your first company branch and street address so brokers, agents, and clients know which office serves each area.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Branch Name</TableHead>
                    <TableHead>Street Address</TableHead>
                    <TableHead>Contact &amp; Hours</TableHead>
                    <TableHead className="text-right">Staff</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((branch) => (
                    <TableRow key={branch.id}>
                      <TableCell className="font-semibold text-on-surface">
                        {branch.name}
                      </TableCell>
                      <TableCell className="text-sm text-on-surface-variant max-w-sm">
                        <span className="inline-flex items-start gap-1.5">
                          <MapPin className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{branch.address}</span>
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-on-surface-variant">
                        <div className="flex flex-col gap-0.5">
                          {branch.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="size-3.5 text-primary" aria-hidden="true" />
                              {branch.phone}
                            </span>
                          )}
                          {branch.office_hours && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3.5 text-on-surface-variant" aria-hidden="true" />
                              {branch.office_hours}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs font-medium text-on-surface">
                        {Number(branch.broker_count || 0)} Broker · {Number(branch.agent_count || 0)} Agent
                      </TableCell>
                      <TableCell>
                        <Badge variant={branch.is_active !== false ? 'success' : 'secondary'}>
                          {branch.is_active !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Edit ${branch.name}`}
                            onClick={() => openEditModal(branch)}
                            className="size-11"
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Delete ${branch.name}`}
                            onClick={() => setDeleteTarget(branch)}
                            className="size-11 text-red-600 border-red-200 hover:bg-red-50"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Branch Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingBranch ? 'Edit Office Branch' : 'Add Office Branch'}</DialogTitle>
            <DialogDescription>
              Provide the official branch name and complete street address shown to clients and staff.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-4">
            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="branch-name-input">Branch Name</FieldLabel>
                <Input
                  id="branch-name-input"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Marikina (Main)"
                  className="h-11"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="branch-address-input">Street Address</FieldLabel>
                <Input
                  id="branch-address-input"
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="e.g. 26 Domitilla St., Provident Village, Tañong, Marikina City"
                  className="h-11"
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="branch-phone-input">Office Phone</FieldLabel>
                  <Input
                    id="branch-phone-input"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+63 917 320 6778"
                    className="h-11"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="branch-email-input">Office Email</FieldLabel>
                  <Input
                    id="branch-email-input"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="branch@humanshelter.info"
                    className="h-11"
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="branch-hours-input">Office Hours</FieldLabel>
                <Input
                  id="branch-hours-input"
                  value={form.office_hours}
                  onChange={(e) => setForm((p) => ({ ...p, office_hours: e.target.value }))}
                  placeholder="Mon–Fri, 8:30 AM – 5:30 PM"
                  className="h-11"
                />
              </Field>

              <div className="flex items-center justify-between rounded-lg border border-outline p-3">
                <span className="text-sm font-medium text-on-surface">Active Office Branch</span>
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                  aria-label="Active Office Branch"
                />
              </div>
            </FieldGroup>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="h-11"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-11 px-5 gap-2 bg-primary hover:bg-primary-hover text-white"
              >
                {saving && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
                {saving ? 'Saving...' : 'Save Branch'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Permanently delete this branch?</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to remove <strong>{deleteTarget?.name}</strong>. Branches with assigned brokers or agents cannot be deleted until staff are moved first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={deleting} className="h-11">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="h-11 bg-red-600 hover:bg-red-700 text-white gap-2"
            >
              {deleting && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
              {deleting ? 'Deleting...' : 'Delete Branch'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionStack>
  );
}
