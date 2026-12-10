import React from 'react';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel } from '@/components/ui/field';

export function composeFullName({ firstName = '', secondName = '', middleName = '', lastName = '' }) {
  return [firstName, secondName, middleName, lastName]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ');
}

export default function SplitNameFields({ values, onChange, idPrefix = 'user' }) {
  const handleFieldChange = (field) => (e) => {
    onChange({
      ...values,
      [field]: e.target.value,
    });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-first-name`}>First Name *</FieldLabel>
        <Input
          id={`${idPrefix}-first-name`}
          type="text"
          autoComplete="off"
          required
          placeholder="e.g. Maria"
          value={values.firstName || ''}
          onChange={handleFieldChange('firstName')}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-second-name`}>Second Name (Optional)</FieldLabel>
        <Input
          id={`${idPrefix}-second-name`}
          type="text"
          autoComplete="off"
          placeholder="e.g. Clara"
          value={values.secondName || ''}
          onChange={handleFieldChange('secondName')}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-middle-name`}>Middle Name (Optional)</FieldLabel>
        <Input
          id={`${idPrefix}-middle-name`}
          type="text"
          autoComplete="off"
          placeholder="e.g. Reyes"
          value={values.middleName || ''}
          onChange={handleFieldChange('middleName')}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-last-name`}>Last Name *</FieldLabel>
        <Input
          id={`${idPrefix}-last-name`}
          type="text"
          autoComplete="off"
          required
          placeholder="e.g. Santos"
          value={values.lastName || ''}
          onChange={handleFieldChange('lastName')}
        />
      </Field>
    </div>
  );
}
