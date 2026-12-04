import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';

const PRIMARY_BUTTON_CLASS =
  'w-full h-14 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold text-base normal-case tracking-normal gap-2';

const INPUT_CLASS =
  'h-14 px-4 rounded-lg border-outline bg-surface text-base text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20';

const INPUT_ERROR_CLASS =
  'border-red-600 focus-visible:border-red-600 focus-visible:ring-2 focus-visible:ring-red-600/20';

export default function RegisterPhoneStep({ phone, hasError = false, onChangePhone, onSubmit }) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup className="gap-4">
        <Field className="gap-2" data-invalid={hasError}>
          <FieldLabel htmlFor="reg-phone" className="text-base font-medium text-on-surface">
            Phone number
          </FieldLabel>
          <PhoneNumberInput
            id="reg-phone"
            autoComplete="tel"
            autoFocus
            aria-invalid={hasError}
            value={phone}
            onChange={onChangePhone}
            placeholder="917 000 0000"
            inputClassName={`${INPUT_CLASS} ${hasError ? INPUT_ERROR_CLASS : ''}`}
            selectClassName={`w-32 h-14 data-[size=default]:h-14 px-4 rounded-lg border-outline bg-surface text-base font-medium text-on-surface shadow-none ${hasError ? INPUT_ERROR_CLASS : ''}`}
            required
          />
        </Field>
      </FieldGroup>

      <Button type="submit" className={PRIMARY_BUTTON_CLASS}>
        <span>Continue</span>
        <ArrowRight className="size-5" />
      </Button>
    </form>
  );
}
