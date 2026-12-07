-- Migration: Add developer_name and proof of transaction columns to public.sales
-- Supports recording TCP, Developer, Client, and Proof of Transaction when marking a property Sold.

ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS developer_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS proof_of_transaction_url TEXT,
  ADD COLUMN IF NOT EXISTS proof_of_transaction_name TEXT;

CREATE INDEX IF NOT EXISTS idx_sales_property_id ON public.sales (property_id);
