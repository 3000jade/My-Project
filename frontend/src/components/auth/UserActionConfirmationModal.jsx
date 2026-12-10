import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldCheck, ArrowRight, Archive, RotateCcw, ArrowLeftRight } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { cn } from '@/utils/cn';

/**
 * UserActionConfirmationModal
 * Confirmation dialog for suspension, reactivation, role changes, and account deletion.
 */
export default function UserActionConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  actionType = 'suspend',
  userName = 'User',
  userEmail = '',
  currentRole = '',
  newRole = '',
  isSubmitting = false,
  rolePreview = null,
  isLoadingPreview = false,
  previewError = '',
  onSwitchToTransferWork,
}) {
  const [reason, setReason] = useState('');
  const [transferTargetUserId, setTransferTargetUserId] = useState('');
  const [supervisingBrokerId, setSupervisingBrokerId] = useState('');
  const isSuspend = actionType === 'suspend';
  const isDelete = actionType === 'delete';
  const isArchive = actionType === 'archive';
  const isRestore = actionType === 'restore';
  const isRoleChange = actionType === 'role_change';
  const isTransferWork = actionType === 'transfer_work';
  const requiresReason = isSuspend || isDelete || isRoleChange || isTransferWork;

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setTransferTargetUserId('');
      setSupervisingBrokerId('');
    }
  }, [isOpen, userName, newRole, actionType]);

  const needsHandoff = Boolean(isRoleChange && rolePreview?.requiresHandoff);
  const needsBroker = Boolean(isRoleChange && rolePreview?.requiresSupervisingBroker);
  const isAgentTransfer = isTransferWork && currentRole === 'agent';
  const transferWorkTotal = Number(rolePreview?.unfinishedWork?.total || 0);
  const needsTransferTarget = isTransferWork && transferWorkTotal > 0;
  const hasTransferSelection =
    Boolean(transferTargetUserId) || (isAgentTransfer && Boolean(supervisingBrokerId));
  const hasBlockingPreview =
    (isRoleChange || isTransferWork) && (isLoadingPreview || Boolean(previewError));

  const canSubmit =
    (!requiresReason || reason.trim().length >= 5) &&
    (!needsHandoff || Boolean(transferTargetUserId)) &&
    (!needsBroker || Boolean(supervisingBrokerId)) &&
    (!needsTransferTarget || Boolean(transferTargetUserId)) &&
    (!isTransferWork || hasTransferSelection) &&
    !hasBlockingPreview;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit || isSubmitting) return;
    if (isRoleChange) {
      onConfirm({
        reason: reason.trim(),
        transferTargetUserId,
        supervisingBrokerId,
      });
      return;
    }
    if (isTransferWork) {
      onConfirm({
        reason: reason.trim(),
        transferTargetUserId,
        ...(supervisingBrokerId ? { supervisingBrokerId } : {}),
      });
      return;
    }
    onConfirm(reason.trim());
  };

  const getModalTitle = () => {
    if (isDelete) return 'Delete User Account';
    if (isSuspend) return 'Suspend User Account';
    if (isArchive) return 'Archive User Account';
    if (isRestore) return 'Restore User Account';
    if (isRoleChange) return 'Confirm Role Modification';
    if (isTransferWork) return 'Transfer Active Work';
    return 'Reactivate User Account';
  };

  const getModalSubtitle = () => {
    if (isDelete) return 'Permanent account removal';
    if (isArchive) return 'Move account to the Archived ledger';
    if (isRestore) return 'Return account to active status';
    if (isRoleChange) return 'Privilege and portal access control';
    if (isTransferWork) return 'Reassign active listings, leads, and supervision';
    return 'Confirm governance action';
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isSubmitting) onClose?.(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'size-10 rounded-lg flex items-center justify-center shrink-0',
                isDelete || isSuspend
                  ? 'bg-red-50 text-red-600'
                  : isArchive
                    ? 'bg-slate-100 text-slate-600'
                    : isRoleChange && newRole === 'admin'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-teal-50 text-primary'
              )}
            >
              {isSuspend || isDelete ? (
                <AlertTriangle className="size-5" />
              ) : isArchive ? (
                <Archive className="size-5" />
              ) : isRestore ? (
                <RotateCcw className="size-5" />
              ) : isTransferWork ? (
                <ArrowLeftRight className="size-5" />
              ) : (
                <ShieldCheck className="size-5" />
              )}
            </div>
            <div className="flex flex-col text-left">
              <DialogTitle className="text-base font-semibold text-on-surface">
                {getModalTitle()}
              </DialogTitle>
              <DialogDescription className="text-sm">
                {getModalSubtitle()}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="text-sm text-on-surface leading-relaxed">
            {isDelete ? (
              <p>
                You are about to permanently delete{' '}
                <strong className="font-semibold">{userName}</strong>{' '}
                <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
                Their login and personal profile will be removed and cannot be recovered.
              </p>
            ) : isSuspend ? (
              <div className="flex flex-col gap-3">
                <p>
                  You are about to suspend{' '}
                  <strong className="font-semibold">{userName}</strong>{' '}
                  <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
                  All active session tokens will be revoked immediately and access will be blocked.
                </p>
                {isLoadingPreview ? (
                  <div className="p-3 border border-outline rounded-lg flex flex-col gap-2" aria-label="Checking active work">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ) : (rolePreview?.unfinishedWork?.total || 0) > 0 ? (
                  <Alert className="bg-amber-50 border-amber-200 text-amber-900">
                    <AlertDescription className="text-xs text-amber-900 flex flex-col gap-2">
                      <span>
                        <strong>{rolePreview.unfinishedWork.total} active item(s)</strong> will remain
                        assigned to a suspended account ({rolePreview.unfinishedWork.activeListings || 0}{' '}
                        listing(s), {rolePreview.unfinishedWork.openInquiries || 0} open inquiries,{' '}
                        {rolePreview.unfinishedWork.upcomingViewings || 0} viewing(s)
                        {rolePreview.unfinishedWork.supervisedAgents > 0
                          ? `, ${rolePreview.unfinishedWork.supervisedAgents} supervised agent(s)`
                          : ''}
                        ).
                      </span>
                      {onSwitchToTransferWork && (
                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onSwitchToTransferWork}
                            disabled={isSubmitting}
                          >
                            <ArrowLeftRight data-icon="inline-start" />
                            Transfer Active Work First
                          </Button>
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </div>
            ) : isArchive ? (
              <div className="flex flex-col gap-3">
                <p>
                  You are about to archive{' '}
                  <strong className="font-semibold">{userName}</strong>{' '}
                  <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
                  Their sign-in access will be paused and their record moved to the Archived tab. You can restore them anytime.
                </p>
                {isLoadingPreview ? (
                  <div className="p-3 border border-outline rounded-lg flex flex-col gap-2" aria-label="Checking active work">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ) : (rolePreview?.unfinishedWork?.total || 0) > 0 ? (
                  <Alert className="bg-amber-50 border-amber-200 text-amber-900">
                    <AlertDescription className="text-xs text-amber-900 flex flex-col gap-2">
                      <span>
                        <strong>{rolePreview.unfinishedWork.total} active item(s)</strong> are still
                        assigned ({rolePreview.unfinishedWork.activeListings || 0} listing(s),{' '}
                        {rolePreview.unfinishedWork.openInquiries || 0} open inquiries,{' '}
                        {rolePreview.unfinishedWork.upcomingViewings || 0} viewing(s)
                        {rolePreview.unfinishedWork.supervisedAgents > 0
                          ? `, ${rolePreview.unfinishedWork.supervisedAgents} supervised agent(s)`
                          : ''}
                        ).
                      </span>
                      {onSwitchToTransferWork && (
                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onSwitchToTransferWork}
                            disabled={isSubmitting}
                          >
                            <ArrowLeftRight data-icon="inline-start" />
                            Transfer Active Work First
                          </Button>
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </div>
            ) : isRestore ? (
              <p>
                You are about to restore{' '}
                <strong className="font-semibold">{userName}</strong>{' '}
                <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>{' '}
                to active status so they can sign in again.
              </p>
            ) : isRoleChange ? (
              <div className="flex flex-col gap-3">
                <p>
                  You are modifying permissions for{' '}
                  <strong className="font-semibold">{userName}</strong>{' '}
                  <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
                </p>
                <div className="p-3 bg-background border border-outline rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-xs text-on-surface-variant uppercase tracking-wider block">
                      Current Role
                    </span>
                    <span className="text-sm font-semibold text-on-surface capitalize">
                      {currentRole || 'client'}
                    </span>
                  </div>
                  <ArrowRight className="size-4 text-on-surface-variant" />
                  <div>
                    <span className="text-xs text-on-surface-variant uppercase tracking-wider block">
                      Target Role
                    </span>
                    <span className="text-sm font-semibold text-primary capitalize">
                      {newRole}
                    </span>
                  </div>
                </div>
                {newRole === 'admin' && (
                  <Alert className="bg-amber-50 border-amber-200 text-amber-800">
                    <AlertDescription className="text-xs text-amber-800">
                      <strong>Elevated Authority Warning:</strong> Granting Super Administrator
                      privileges provides full system access, including account suspension and
                      financial governance.
                    </AlertDescription>
                  </Alert>
                )}

                {isLoadingPreview ? (
                  <div className="p-3 border border-outline rounded-lg flex flex-col gap-2" aria-label="Checking active work">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ) : previewError ? (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">{previewError}</AlertDescription>
                  </Alert>
                ) : (
                  <>
                    {rolePreview?.requiresHandoff && (
                      <div className="flex flex-col gap-3">
                        <Alert className="bg-amber-50 border-amber-200 text-amber-900">
                          <AlertDescription className="text-xs text-amber-900">
                            <strong>
                              {rolePreview.unfinishedWork?.total || 0} unfinished item(s)
                            </strong>{' '}
                            must be handed off first: {rolePreview.unfinishedWork?.activeListings || 0}{' '}
                            active listing(s), {rolePreview.unfinishedWork?.openInquiries || 0} open
                            inquiries, {rolePreview.unfinishedWork?.upcomingViewings || 0} upcoming
                            viewings
                            {rolePreview.unfinishedWork?.supervisedAgents > 0
                              ? `, ${rolePreview.unfinishedWork.supervisedAgents} supervised agent(s)`
                              : ''}
                            . Past closed history stays intact.
                          </AlertDescription>
                        </Alert>

                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="role-handoff-target" className="text-sm font-medium text-on-surface">
                            Transfer Unfinished Work To <span className="text-red-600">*</span>
                          </Label>
                          <NativeSelect
                            id="role-handoff-target"
                            className="w-full"
                            value={transferTargetUserId}
                            onChange={(e) => setTransferTargetUserId(e.target.value)}
                            disabled={isSubmitting}
                          >
                            <NativeSelectOption value="">Select replacement staff...</NativeSelectOption>
                            {(rolePreview.eligibleTransferTargets || []).map((target) => (
                              <NativeSelectOption key={target.id} value={target.id}>
                                {target.fullName} ({target.role})
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </div>
                      </div>
                    )}

                    {rolePreview?.requiresSupervisingBroker && (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="role-supervising-broker" className="text-sm font-medium text-on-surface">
                          Supervising Broker <span className="text-red-600">*</span>
                        </Label>
                        <NativeSelect
                          id="role-supervising-broker"
                          className="w-full"
                          value={supervisingBrokerId}
                          onChange={(e) => setSupervisingBrokerId(e.target.value)}
                          disabled={isSubmitting}
                        >
                          <NativeSelectOption value="">Select supervising broker...</NativeSelectOption>
                          {(rolePreview.eligibleBrokers || []).map((broker) => (
                            <NativeSelectOption key={broker.id} value={broker.id}>
                              {broker.fullName}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                        <p className="text-xs text-on-surface-variant">
                          Unverified accounts are set to Pending Verification until their PRC or DHSUD license is approved.
                        </p>
                      </div>
                    )}

                    <p className="text-xs text-on-surface-variant">
                      All active sessions for this user will be signed out immediately so the new permissions take effect right away.
                    </p>
                  </>
                )}
              </div>
            ) : isTransferWork ? (
              <div className="flex flex-col gap-3">
                <p>
                  You are managing active work and supervision for{' '}
                  <strong className="font-semibold">{userName}</strong>{' '}
                  <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
                </p>

                {isLoadingPreview ? (
                  <div className="p-3 border border-outline rounded-lg flex flex-col gap-2" aria-label="Checking active work">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ) : previewError ? (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">{previewError}</AlertDescription>
                  </Alert>
                ) : (
                  <>
                    {transferWorkTotal > 0 ? (
                      <div className="flex flex-col gap-3">
                        <Alert className="bg-amber-50 border-amber-200 text-amber-900">
                          <AlertDescription className="text-xs text-amber-900">
                            <strong>{transferWorkTotal} active item(s)</strong> will be reassigned:{' '}
                            {rolePreview.unfinishedWork?.activeListings || 0} active listing(s),{' '}
                            {rolePreview.unfinishedWork?.openInquiries || 0} open inquiries,{' '}
                            {rolePreview.unfinishedWork?.upcomingViewings || 0} upcoming viewings
                            {rolePreview.unfinishedWork?.supervisedAgents > 0
                              ? `, ${rolePreview.unfinishedWork.supervisedAgents} supervised agent(s)`
                              : ''}
                            . Past closed history stays intact.
                          </AlertDescription>
                        </Alert>

                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="transfer-work-target" className="text-sm font-medium text-on-surface">
                            Transfer Active Work To <span className="text-red-600">*</span>
                          </Label>
                          <NativeSelect
                            id="transfer-work-target"
                            className="w-full"
                            value={transferTargetUserId}
                            onChange={(e) => setTransferTargetUserId(e.target.value)}
                            disabled={isSubmitting}
                          >
                            <NativeSelectOption value="">Select replacement staff...</NativeSelectOption>
                            {(rolePreview?.eligibleTransferTargets || []).map((target) => (
                              <NativeSelectOption key={target.id} value={target.id}>
                                {target.fullName} ({target.role})
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        </div>
                      </div>
                    ) : !isAgentTransfer ? (
                      <Alert>
                        <AlertDescription className="text-xs">
                          This account has no active listings, open inquiries, upcoming viewings, or supervised agents to transfer.
                        </AlertDescription>
                      </Alert>
                    ) : (
                      <Alert>
                        <AlertDescription className="text-xs">
                          No active listings, open inquiries, or upcoming viewings found. You can still assign or update their supervising broker below.
                        </AlertDescription>
                      </Alert>
                    )}

                    {isAgentTransfer && (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="transfer-supervising-broker" className="text-sm font-medium text-on-surface">
                          Assign Supervising Broker{' '}
                          {transferWorkTotal === 0 ? <span className="text-red-600">*</span> : null}
                        </Label>
                        <NativeSelect
                          id="transfer-supervising-broker"
                          className="w-full"
                          value={supervisingBrokerId}
                          onChange={(e) => setSupervisingBrokerId(e.target.value)}
                          disabled={isSubmitting}
                        >
                          <NativeSelectOption value="">Select supervising broker...</NativeSelectOption>
                          {(rolePreview?.eligibleBrokers || []).map((broker) => (
                            <NativeSelectOption key={broker.id} value={broker.id}>
                              {broker.fullName}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                        <p className="text-xs text-on-surface-variant">
                          Updates which licensed broker supervises this agent without changing their role.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <p>
                You are about to restore full platform access for{' '}
                <strong className="font-semibold">{userName}</strong>{' '}
                <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
              </p>
            )}
          </div>

          {requiresReason && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="suspension-reason" className="text-sm font-medium text-on-surface">
                Documented Justification <span className="text-red-600">*</span>
              </Label>
              <Textarea
                id="suspension-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter justification for compliance audit (min 5 chars)..."
                required
                disabled={isSubmitting}
                className="text-sm"
              />
              <p className="text-xs text-on-surface-variant">
                This rationale will be recorded permanently in the platform audit trail.
              </p>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={isDelete || isSuspend ? 'destructive' : 'default'}
              loading={isSubmitting}
              disabled={!canSubmit || isSubmitting}
            >
              {isSubmitting
                ? 'Processing...'
                : isDelete
                  ? 'Delete Permanently'
                  : isSuspend
                    ? 'Confirm Suspension'
                    : isArchive
                      ? 'Archive Account'
                      : isRestore
                        ? 'Restore Account'
                        : isRoleChange
                          ? 'Confirm Role Change'
                          : isTransferWork
                            ? 'Confirm Transfer'
                            : 'Confirm Reactivation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
