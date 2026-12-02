import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Target } from 'lucide-react';

const PERIOD_LABELS = {
  MONTHLY: 'Monthly Target',
  QUARTERLY: 'Quarterly Target',
  YEARLY: 'Yearly Target',
};

export default function SalesTargetDialog({
  open,
  onOpenChange,
  periodType,
  periodKey,
  currentAmount,
  onSave,
}) {
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (open) {
      setAmount(currentAmount ? String(currentAmount) : '');
      setValidationError('');
    }
  }, [open, currentAmount]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numeric = Number(String(amount).replace(/,/g, '').trim());
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setValidationError('Enter a valid sales goal greater than 0.');
      return;
    }

    setSaving(true);
    setValidationError('');
    try {
      await onSave({
        periodType: periodType || 'QUARTERLY',
        periodKey: periodKey || `${new Date().getUTCFullYear()}-Q${Math.floor(new Date().getUTCMonth() / 3) + 1}`,
        targetAmount: numeric,
      });
      onOpenChange(false);
    } catch (err) {
      setValidationError(err?.message || 'Unable to save sales target. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-[#1E293B] dark:text-slate-100">
            <Target className="size-5 text-[#0F766E]" />
            <span>Set Brokerage Sales Goal</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748B] dark:text-slate-400">
            {PERIOD_LABELS[periodType] || 'Sales Goal'} for period {periodKey}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="sales-target-amount" className="text-sm font-medium text-[#1E293B] dark:text-slate-200">
              Target Sales Volume (PHP)
            </Label>
            <Input
              id="sales-target-amount"
              type="number"
              min="1"
              step="any"
              placeholder="e.g. 500000000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={saving}
              className="h-11 tabular-nums"
            />
            {validationError && (
              <p className="text-xs font-medium text-red-600">{validationError}</p>
            )}
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#0F766E] hover:bg-[#115E59] text-white"
            >
              {saving ? 'Saving...' : 'Save Goal'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
