-- Add conveyance fields to sales table for full Broker closing workflow
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS inquiry_id UUID;

-- Prevent duplicate COMPLETED sales for the same reserved inquiry
CREATE UNIQUE INDEX IF NOT EXISTS sales_completed_inquiry_unique_idx
  ON public.sales (inquiry_id)
  WHERE inquiry_id IS NOT NULL AND status = 'COMPLETED';
