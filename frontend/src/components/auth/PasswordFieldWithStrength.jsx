import React, { useState } from 'react';
import { Eye, EyeOff, Check, Circle, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from '@/components/ui/input-group';
import { cn } from '@/utils/cn';

const UPPERCASE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijkmnopqrstuvwxyz';
const NUMBER_CHARS = '23456789';
const SYMBOL_CHARS = '!@#$%^&*_-+=';
const ALL_CHARS = `${UPPERCASE_CHARS}${LOWERCASE_CHARS}${NUMBER_CHARS}${SYMBOL_CHARS}`;

function pickChar(pool) {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

export function generateStrongPassword(length = 14) {
  const required = [
    pickChar(UPPERCASE_CHARS),
    pickChar(LOWERCASE_CHARS),
    pickChar(NUMBER_CHARS),
    pickChar(SYMBOL_CHARS),
  ];

  const remaining = [];
  for (let i = required.length; i < length; i += 1) {
    remaining.push(pickChar(ALL_CHARS));
  }

  const combined = [...required, ...remaining];
  for (let i = combined.length - 1; i > 0; i -= 1) {
    const j =
      typeof window !== 'undefined' && window.crypto?.getRandomValues
        ? window.crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
        : Math.floor(Math.random() * (i + 1));
    const temp = combined[i];
    combined[i] = combined[j];
    combined[j] = temp;
  }

  return combined.join('');
}

export function getPasswordConditions(password = '') {
  return [
    { key: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { key: 'upper', label: '1 uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { key: 'lower', label: '1 lowercase letter (a-z)', met: /[a-z]/.test(password) },
    {
      key: 'numSym',
      label: '1 number & 1 symbol',
      met: /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password),
    },
  ];
}

export default function PasswordFieldWithStrength({
  id = 'temp-password',
  label = 'Temporary Password (Optional)',
  value = '',
  onChange,
  placeholder = 'Leave blank to auto-generate',
}) {
  const [showPassword, setShowPassword] = useState(false);

  const conditions = getPasswordConditions(value);
  const metCount = conditions.filter((c) => c.met).length;

  const strengthMeta =
    metCount === 4
      ? { label: 'Strong', barColor: 'bg-emerald-600', textColor: 'text-emerald-700', widthClass: 'w-full' }
      : metCount >= 2
        ? { label: 'Fair', barColor: 'bg-amber-500', textColor: 'text-amber-700', widthClass: 'w-2/3' }
        : { label: 'Weak', barColor: 'bg-red-500', textColor: 'text-red-600', widthClass: 'w-1/3' };

  const handleGenerate = () => {
    const nextPassword = generateStrongPassword(14);
    setShowPassword(true);
    onChange(nextPassword);
  };

  return (
    <Field>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleGenerate}
          className="h-8 px-2.5 text-xs gap-1.5"
        >
          <Sparkles className="size-3.5 text-primary" />
          <span>Generate</span>
        </Button>
      </div>

      <InputGroup>
        <InputGroupInput
          id={id}
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            size="icon-sm"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      {value.length > 0 ? (
        <div className="rounded-lg border border-outline bg-background p-3 flex flex-col gap-2.5 mt-1">
          <div className="flex items-center justify-between gap-3">
            <div className="h-1.5 flex-1 rounded-full bg-surface-variant overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  strengthMeta.barColor,
                  strengthMeta.widthClass
                )}
              />
            </div>
            <span className={cn('text-xs font-semibold shrink-0', strengthMeta.textColor)}>
              {strengthMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {conditions.map((cond) => (
              <div
                key={cond.key}
                className={cn(
                  'flex items-center gap-1.5 text-xs',
                  cond.met ? 'text-emerald-700 font-medium' : 'text-on-surface-variant'
                )}
              >
                {cond.met ? (
                  <Check className="size-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="size-3.5 text-outline-variant shrink-0" />
                )}
                <span>{cond.label}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <FieldDescription>
          Leave blank to auto-generate a secure password, or click Generate to preview one.
        </FieldDescription>
      )}
    </Field>
  );
}
