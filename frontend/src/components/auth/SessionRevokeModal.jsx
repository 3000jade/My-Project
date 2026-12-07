import React, { useState, useEffect } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export default function SessionRevokeModal({
  open,
  mode,
  target,
  submitting,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open, mode, target]);

  const getCopy = () => {
    if (mode === 'all') {
      const count = target?.revocableCount ?? 0;
      return {
        title: 'Sign Out All Users',
        description: `This will immediately end ${count} active session${count === 1 ? '' : 's'} across all accounts. Your current session will remain signed in.`,
        confirmLabel: submitting ? 'Signing Out All...' : 'Confirm Sign Out All',
      };
    }
    if (mode === 'user') {
      const count = target?.revocableCount ?? 0;
      const selfNote = target?.isCurrentUser
        ? ' Your current device will stay signed in.'
        : '';
      return {
        title: `Sign Out All Devices for ${target?.userName || 'User'}`,
        description: `This will immediately end ${count} active session${count === 1 ? '' : 's'} for ${target?.userName || 'this user'}.${selfNote}`,
        confirmLabel: submitting ? 'Signing Out...' : 'Confirm Sign Out',
      };
    }
    return {
      title: 'Sign Out Device',
      description: `Sign out ${target?.userName || 'this user'} from ${target?.deviceLabel || 'this device'} (${target?.ipAddress || 'Unknown IP'})? They will need to log in again.`,
      confirmLabel: submitting ? 'Signing Out...' : 'Confirm Sign Out',
    };
  };

  const copy = getCopy();

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen && !submitting) onCancel?.(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-2 py-2">
          <Label htmlFor="session-revoke-reason" className="text-sm font-medium text-on-surface">
            Reason (optional, saved to audit log)
          </Label>
          <Textarea
            id="session-revoke-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 200))}
            placeholder="e.g., Lost device, routine security check..."
            rows={2}
            disabled={submitting}
            className="text-sm"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting} onClick={onCancel}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={submitting}
            onClick={(e) => {
              e.preventDefault();
              onConfirm?.(reason.trim());
            }}
          >
            {copy.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
