import React, { useState, useEffect } from 'react';
import { cn } from '@/utils/cn';
import { Input } from './input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

export const PHONE_COUNTRY_CODES = [
  { code: '+63', label: 'PH +63' },
  { code: '+1', label: 'US/CA +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+65', label: 'SG +65' },
  { code: '+81', label: 'JP +81' },
  { code: '+82', label: 'KR +82' },
  { code: '+852', label: 'HK +852' },
  { code: '+86', label: 'CN +86' },
  { code: '+61', label: 'AU +61' },
  { code: '+971', label: 'AE +971' },
  { code: '+49', label: 'DE +49' },
  { code: '+33', label: 'FR +33' },
];

const SORTED_CODES = [...PHONE_COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);

function sanitizeLocalDigits(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  return digits.slice(0, 10);
}

export function parsePhoneNumber(rawValue = '') {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) {
    return { countryCode: '+63', localNumber: '' };
  }
  const match = SORTED_CODES.find(
    (entry) =>
      trimmed === entry.code ||
      trimmed.startsWith(`${entry.code} `) ||
      trimmed.startsWith(entry.code)
  );
  if (match) {
    return {
      countryCode: match.code,
      localNumber: sanitizeLocalDigits(trimmed.slice(match.code.length)),
    };
  }
  return { countryCode: '+63', localNumber: sanitizeLocalDigits(trimmed) };
}

/**
 * PhoneNumberInput
 * Reusable contact number input with a consistent country code dropdown (defaulting to +63)
 * and strict 10-digit numeric local number enforcement.
 */
export function PhoneNumberInput({
  id,
  name,
  value = '',
  onChange,
  placeholder = '9170000000',
  required = false,
  disabled = false,
  autoComplete = 'tel-national',
  autoFocus = false,
  className,
  selectClassName,
  inputClassName,
  'aria-invalid': ariaInvalid,
}) {
  const parsed = parsePhoneNumber(value);
  const [selectedCode, setSelectedCode] = useState(parsed.countryCode);

  useEffect(() => {
    if (value) {
      setSelectedCode(parsePhoneNumber(value).countryCode);
    }
  }, [value]);

  const selectedLabel =
    PHONE_COUNTRY_CODES.find((entry) => entry.code === selectedCode)?.label || selectedCode;

  const handleCodeChange = (nextCode) => {
    if (!nextCode) return;
    setSelectedCode(nextCode);
    if (onChange) {
      onChange(parsed.localNumber ? `${nextCode} ${parsed.localNumber}` : '');
    }
  };

  const handleNumberChange = (e) => {
    const raw = e.target.value;
    if (!onChange) return;
    const trimmed = raw.trimStart();
    if (!trimmed) {
      onChange('');
      return;
    }
    const pastedMatch = SORTED_CODES.find((entry) => trimmed.startsWith(entry.code));
    if (pastedMatch) {
      const rest = sanitizeLocalDigits(trimmed.slice(pastedMatch.code.length));
      setSelectedCode(pastedMatch.code);
      onChange(rest ? `${pastedMatch.code} ${rest}` : '');
      return;
    }
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    onChange(digits ? `${selectedCode} ${digits}` : '');
  };

  return (
    <div className={cn('flex items-center gap-2 w-full', className)}>
      <Select value={selectedCode} onValueChange={handleCodeChange} disabled={disabled}>
        <SelectTrigger
          aria-label="Country calling code"
          aria-invalid={ariaInvalid}
          className={cn(
            'w-28 shrink-0 h-10 data-[size=default]:h-10 rounded-lg border border-outline-variant bg-surface px-3 text-sm font-medium text-on-surface',
            selectClassName
          )}
        >
          <SelectValue>{selectedLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent
          alignItemWithTrigger={false}
          className="bg-surface border border-outline-variant rounded-xl shadow-lg p-1"
        >
          {PHONE_COUNTRY_CODES.map((entry) => (
            <SelectItem key={entry.code} value={entry.code} className="rounded-lg text-sm">
              {entry.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        id={id}
        name={name}
        type="tel"
        inputMode="numeric"
        maxLength={10}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required={required}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        placeholder={placeholder}
        value={parsed.localNumber}
        onChange={handleNumberChange}
        className={cn('flex-1 min-w-0 tabular-nums', inputClassName)}
      />
    </div>
  );
}

export default PhoneNumberInput;
