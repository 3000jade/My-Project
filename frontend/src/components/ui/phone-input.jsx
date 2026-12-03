import React, { useState, useEffect } from 'react';
import { cn } from '@/utils/cn';
import { Input } from './input';
import { NativeSelect, NativeSelectOption } from './native-select';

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
      localNumber: trimmed.slice(match.code.length).trim(),
    };
  }
  return { countryCode: '+63', localNumber: trimmed };
}

/**
 * PhoneNumberInput
 * Reusable contact number input with a separate country code dropdown (defaulting to +63).
 */
export function PhoneNumberInput({
  id,
  name,
  value = '',
  onChange,
  placeholder = '917 000 0000',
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

  const handleCodeChange = (e) => {
    const nextCode = e.target.value;
    setSelectedCode(nextCode);
    if (onChange) {
      onChange(parsed.localNumber ? `${nextCode} ${parsed.localNumber}` : '');
    }
  };

  const handleNumberChange = (e) => {
    const raw = e.target.value;
    if (!onChange) return;
    const cleaned = raw.trimStart();
    if (!cleaned) {
      onChange('');
      return;
    }
    const pastedMatch = SORTED_CODES.find((entry) => cleaned.startsWith(entry.code));
    if (pastedMatch) {
      const rest = cleaned.slice(pastedMatch.code.length).trimStart();
      setSelectedCode(pastedMatch.code);
      onChange(rest ? `${pastedMatch.code} ${rest}` : '');
      return;
    }
    onChange(`${selectedCode} ${cleaned}`);
  };

  return (
    <div className={cn('flex items-center gap-2 w-full', className)}>
      <NativeSelect
        aria-label="Country calling code"
        disabled={disabled}
        value={selectedCode}
        onChange={handleCodeChange}
        className={cn('w-28 shrink-0', selectClassName)}
      >
        {PHONE_COUNTRY_CODES.map((entry) => (
          <NativeSelectOption key={entry.code} value={entry.code}>
            {entry.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Input
        id={id}
        name={name}
        type="tel"
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required={required}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        placeholder={placeholder}
        value={parsed.localNumber}
        onChange={handleNumberChange}
        className={cn('flex-1 min-w-0', inputClassName)}
      />
    </div>
  );
}

export default PhoneNumberInput;
