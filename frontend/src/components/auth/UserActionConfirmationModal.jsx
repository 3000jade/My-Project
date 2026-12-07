import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldCheck, ArrowRight } from 'lucide-react';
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
}) {
  const [reason, setReason] = useState('');
  const isSuspend = actionType === 'suspend';
  const isDelete = actionType === 'delete';
  const isRoleChange = actionType === 'role_change';
  const requiresReason = isSuspend || isDelete;

  useEffect(() => {
    if (isOpen) {
      setReason('');
    }
  }, [isOpen]);

  const canSubmit = !requiresReason || reason.trim().length >= 5;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit || isSubmitting) return;
    onConfirm(reason.trim());
  };

  const getModalTitle = () => {
    if (isDelete) return 'Delete User Account';
    if (isSuspend) return 'Suspend User Account';
    if (isRoleChange) return 'Confirm Role Modification';
    return 'Reactivate User Account';
  };

  const getModalSubtitle = () => {
    if (isDelete) return 'Permanent account removal';
    if (isRoleChange) return 'Privilege and portal access control';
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
                  : isRoleChange && newRole === 'admin'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-teal-50 text-primary'
              )}
            >
              {isSuspend || isDelete ? (
                <AlertTriangle className="size-5" />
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
              <p>
                You are about to suspend{' '}
                <strong className="font-semibold">{userName}</strong>{' '}
                <span className="font-mono text-xs text-on-surface-variant">({userEmail})</span>.
                All active session tokens will be revoked immediately and access will be blocked.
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
              disabled={!canSubmit || isSubmitting}
            >
              {isSubmitting
                ? 'Processing...'
                : isDelete
                ? 'Delete Account'
                : isSuspend
                ? 'Confirm Suspension'
                : isRoleChange
                ? 'Confirm Role Change'
                : 'Confirm Reactivation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
