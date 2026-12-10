import React, { useState, useEffect, useMemo } from 'react';
import { Building2, MapPin, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Field, FieldLabel } from '@/components/ui/field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { branchService } from '@/services/branchService';

export default function MoveBranchModal({
  isOpen,
  user,
  branches = [],
  onClose,
  onMoved,
}) {
  const [branchId, setBranchId] = useState('');
  const [reason, setReason] = useState('');
  const [moveSupervisedAgents, setMoveSupervisedAgents] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBranchId('');
      setReason('');
      setMoveSupervisedAgents(false);
      setError('');
    }
  }, [isOpen, user?.id]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === branchId) || null,
    [branches, branchId]
  );

  const isBroker = String(user?.role || '').toLowerCase() === 'broker';
  const canSubmit = Boolean(branchId) && reason.trim().length >= 5 && !submitting;

  const handleConfirm = async () => {
    if (!canSubmit || !user?.id) return;
    setError('');
    setSubmitting(true);
    try {
      const result = await branchService.moveUserBranch(user.id, {
        branchId,
        reason: reason.trim(),
        moveSupervisedAgents: isBroker ? moveSupervisedAgents : false,
      });
      if (onMoved) {
        onMoved(result);
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to move branch.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !submitting && onClose?.()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-primary" aria-hidden="true" />
            Move Office Branch
          </DialogTitle>
          <DialogDescription>
            Reassign <strong>{user.fullName || user.full_name || user.email}</strong> to another official company branch.
            {user.branch_name ? ` Current branch: ${user.branch_name}.` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Field>
            <FieldLabel htmlFor="move-branch-select">New Office Branch</FieldLabel>
            <NativeSelect
              id="move-branch-select"
              aria-label="New Office Branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="h-11 w-full"
            >
              <NativeSelectOption value="">Select target office branch</NativeSelectOption>
              {branches.map((branch) => (
                <NativeSelectOption key={branch.id} value={branch.id}>
                  {branch.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>

          {selectedBranch?.address && (
            <div className="rounded-lg border border-outline bg-background p-3 text-xs text-on-surface-variant flex items-start gap-2">
              <MapPin className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-on-surface">{selectedBranch.name}</p>
                <p>{selectedBranch.address}</p>
              </div>
            </div>
          )}

          {isBroker && (
            <div className="flex items-start gap-2.5 rounded-lg border border-outline p-3">
              <Checkbox
                id="move-supervised-agents"
                checked={moveSupervisedAgents}
                onCheckedChange={(checked) => setMoveSupervisedAgents(Boolean(checked))}
              />
              <Label
                htmlFor="move-supervised-agents"
                className="text-xs leading-relaxed text-on-surface cursor-pointer"
              >
                Also move supervised agents to this branch
              </Label>
            </div>
          )}

          <Field>
            <FieldLabel htmlFor="move-branch-reason">Reason for Branch Move</FieldLabel>
            <Textarea
              id="move-branch-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this account is being moved (minimum 5 characters)..."
              rows={3}
            />
          </Field>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onClose}
            className="h-11"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!canSubmit}
            onClick={handleConfirm}
            className="h-11 px-5 gap-2 bg-primary hover:bg-primary-hover text-white"
          >
            {submitting && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
            {submitting ? 'Moving...' : 'Move Branch'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
