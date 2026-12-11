import React, { useRef, useState } from 'react';
import { Eye, FileText, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  { value: 'Salary', label: 'Employment Salary' },
  { value: 'Business Income', label: 'Business Income' },
  { value: 'Remittance', label: 'OFW Remittance' },
  { value: 'Savings', label: 'Personal Savings' },
  { value: 'Investments', label: 'Investments' },
];

function SectionCardHeader({ step, title, description }) {
  return (
    <div className="flex items-start gap-3 pb-3 border-b border-outline">
      <span className="inline-flex items-center justify-center size-6 rounded-full bg-teal-100 text-primary text-xs font-semibold tabular-nums shrink-0 mt-0.5">
        {step}
      </span>
      <div className="min-w-0 flex flex-col gap-0.5">
        <h3 className="text-sm font-semibold text-on-surface leading-snug">{title}</h3>
        {description && (
          <p className="text-xs text-on-surface-variant leading-relaxed">{description}</p>
        )}
      </div>
    </div>
  );
}

function IdUploadDropzone({
  id,
  label,
  required = false,
  fileName = '',
  mimeType = '',
  dataUrl = '',
  disabled = false,
  onFileLoaded,
  onRemove,
  onPreview,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const processFile = (file) => {
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload a JPG, PNG, WebP, or PDF file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(`${label} file must be 5 MB or smaller.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      onFileLoaded({ fileName: file.name, mimeType: file.type, dataUrl: reader.result });
      toast.success(`${label} attached.`);
    };
    reader.onerror = () => {
      toast.error(`Could not read ${label} file.`);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer?.files?.[0];
    processFile(file);
  };

  const isImage =
    String(mimeType).startsWith('image/') || String(dataUrl).startsWith('data:image/');

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-medium text-on-surface">
          {label}{' '}
          {required ? (
            <span className="text-destructive">*</span>
          ) : (
            <span className="text-xs text-on-surface-variant font-normal">(Optional)</span>
          )}
        </Label>
      </div>

      <Input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          processFile(file);
        }}
        className="sr-only"
      />

      {dataUrl ? (
        <div className="rounded-xl border border-outline bg-background p-2.5 flex flex-col gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onPreview({ label, fileName, mimeType, dataUrl })}
            aria-label={`View full ${label}`}
            className="h-auto p-0 w-full rounded-lg overflow-hidden border border-outline bg-surface hover:opacity-90 flex flex-col items-center justify-center"
          >
            {isImage ? (
              <img
                src={dataUrl}
                alt={fileName || label}
                className="h-28 w-full object-cover block"
              />
            ) : (
              <div className="h-28 w-full flex flex-col items-center justify-center gap-1.5 px-3 text-xs text-on-surface">
                <FileText className="size-6 text-primary shrink-0" />
                <span className="truncate max-w-full font-medium">{fileName || `${label}.pdf`}</span>
              </div>
            )}
          </Button>
          <div className="flex items-center justify-between gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onPreview({ label, fileName, mimeType, dataUrl })}
              className="h-8 px-2 text-xs gap-1 text-primary"
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span>View</span>
            </Button>
            {!disabled && (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => inputRef.current?.click()}
                  className="h-8 px-2 text-xs"
                >
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${label}`}
                  onClick={onRemove}
                  className="size-8 text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-3 transition-colors flex flex-col items-center justify-center gap-2 text-center min-h-28 ${
            dragging
              ? 'border-primary bg-teal-50/60'
              : 'border-outline bg-background hover:border-primary/60'
          }`}
        >
          <Upload className="size-4 text-primary shrink-0" aria-hidden="true" />
          <p className="text-xs text-on-surface-variant leading-snug">
            Drag &amp; drop or choose file
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="h-9 text-xs"
          >
            Choose File
          </Button>
        </div>
      )}
    </div>
  );
}

export default function Stage3ReservationKycForm({
  kycState,
  onChange,
  onSaveKyc,
  saving = false,
  hideSubmitButton = false,
}) {
  const [previewDoc, setPreviewDoc] = useState(null);
  const update = (key, value) => onChange(key, value);

  return (
    <div className="flex flex-col gap-4" data-testid="stage3-kyc-form">
      {/* 1. Buyer Personal Information */}
      <section className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-4">
        <SectionCardHeader
          step={1}
          title="Buyer Personal Information"
          description="Legal name, birth details, and civil status as shown on your government ID."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-first-name" className="text-sm font-medium text-on-surface">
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-middle-name" className="text-sm font-medium text-on-surface">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-last-name" className="text-sm font-medium text-on-surface">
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-suffix" className="text-sm font-medium text-on-surface">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-dob" className="text-sm font-medium text-on-surface">
              Date of Birth
            </Label>
            <Input
              id="kyc-dob"
              type="date"
              value={kycState.dateOfBirth || ''}
              onChange={(e) => update('dateOfBirth', e.target.value)}
              required
              className="h-10 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-pob" className="text-sm font-medium text-on-surface">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-nationality" className="text-sm font-medium text-on-surface">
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-civil-status" className="text-sm font-medium text-on-surface">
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-spouse" className="text-sm font-medium text-on-surface">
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
      </section>

      {/* 2. Government IDs & Tax Details (TIN) */}
      <section className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-4">
        <SectionCardHeader
          step={2}
          title="Government IDs & Tax Details (TIN)"
          description="Required for reservation agreement processing and BIR documentation."
        />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kyc-tin" className="text-sm font-medium text-on-surface">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-id-type-1" className="text-sm font-medium text-on-surface">
              Primary Government ID Type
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-id-num-1" className="text-sm font-medium text-on-surface">
              Primary Government ID Number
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-id-type-2" className="text-sm font-medium text-on-surface">
              Secondary Government ID Type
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-id-num-2" className="text-sm font-medium text-on-surface">
              Secondary Government ID Number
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

        {/* Document Uploads */}
        <div className="flex flex-col gap-3 pt-3 border-t border-outline">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-on-surface">
              Identity &amp; Tax Document Copies
            </p>
            <p className="text-xs text-on-surface-variant">
              Upload clear JPG, PNG, WebP, or PDF copies (max 5 MB each). Click any uploaded file to view full size.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <IdUploadDropzone
              id="kyc-gov-id-1-upload"
              label="Primary ID"
              required
              fileName={kycState.govId1FileName || kycState.verifiedIdFileName || ''}
              mimeType={kycState.govId1MimeType || kycState.verifiedIdMimeType || ''}
              dataUrl={kycState.govId1DataUrl || kycState.verifiedIdDataUrl || ''}
              disabled={saving}
              onFileLoaded={({ fileName, mimeType, dataUrl }) => {
                update('govId1FileName', fileName);
                update('govId1MimeType', mimeType);
                update('govId1DataUrl', dataUrl);
                update('verifiedIdFileName', fileName);
                update('verifiedIdMimeType', mimeType);
                update('verifiedIdDataUrl', dataUrl);
              }}
              onRemove={() => {
                update('govId1FileName', '');
                update('govId1MimeType', '');
                update('govId1DataUrl', '');
                update('verifiedIdFileName', '');
                update('verifiedIdMimeType', '');
                update('verifiedIdDataUrl', '');
              }}
              onPreview={setPreviewDoc}
            />

            <IdUploadDropzone
              id="kyc-gov-id-2-upload"
              label="Secondary ID"
              required={false}
              fileName={kycState.govId2FileName || ''}
              mimeType={kycState.govId2MimeType || ''}
              dataUrl={kycState.govId2DataUrl || ''}
              disabled={saving}
              onFileLoaded={({ fileName, mimeType, dataUrl }) => {
                update('govId2FileName', fileName);
                update('govId2MimeType', mimeType);
                update('govId2DataUrl', dataUrl);
              }}
              onRemove={() => {
                update('govId2FileName', '');
                update('govId2MimeType', '');
                update('govId2DataUrl', '');
              }}
              onPreview={setPreviewDoc}
            />

            <IdUploadDropzone
              id="kyc-tin-id-upload"
              label="TIN ID"
              required
              fileName={kycState.tinIdFileName || ''}
              mimeType={kycState.tinIdMimeType || ''}
              dataUrl={kycState.tinIdDataUrl || ''}
              disabled={saving}
              onFileLoaded={({ fileName, mimeType, dataUrl }) => {
                update('tinIdFileName', fileName);
                update('tinIdMimeType', mimeType);
                update('tinIdDataUrl', dataUrl);
              }}
              onRemove={() => {
                update('tinIdFileName', '');
                update('tinIdMimeType', '');
                update('tinIdDataUrl', '');
              }}
              onPreview={setPreviewDoc}
            />
          </div>
        </div>
      </section>

      {/* 3. Address, Employment & Source of Funds */}
      <section className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-4">
        <SectionCardHeader
          step={3}
          title="Address, Employment & Source of Funds"
          description="Residential address, occupation, and primary source of reservation funds."
        />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kyc-perm-addr" className="text-sm font-medium text-on-surface">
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

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kyc-pres-addr" className="text-sm font-medium text-on-surface">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-occupation" className="text-sm font-medium text-on-surface">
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-employer" className="text-sm font-medium text-on-surface">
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

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kyc-employer-addr" className="text-sm font-medium text-on-surface">
            Employer or Business Address
          </Label>
          <Input
            id="kyc-employer-addr"
            value={kycState.employerAddress || ''}
            onChange={(e) => update('employerAddress', e.target.value)}
            className="h-10 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-income" className="text-sm font-medium text-on-surface">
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-funds" className="text-sm font-medium text-on-surface">
              Source of Funds
            </Label>
            <NativeSelect
              id="kyc-funds"
              value={kycState.sourceOfFunds || 'Salary'}
              onChange={(e) => update('sourceOfFunds', e.target.value)}
              className="h-10 text-sm"
            >
              {SOURCE_OF_FUNDS_OPTIONS.map((opt) => (
                <NativeSelectOption key={opt.value} value={opt.value}>
                  {opt.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>
      </section>

      {/* 4. Attorney-in-Fact (SPA) */}
      <section className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-4">
        <SectionCardHeader
          step={4}
          title="Attorney-in-Fact (SPA)"
          description="Optional — complete only if transacting through a Special Power of Attorney."
        />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kyc-rep-name" className="text-sm font-medium text-on-surface">
            Attorney-in-Fact Full Name
          </Label>
          <Input
            id="kyc-rep-name"
            value={kycState.representativeName || ''}
            onChange={(e) => update('representativeName', e.target.value)}
            placeholder="Optional — only if transacting via SPA"
            className="h-10 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-rep-phone" className="text-sm font-medium text-on-surface">
              Contact Number
            </Label>
            <PhoneNumberInput
              id="kyc-rep-phone"
              value={kycState.representativeContact || ''}
              onChange={(val) => update('representativeContact', val)}
              className="h-10 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-rep-email" className="text-sm font-medium text-on-surface">
              Email Address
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
      </section>

      {!hideSubmitButton && (
        <Button
          type="button"
          onClick={onSaveKyc}
          disabled={saving}
          className="w-full min-h-11"
        >
          <ShieldCheck data-icon="inline-start" />
          <span>
            {saving
              ? 'Submitting Reservation Application...'
              : 'Submit Reservation Application'}
          </span>
        </Button>
      )}

      {/* Full-Size ID Document Preview Modal */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      >
        <DialogContent className="w-11/12 max-w-2xl max-h-[90svh] flex flex-col bg-surface border border-outline">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-on-surface truncate">
              {previewDoc?.label || 'Uploaded Document'}
            </DialogTitle>
            {previewDoc?.fileName && (
              <DialogDescription className="text-xs text-on-surface-variant truncate">
                {previewDoc.fileName}
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-outline bg-background p-2">
            {previewDoc?.dataUrl &&
              (String(previewDoc.mimeType).startsWith('image/') ||
              String(previewDoc.dataUrl).startsWith('data:image/') ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.fileName || previewDoc.label}
                  className="w-full max-h-[65svh] object-contain mx-auto rounded-md"
                />
              ) : (
                <iframe
                  title={previewDoc.label || 'Document PDF preview'}
                  src={previewDoc.dataUrl}
                  className="w-full h-[65svh] rounded-md bg-surface"
                />
              ))}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewDoc(null)}
              className="min-h-11"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
