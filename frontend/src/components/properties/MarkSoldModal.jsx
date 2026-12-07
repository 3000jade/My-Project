import { useState, useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, FileText, Upload, X } from 'lucide-react';
import { propertyService } from '@/services/propertyService';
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
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';

export default function MarkSoldModal({ isOpen, onClose, property, onSuccess }) {
  const fileInputRef = useRef(null);

  const [tcp, setTcp] = useState('');
  const [developerName, setDeveloperName] = useState('');
  const [clientName, setClientName] = useState('');
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofUrl, setProofUrl] = useState('');
  const [proofName, setProofName] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !property) return;
    const rawPrice = Number(property.price_raw ?? property.price ?? 0);
    setTcp(rawPrice > 0 ? String(rawPrice) : '');
    setDeveloperName(property.developerName || property.developer_name || '');
    setClientName('');
    setNotes('');
    setProofFile(null);
    setProofUrl('');
    setProofName('');
    setError('');
  }, [isOpen, property]);

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !property) return;

    if (file.size > 15 * 1024 * 1024) {
      setError('Proof of transaction file must be 15 MB or smaller.');
      return;
    }

    setError('');
    setProofFile(file);
    setIsUploading(true);
    try {
      const targetId = property.id || property.listingKey;
      const uploaded = await propertyService.uploadTransactionProof(targetId, file);
      const url = uploaded?.url || uploaded?.webViewLink || uploaded?.mediaUrl || uploaded?.id;
      if (!url) {
        throw new Error('Upload succeeded but no file link was returned.');
      }
      setProofUrl(String(url));
      setProofName(uploaded?.name || file.name);
    } catch (err) {
      setProofFile(null);
      setProofUrl('');
      setProofName('');
      setError(err?.message || 'Could not upload proof of transaction. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!property) return;

    const numericTcp = Number(tcp);
    if (!Number.isFinite(numericTcp) || numericTcp <= 0) {
      setError('Please enter a valid Total Contract Price (TCP) greater than zero.');
      return;
    }
    if (!developerName.trim()) {
      setError('Please enter the developer name.');
      return;
    }
    if (!clientName.trim()) {
      setError('Please enter the buyer (client) name.');
      return;
    }
    if (!proofUrl) {
      setError('Please upload proof of transaction before marking this property as Sold.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const targetId = property.id || property.listingKey;
      const result = await propertyService.markPropertySold(targetId, {
        tcp: numericTcp,
        developerName: developerName.trim(),
        clientName: clientName.trim(),
        proofOfTransactionUrl: proofUrl,
        proofOfTransactionName: proofName || proofFile?.name || 'proof-of-transaction',
        notes: notes.trim() || undefined,
      });
      onSuccess?.(result?.property || property, result?.sale);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Failed to mark property as Sold. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose?.()}>
      <DialogContent className="sm:max-w-lg bg-surface border border-outline rounded-xl p-6">
        <DialogHeader className="flex flex-col gap-1">
          <DialogTitle className="text-xl font-bold text-on-surface">
            Record Sold Transaction
          </DialogTitle>
          <DialogDescription className="text-sm text-on-surface-variant">
            {property?.title
              ? `Marking "${property.title}" as Sold unpublishes it from public listings and records the sale.`
              : 'Enter the transaction details and upload proof to mark this listing as Sold.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 pt-2">
          {error && (
            <Alert variant="destructive" className="rounded-lg py-2 px-4 [&>svg]:top-2">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs leading-snug">{error}</AlertDescription>
            </Alert>
          )}

          <FieldGroup className="gap-4">
            <Field className="gap-2">
              <FieldLabel htmlFor="sold-tcp" className="text-sm font-medium text-on-surface">
                Total Contract Price (TCP) in PHP
              </FieldLabel>
              <Input
                id="sold-tcp"
                type="number"
                min="1"
                step="any"
                disabled={isSubmitting}
                value={tcp}
                onChange={(e) => setTcp(e.target.value)}
                placeholder="e.g. 25000000"
                className="h-11 px-4 rounded-lg border-outline bg-surface text-base tabular-nums"
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field className="gap-2">
                <FieldLabel htmlFor="sold-developer" className="text-sm font-medium text-on-surface">
                  Developer
                </FieldLabel>
                <Input
                  id="sold-developer"
                  type="text"
                  disabled={isSubmitting}
                  value={developerName}
                  onChange={(e) => setDeveloperName(e.target.value)}
                  placeholder="Developer name"
                  className="h-11 px-4 rounded-lg border-outline bg-surface text-sm"
                  required
                />
              </Field>

              <Field className="gap-2">
                <FieldLabel htmlFor="sold-client" className="text-sm font-medium text-on-surface">
                  Client (Buyer)
                </FieldLabel>
                <Input
                  id="sold-client"
                  type="text"
                  disabled={isSubmitting}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Buyer full name"
                  className="h-11 px-4 rounded-lg border-outline bg-surface text-sm"
                  required
                />
              </Field>
            </div>

            <Field className="gap-2">
              <FieldLabel htmlFor="sold-proof-input" className="text-sm font-medium text-on-surface">
                Proof of Transaction (PDF or Image)
              </FieldLabel>
              <Input
                ref={fileInputRef}
                id="sold-proof-input"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                className="sr-only"
                disabled={isUploading || isSubmitting}
              />

              {proofUrl ? (
                <div className="flex items-center justify-between gap-2 px-4 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-sm">
                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <FileText className="size-4 shrink-0" />
                    <span className="truncate font-medium">{proofName || 'Proof uploaded'}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isSubmitting}
                    onClick={() => {
                      setProofFile(null);
                      setProofUrl('');
                      setProofName('');
                    }}
                    aria-label="Remove proof file"
                    className="size-8 text-emerald-700 hover:text-red-600"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUploading || isSubmitting}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-11 w-full justify-center gap-2 rounded-lg border-dashed border-outline-variant bg-surface-variant/40 text-sm font-medium text-on-surface normal-case tracking-normal"
                >
                  {isUploading ? (
                    <>
                      <Spinner size="sm" />
                      <span>Uploading proof...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="size-4" />
                      <span>Upload Proof of Transaction</span>
                    </>
                  )}
                </Button>
              )}
            </Field>

            <Field className="gap-2">
              <FieldLabel htmlFor="sold-notes" className="text-sm font-medium text-on-surface">
                Notes (Optional)
              </FieldLabel>
              <Input
                id="sold-notes"
                type="text"
                disabled={isSubmitting}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reservation reference, payment terms, or remarks"
                className="h-11 px-4 rounded-lg border-outline bg-surface text-sm"
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-11 px-4 rounded-lg border-outline text-sm font-medium normal-case tracking-normal"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="h-11 px-6 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold normal-case tracking-normal gap-2"
            >
              {isSubmitting ? (
                <>
                  <Spinner size="sm" className="text-white" />
                  <span>Recording...</span>
                </>
              ) : (
                <span>Confirm &amp; Mark Sold</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
