import React, { useRef } from 'react';
import { CheckCircle2, FileText, Receipt, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Textarea } from '@/components/ui/textarea';

const CIVIL_STATUS_OPTIONS = ['Single', 'Married', 'Widowed', 'Separated'];
const GOV_ID_OPTIONS = [
  'Passport',
  "Driver's License",
  'UMID',
  'PhilSys National ID',
  'PRC ID',
  'Postal ID',
  "Voter's ID",
  'Other',
];
const SOURCE_OF_FUNDS_OPTIONS = [
  'Salary',
  'Business Income',
  'Remittance',
  'Savings',
  'Investments',
];

export default function Stage3ReservationKycForm({
  kycState,
  onChange,
  onSaveKyc,
  saving = false,
  hideSubmitButton = false,
}) {
  const fileInputRef = useRef(null);
  const receiptInputRef = useRef(null);
  const update = (key, value) => onChange(key, value);

  const handleReceiptUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload a JPG, PNG, WebP, or PDF receipt.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Receipt file must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      update('proofOfPaymentName', file.name);
      update('proofOfPaymentUrl', reader.result);
      toast.success('Receipt screenshot attached.');
    };
    reader.onerror = () => {
      toast.error('Could not read the selected receipt file.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveReceipt = () => {
    update('proofOfPaymentName', '');
    update('proofOfPaymentUrl', '');
  };

  const handleVerifiedIdUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload a JPG, PNG, WebP, or PDF file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Verified ID file must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      update('verifiedIdFileName', file.name);
      update('verifiedIdMimeType', file.type);
      update('verifiedIdDataUrl', reader.result);
      toast.success('Verified ID attached.');
    };
    reader.onerror = () => {
      toast.error('Could not read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveVerifiedId = () => {
    update('verifiedIdFileName', '');
    update('verifiedIdMimeType', '');
    update('verifiedIdDataUrl', '');
  };

  return (
    <div className="flex flex-col gap-4" data-testid="stage3-kyc-form">
      <div className="rounded-xl border border-outline bg-background p-3 flex items-center gap-2.5">
        <ShieldCheck className="size-4 text-primary shrink-0" />
        <p className="text-sm font-semibold text-on-surface">
          Buyer Information &amp; Reservation Details
        </p>
      </div>

      {/* 1. Identity & Civil Status */}
      <div className="flex flex-col gap-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Identity &amp; Civil Status
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-first-name" className="text-sm font-medium">
              Legal First Name
            </Label>
            <Input
              id="kyc-first-name"
              value={kycState.legalFirstName || ''}
              onChange={(e) => update('legalFirstName', e.target.value)}
              required
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-middle-name" className="text-sm font-medium">
              Legal Middle Name
            </Label>
            <Input
              id="kyc-middle-name"
              value={kycState.legalMiddleName || ''}
              onChange={(e) => update('legalMiddleName', e.target.value)}
              className="h-10 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-last-name" className="text-sm font-medium">
              Legal Last Name
            </Label>
            <Input
              id="kyc-last-name"
              value={kycState.legalLastName || ''}
              onChange={(e) => update('legalLastName', e.target.value)}
              required
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-suffix" className="text-sm font-medium">
              Suffix (Jr., Sr., III)
            </Label>
            <Input
              id="kyc-suffix"
              value={kycState.suffix || ''}
              onChange={(e) => update('suffix', e.target.value)}
              placeholder="Optional"
              className="h-10 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-dob" className="text-sm font-medium">
              Date of Birth
            </Label>
            <Input
              id="kyc-dob"
              type="date"
              value={kycState.dateOfBirth || ''}
              onChange={(e) => update('dateOfBirth', e.target.value)}
              required
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-pob" className="text-sm font-medium">
              Place of Birth
            </Label>
            <Input
              id="kyc-pob"
              value={kycState.placeOfBirth || ''}
              onChange={(e) => update('placeOfBirth', e.target.value)}
              placeholder="City or Province"
              required
              className="h-10 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-nationality" className="text-sm font-medium">
              Nationality and Citizenship
            </Label>
            <Input
              id="kyc-nationality"
              value={kycState.nationality || ''}
              onChange={(e) => update('nationality', e.target.value)}
              required
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-civil-status" className="text-sm font-medium">
              Civil Status
            </Label>
            <NativeSelect
              id="kyc-civil-status"
              value={kycState.civilStatus || 'Single'}
              onChange={(e) => update('civilStatus', e.target.value)}
              className="h-10 text-sm"
            >
              {CIVIL_STATUS_OPTIONS.map((opt) => (
                <NativeSelectOption key={opt} value={opt}>
                  {opt}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>

        {kycState.civilStatus === 'Married' && (
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-spouse" className="text-sm font-medium">
              Spouse&apos;s Full Legal Name
            </Label>
            <Input
              id="kyc-spouse"
              value={kycState.spouseFullName || ''}
              onChange={(e) => update('spouseFullName', e.target.value)}
              placeholder="Required when Married"
              required
              className="h-10 text-sm"
            />
          </div>
        )}
      </div>

      {/* 2. Tax & Government IDs */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-outline">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Tax &amp; Government IDs
        </p>

        <div className="flex flex-col gap-1">
          <Label htmlFor="kyc-tin" className="text-sm font-medium">
            Tax Identification Number (TIN)
          </Label>
          <Input
            id="kyc-tin"
            value={kycState.tin || ''}
            onChange={(e) => update('tin', e.target.value)}
            placeholder="000-000-000-000"
            required
            className="h-10 text-sm tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-id-type-1" className="text-sm font-medium">
              Government ID Type 1
            </Label>
            <NativeSelect
              id="kyc-id-type-1"
              value={kycState.govIdType1 || 'Passport'}
              onChange={(e) => update('govIdType1', e.target.value)}
              className="h-10 text-sm"
            >
              {GOV_ID_OPTIONS.map((opt) => (
                <NativeSelectOption key={opt} value={opt}>
                  {opt}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-id-num-1" className="text-sm font-medium">
              Government ID Number 1
            </Label>
            <Input
              id="kyc-id-num-1"
              value={kycState.govIdNumber1 || ''}
              onChange={(e) => update('govIdNumber1', e.target.value)}
              required
              className="h-10 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-id-type-2" className="text-sm font-medium">
              Government ID Type 2
            </Label>
            <NativeSelect
              id="kyc-id-type-2"
              value={kycState.govIdType2 || ''}
              onChange={(e) => update('govIdType2', e.target.value)}
              className="h-10 text-sm"
            >
              <NativeSelectOption value="">Optional</NativeSelectOption>
              {GOV_ID_OPTIONS.map((opt) => (
                <NativeSelectOption key={opt} value={opt}>
                  {opt}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-id-num-2" className="text-sm font-medium">
              Government ID Number 2
            </Label>
            <Input
              id="kyc-id-num-2"
              value={kycState.govIdNumber2 || ''}
              onChange={(e) => update('govIdNumber2', e.target.value)}
              placeholder="Optional"
              className="h-10 text-sm tabular-nums"
            />
          </div>
        </div>

        {/* Verified ID Upload & Preview */}
        <div className="flex flex-col gap-2 pt-2">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-on-surface truncate">
              {kycState.verifiedIdFileName || 'Verified ID Document'}
            </p>
            <Label
              htmlFor="kyc-verified-id-upload"
              className="text-xs font-normal text-on-surface-variant"
            >
              Upload a valid government ID (JPG, PNG, WebP, or PDF, max 5 MB)
            </Label>
          </div>

          <Input
            ref={fileInputRef}
            id="kyc-verified-id-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleVerifiedIdUpload}
            className="sr-only"
          />

          {kycState.verifiedIdDataUrl ? (
            <div className="rounded-xl border border-outline bg-background p-3 flex flex-col gap-3">
              {String(kycState.verifiedIdMimeType).startsWith('image/') ||
              String(kycState.verifiedIdDataUrl).startsWith('data:image/') ? (
                <img
                  src={kycState.verifiedIdDataUrl}
                  alt={kycState.verifiedIdFileName || 'Verified ID preview'}
                  className="max-h-56 w-full object-contain rounded-lg border border-outline bg-surface"
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs text-on-surface">
                    <FileText className="size-4 text-primary shrink-0" />
                    <span className="truncate font-medium">
                      {kycState.verifiedIdFileName || 'Verified ID Document.pdf'}
                    </span>
                  </div>
                  <iframe
                    title="Verified ID PDF preview"
                    src={kycState.verifiedIdDataUrl}
                    className="w-full h-56 rounded-lg border border-outline bg-surface"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 flex-wrap">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveVerifiedId}
                  className="min-h-10 gap-2 text-xs text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  <span>Remove</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-10 gap-2 text-xs"
                >
                  <Upload className="size-3.5" />
                  <span>Replace ID</span>
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-11 gap-2 border-dashed"
            >
              <Upload className="size-4 text-primary" />
              <span>Upload Verified ID</span>
            </Button>
          )}
        </div>
      </div>

      {/* 3. Addresses & Income */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-outline">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Addresses &amp; Income
        </p>

        <div className="flex flex-col gap-1">
          <Label htmlFor="kyc-perm-addr" className="text-sm font-medium">
            Permanent Residential Address
          </Label>
          <Textarea
            id="kyc-perm-addr"
            rows={2}
            value={kycState.permanentAddress || ''}
            onChange={(e) => update('permanentAddress', e.target.value)}
            placeholder="House or Unit No., Street, Barangay, City, Province, ZIP Code"
            required
            className="text-sm min-h-14"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="kyc-pres-addr" className="text-sm font-medium">
            Present Mailing Address
          </Label>
          <Input
            id="kyc-pres-addr"
            value={kycState.presentAddress || ''}
            onChange={(e) => update('presentAddress', e.target.value)}
            placeholder="Leave blank if same as permanent"
            className="h-10 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-occupation" className="text-sm font-medium">
              Occupation or Job Title
            </Label>
            <Input
              id="kyc-occupation"
              value={kycState.occupation || ''}
              onChange={(e) => update('occupation', e.target.value)}
              required
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-employer" className="text-sm font-medium">
              Employer or Business Name
            </Label>
            <Input
              id="kyc-employer"
              value={kycState.employerName || ''}
              onChange={(e) => update('employerName', e.target.value)}
              className="h-10 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="kyc-employer-addr" className="text-sm font-medium">
            Employer or Business Address
          </Label>
          <Input
            id="kyc-employer-addr"
            value={kycState.employerAddress || ''}
            onChange={(e) => update('employerAddress', e.target.value)}
            className="h-10 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-income" className="text-sm font-medium">
              Gross Monthly Income (PHP)
            </Label>
            <Input
              id="kyc-income"
              type="number"
              min="0"
              step="any"
              value={kycState.grossMonthlyIncome ?? ''}
              onChange={(e) => update('grossMonthlyIncome', e.target.value)}
              required
              className="h-10 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-funds" className="text-sm font-medium">
              Source of Funds
            </Label>
            <NativeSelect
              id="kyc-funds"
              value={kycState.sourceOfFunds || 'Salary'}
              onChange={(e) => update('sourceOfFunds', e.target.value)}
              className="h-10 text-sm"
            >
              {SOURCE_OF_FUNDS_OPTIONS.map((opt) => (
                <NativeSelectOption key={opt} value={opt}>
                  {opt}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>
      </div>

      {/* 4. Authorized Representative (SPA) */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-outline">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Authorized Representative (If Transacting via SPA)
        </p>

        <div className="flex flex-col gap-1">
          <Label htmlFor="kyc-rep-name" className="text-sm font-medium">
            Authorized Representative Name
          </Label>
          <Input
            id="kyc-rep-name"
            value={kycState.representativeName || ''}
            onChange={(e) => update('representativeName', e.target.value)}
            placeholder="Optional — only if transacting via SPA"
            className="h-10 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-rep-phone" className="text-sm font-medium">
              Representative Contact Number
            </Label>
            <PhoneNumberInput
              id="kyc-rep-phone"
              value={kycState.representativeContact || ''}
              onChange={(val) => update('representativeContact', val)}
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-rep-email" className="text-sm font-medium">
              Representative Email Address
            </Label>
            <Input
              id="kyc-rep-email"
              type="email"
              value={kycState.representativeEmail || ''}
              onChange={(e) => update('representativeEmail', e.target.value)}
              placeholder="rep@email.com"
              className="h-10 text-sm"
            />
          </div>
        </div>
      </div>

      {/* 5. Invoice, Receipt & Sales Admin Verification */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-outline">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
          <Receipt className="size-3.5 text-primary" aria-hidden="true" />
          <span>Invoice &amp; Payment Verification</span>
        </p>

        {kycState.reviewStatus === 'approved' && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 flex flex-col gap-1.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-emerald-900">
              <CheckCircle2 className="size-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>
                Verified by {kycState.reviewedByName || 'Sales Admin'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-emerald-950">
              <div>
                <span className="text-emerald-800/80 block">Invoice Reference</span>
                <span className="font-semibold tabular-nums">
                  {kycState.paymentReferenceNo || '—'}
                </span>
              </div>
              <div>
                <span className="text-emerald-800/80 block">Amount Transacted</span>
                <span className="font-semibold tabular-nums">
                  {Number(kycState.reservationFeeAmount || 0) > 0
                    ? `₱${Number(kycState.reservationFeeAmount).toLocaleString('en-PH')}`
                    : '—'}
                </span>
              </div>
              <div>
                <span className="text-emerald-800/80 block">Verified Date &amp; Time</span>
                <span className="font-semibold tabular-nums">
                  {kycState.reviewedAt
                    ? new Date(kycState.reviewedAt).toLocaleString('en-PH', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-invoice-ref" className="text-sm font-medium">
              Invoice Number
            </Label>
            <Input
              id="kyc-invoice-ref"
              value={kycState.paymentReferenceNo || ''}
              onChange={(e) => update('paymentReferenceNo', e.target.value)}
              placeholder="e.g. INV-2026-00142"
              disabled={saving}
              className="h-10 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="kyc-amount-transacted" className="text-sm font-medium">
              Amount Transacted (PHP)
            </Label>
            <Input
              id="kyc-amount-transacted"
              type="number"
              min="0"
              step="any"
              value={kycState.reservationFeeAmount ?? ''}
              onChange={(e) => update('reservationFeeAmount', e.target.value)}
              placeholder="e.g. 50000"
              disabled={saving}
              className="h-10 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-on-surface truncate">
              {kycState.proofOfPaymentName || 'Receipt Screenshot'}
            </p>
            <Label
              htmlFor="kyc-receipt-upload"
              className="text-xs font-normal text-on-surface-variant"
            >
              Upload payment receipt or deposit slip (JPG, PNG, WebP, or PDF, max 5 MB)
            </Label>
          </div>

          <Input
            ref={receiptInputRef}
            id="kyc-receipt-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleReceiptUpload}
            className="sr-only"
          />

          {kycState.proofOfPaymentUrl ? (
            <div className="rounded-xl border border-outline bg-background p-3 flex flex-col gap-3">
              {String(kycState.proofOfPaymentUrl).startsWith('data:application/pdf') ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs text-on-surface">
                    <FileText className="size-4 text-primary shrink-0" />
                    <span className="truncate font-medium">
                      {kycState.proofOfPaymentName || 'Receipt.pdf'}
                    </span>
                  </div>
                  <iframe
                    title="Receipt PDF preview"
                    src={kycState.proofOfPaymentUrl}
                    className="w-full h-56 rounded-lg border border-outline bg-surface"
                  />
                </div>
              ) : (
                <img
                  src={kycState.proofOfPaymentUrl}
                  alt={kycState.proofOfPaymentName || 'Receipt screenshot preview'}
                  className="max-h-56 w-full object-contain rounded-lg border border-outline bg-surface"
                />
              )}

              {!saving && (
                <div className="flex items-center justify-end gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveReceipt}
                    className="min-h-10 gap-2 text-xs text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Remove</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => receiptInputRef.current?.click()}
                    className="min-h-10 gap-2 text-xs"
                  >
                    <Upload className="size-3.5" />
                    <span>Replace Receipt</span>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            !saving && (
              <Button
                type="button"
                variant="outline"
                onClick={() => receiptInputRef.current?.click()}
                className="w-full min-h-11 gap-2 border-dashed"
              >
                <Upload className="size-4 text-primary" />
                <span>Upload Receipt Screenshot</span>
              </Button>
            )
          )}
        </div>
      </div>

      {!hideSubmitButton && (
        <Button
          type="button"
          onClick={onSaveKyc}
          disabled={saving}
          className="w-full min-h-10"
        >
          <ShieldCheck data-icon="inline-start" />
          <span>
            {saving
              ? 'Submitting Stage 3 KYC...'
              : 'Submit Stage 3 KYC for Broker Review'}
          </span>
        </Button>
      )}
    </div>
  );
}
