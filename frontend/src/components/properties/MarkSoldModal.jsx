import { useState, useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, FileText, Upload, X } from 'lucide-react';
import { propertyService } from '@/services/propertyService';
import { inquiryService } from '@/services/inquiryService';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';

const PAYMENT_METHODS = ['Cash', 'Bank Financing', 'Pag-IBIG', 'In-House'];
const CUSTOM_CLIENT_VALUE = '__custom__';

function todayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

function formatPhp(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return '₱0';
  return `₱${Math.round(num).toLocaleString('en-PH')}`;
}

function isImageFileOrUrl(file, url = '') {
  if (file?.type?.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(String(url));
}

export default function MarkSoldModal({
  isOpen,
  onClose,
  property,
  defaultClientName = '',
  inquiryId = '',
  agentId = '',
  agentName = '',
  onSuccess,
}) {
  const fileInputRef = useRef(null);

  const [tcp, setTcp] = useState('');
  const [saleDate, setSaleDate] = useState(todayIsoDate);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [developerName, setDeveloperName] = useState('');
  const [clientOptions, setClientOptions] = useState([]);
  const [clientSelectValue, setClientSelectValue] = useState(CUSTOM_CLIENT_VALUE);
  const [clientName, setClientName] = useState('');
  const [commissionRate, setCommissionRate] = useState('5');
  const [agentSplitPercentage, setAgentSplitPercentage] = useState('60');
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofName, setProofName] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    };
  }, [proofPreviewUrl]);

  useEffect(() => {
    if (!isOpen || !property) return;
    let active = true;
    const rawPrice = Number(property.price_raw ?? property.price ?? 0);
    setTcp(rawPrice > 0 ? String(rawPrice) : '');
    setSaleDate(todayIsoDate());
    setPaymentMethod('Cash');
    setDeveloperName(property.developerName || property.developer_name || '');
    setClientName(defaultClientName || '');
    setClientSelectValue(CUSTOM_CLIENT_VALUE);
    setCommissionRate('5');
    setAgentSplitPercentage('60');
    setNotes('');
    setProofFile(null);
    setProofPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setProofUrl('');
    setProofName('');
    setError('');

    inquiryService
      .getInquiries({ limit: 100 })
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        const seen = new Set();
        const derived = [];
        for (const inq of list) {
          const name = String(inq.name || inq.client_name || '').trim();
          const email = String(inq.email || inq.client_email || '').trim().toLowerCase();
          if (!name) continue;
          const key = email || name.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          derived.push({
            key,
            name,
            email,
            label: email ? `${name} (${email})` : name,
          });
        }
        setClientOptions(derived);
        if (defaultClientName) {
          const match = derived.find(
            (c) => c.name.toLowerCase() === defaultClientName.trim().toLowerCase()
          );
          if (match) setClientSelectValue(match.key);
        }
      })
      .catch(() => {
        if (active) setClientOptions([]);
      });

    return () => {
      active = false;
    };
  }, [isOpen, property, defaultClientName]);

  const numericTcp = Number(tcp) || 0;
  const numericCommRate = Number(commissionRate) || 0;
  const numericAgentSplit = Number(agentSplitPercentage) || 0;
  const grossCommission = (numericTcp * numericCommRate) / 100;
  const agentNetCommission = (grossCommission * numericAgentSplit) / 100;
  const showImagePreview = Boolean(
    proofPreviewUrl || (proofUrl && isImageFileOrUrl(proofFile, proofUrl))
  );

  const handleClientSelectChange = (val) => {
    setClientSelectValue(val);
    if (val === CUSTOM_CLIENT_VALUE) {
      setClientName('');
      return;
    }
    const picked = clientOptions.find((c) => c.key === val);
    if (picked) setClientName(picked.name);
  };

  const handleClearProof = () => {
    setProofFile(null);
    setProofPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setProofUrl('');
    setProofName('');
  };

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !property) return;

    if (file.size > 15 * 1024 * 1024) {
      setError('Deed of Sale file must be 15 MB or smaller.');
      return;
    }

    setError('');
    setProofFile(file);
    setProofPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file.type?.startsWith('image/') ? URL.createObjectURL(file) : '';
    });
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
      handleClearProof();
      setError(err?.message || 'Could not upload Deed of Sale. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!property) return;

    if (!Number.isFinite(numericTcp) || numericTcp <= 0) {
      setError('Please enter a valid Final Sale Price (TCP) greater than zero.');
      return;
    }
    if (!saleDate) {
      setError('Please select the closing date.');
      return;
    }
    if (!developerName.trim()) {
      setError('Please enter the developer name.');
      return;
    }
    if (!clientName.trim()) {
      setError('Please select or enter the buyer name.');
      return;
    }
    if (!Number.isFinite(numericCommRate) || numericCommRate < 0 || numericCommRate > 100) {
      setError('Commission rate must be between 0% and 100%.');
      return;
    }
    if (!Number.isFinite(numericAgentSplit) || numericAgentSplit < 0 || numericAgentSplit > 100) {
      setError('Agent split must be between 0% and 100%.');
      return;
    }
    if (!proofUrl) {
      setError('Please upload the Deed of Sale or Proof of Closing before marking this property as Sold.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const targetId = property.id || property.listingKey;
      const result = await propertyService.markPropertySold(targetId, {
        tcp: numericTcp,
        saleDate,
        paymentMethod,
        developerName: developerName.trim(),
        clientName: clientName.trim(),
        commissionRate: numericCommRate,
        agentSplitPercentage: numericAgentSplit,
        payoutStatus: 'UNPAID',
        inquiryId: inquiryId || undefined,
        agentId: agentId || undefined,
        agentName: agentName || undefined,
        proofOfTransactionUrl: proofUrl,
        proofOfTransactionName: proofName || proofFile?.name || 'deed-of-sale',
        notes: notes.trim() || undefined,
      });
      onSuccess?.(result?.property || property, result?.sale);
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to mark property as Sold. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose?.()}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-2xl max-h-[90svh] flex flex-col overflow-hidden p-0 gap-0 bg-surface border border-outline rounded-xl"
      >
        <div className="shrink-0 px-6 py-4 border-b border-outline">
          <DialogHeader className="pr-10">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <DialogTitle className="text-lg font-semibold text-on-surface">
                Close Deal &amp; Record Sold Property
              </DialogTitle>
              {property?.title && (
                <Badge variant="outline" className="text-xs font-medium text-on-surface-variant max-w-56 truncate">
                  {property.title}
                </Badge>
              )}
            </div>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-5 flex flex-col gap-5">
            {error && (
              <Alert variant="destructive" className="rounded-lg py-2 px-4 [&>svg]:top-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs leading-snug">{error}</AlertDescription>
              </Alert>
            )}

            <FieldGroup className="gap-5">
              {/* Deal Basics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="sold-tcp" className="text-sm font-medium text-on-surface">
                    Final Sale Price (PHP)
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

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="sold-date" className="text-sm font-medium text-on-surface">
                    Closing Date
                  </FieldLabel>
                  <Input
                    id="sold-date"
                    type="date"
                    disabled={isSubmitting}
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="h-11 px-4 rounded-lg border-outline bg-surface text-sm tabular-nums"
                    required
                  />
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="sold-payment-method" className="text-sm font-medium text-on-surface">
                    Payment Method
                  </FieldLabel>
                  <NativeSelect
                    id="sold-payment-method"
                    disabled={isSubmitting}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="h-11 w-full rounded-lg border-outline bg-surface text-sm"
                  >
                    {PAYMENT_METHODS.map((method) => (
                      <NativeSelectOption key={method} value={method}>
                        {method}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>

                <Field className="gap-1.5">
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
              </div>

              {/* Client (Buyer): Select existing client or enter custom name */}
              <Field className="gap-2">
                <FieldLabel htmlFor="sold-client-select" className="text-sm font-medium text-on-surface">
                  Client (Buyer)
                </FieldLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <NativeSelect
                    id="sold-client-select"
                    disabled={isSubmitting}
                    value={clientSelectValue}
                    onChange={(e) => handleClientSelectChange(e.target.value)}
                    className="h-11 w-full rounded-lg border-outline bg-surface text-sm"
                  >
                    <NativeSelectOption value={CUSTOM_CLIENT_VALUE}>
                      Custom buyer name...
                    </NativeSelectOption>
                    {clientOptions.map((client) => (
                      <NativeSelectOption key={client.key} value={client.key}>
                        {client.label}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>

                  <Input
                    id="sold-client"
                    type="text"
                    disabled={isSubmitting}
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value);
                      if (clientSelectValue !== CUSTOM_CLIENT_VALUE) {
                        setClientSelectValue(CUSTOM_CLIENT_VALUE);
                      }
                    }}
                    placeholder="Buyer full name"
                    aria-label="Buyer full name"
                    className="h-11 px-4 rounded-lg border-outline bg-surface text-sm"
                    required
                  />
                </div>
              </Field>

              {/* Commission Breakdown */}
              <div className="flex flex-col gap-3 border-t border-outline pt-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="sold-commission-rate" className="text-sm font-medium text-on-surface">
                      Commission Rate (%)
                    </FieldLabel>
                    <Input
                      id="sold-commission-rate"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      disabled={isSubmitting}
                      value={commissionRate}
                      onChange={(e) => setCommissionRate(e.target.value)}
                      className="h-11 px-4 rounded-lg border-outline bg-surface text-sm tabular-nums"
                    />
                  </Field>

                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="sold-agent-split" className="text-sm font-medium text-on-surface">
                      Agent Split (%)
                    </FieldLabel>
                    <Input
                      id="sold-agent-split"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      disabled={isSubmitting}
                      value={agentSplitPercentage}
                      onChange={(e) => setAgentSplitPercentage(e.target.value)}
                      className="h-11 px-4 rounded-lg border-outline bg-surface text-sm tabular-nums"
                    />
                  </Field>
                </div>

                {numericTcp > 0 && (
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-outline bg-surface-variant/40 px-4 py-3 text-xs">
                    <div>
                      <span className="text-on-surface-variant block">Gross Commission</span>
                      <span className="font-semibold text-on-surface text-sm tabular-nums">
                        {formatPhp(grossCommission)}
                      </span>
                    </div>
                    <div>
                      <span className="text-on-surface-variant block">
                        Agent Net ({agentName || 'Assigned Agent'})
                      </span>
                      <span className="font-semibold text-primary text-sm tabular-nums">
                        {formatPhp(agentNetCommission)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Deed of Sale & Notes */}
              <div className="flex flex-col gap-4 border-t border-outline pt-5">
                <Field className="gap-2">
                  <FieldLabel htmlFor="sold-proof-input" className="text-sm font-medium text-on-surface">
                    Deed of Sale (PDF or Image)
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

                  {proofUrl || isUploading ? (
                    <div className="rounded-xl border border-outline bg-surface-variant/30 overflow-hidden">
                      {showImagePreview && (
                        <div className="bg-surface-variant/50 border-b border-outline p-3 flex items-center justify-center">
                          <img
                            src={proofPreviewUrl || proofUrl}
                            alt={proofName || 'Uploaded Deed of Sale'}
                            className="max-h-56 w-full object-contain rounded-lg"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                        <span className="inline-flex items-center gap-2 min-w-0 truncate text-emerald-700">
                          {isUploading ? (
                            <Spinner size="sm" />
                          ) : (
                            <CheckCircle2 className="size-4 shrink-0" />
                          )}
                          <FileText className="size-4 shrink-0" />
                          <span className="truncate font-medium">
                            {isUploading
                              ? 'Uploading Deed of Sale...'
                              : proofName || 'Deed of Sale uploaded'}
                          </span>
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isSubmitting || isUploading}
                          onClick={handleClearProof}
                          aria-label="Remove proof file"
                          className="size-8 text-on-surface-variant hover:text-red-600 shrink-0"
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploading || isSubmitting}
                      onClick={() => fileInputRef.current?.click()}
                      className="h-11 w-full justify-center gap-2 rounded-lg border-dashed border-outline-variant bg-surface-variant/40 text-sm font-medium text-on-surface normal-case tracking-normal"
                    >
                      <Upload className="size-4" />
                      <span>Upload Deed of Sale</span>
                    </Button>
                  )}
                </Field>

                <Field className="gap-1.5">
                  <FieldLabel htmlFor="sold-notes" className="text-sm font-medium text-on-surface">
                    Closing Notes (Optional)
                  </FieldLabel>
                  <Input
                    id="sold-notes"
                    type="text"
                    disabled={isSubmitting}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Deed reference, bank approval, or closing remarks"
                    className="h-11 px-4 rounded-lg border-outline bg-surface text-sm"
                  />
                </Field>
              </div>
            </FieldGroup>
          </div>

          <DialogFooter className="shrink-0 px-6 py-4 border-t border-outline bg-surface flex items-center justify-end gap-2">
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
