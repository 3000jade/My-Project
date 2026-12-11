import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  Landmark,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Separator } from '@/components/ui/separator';
import { TRANSACTION_REFUND_POLICY } from '@/data/legalDocuments';
import CmsMediaField from './CmsMediaField';

export const PAYMENT_SETTINGS_SLUG = 'payment-settings';

export const DEFAULT_PAYMENT_SETTINGS = {
  defaultReservationFee: 50000,
  channels: [
    {
      id: 'bank-bdo',
      type: 'bank',
      provider: 'BDO Unibank',
      accountName: 'Human Shelter Realty Corp.',
      accountNumber: '0012-3456-7890',
      qrImageUrl: '',
      active: true,
    },
    {
      id: 'ewallet-gcash',
      type: 'ewallet',
      provider: 'GCash',
      accountName: 'Human Shelter Realty Corp.',
      accountNumber: '0917-000-0000',
      qrImageUrl: '',
      active: true,
    },
  ],
  terms: {
    title: TRANSACTION_REFUND_POLICY.title,
    lastUpdated: TRANSACTION_REFUND_POLICY.lastUpdated,
    noticeTitle: TRANSACTION_REFUND_POLICY.noticeTitle,
    noticeBody: TRANSACTION_REFUND_POLICY.noticeBody,
    sections: TRANSACTION_REFUND_POLICY.sections.map((s) => ({
      id: s.id,
      title: s.title,
      body: [
        ...(Array.isArray(s.paragraphs) ? s.paragraphs : []),
        ...(Array.isArray(s.bullets) ? s.bullets.map((b) => `• ${b}`) : []),
      ].join('\n'),
    })),
  },
};

export function normalizePaymentSettings(cmsItem) {
  const payload = cmsItem?.payload || {};
  const channels =
    Array.isArray(payload.channels) && payload.channels.length > 0
      ? payload.channels.map((ch, idx) => ({
          id: ch?.id || `channel-${idx + 1}`,
          type: ch?.type === 'ewallet' ? 'ewallet' : 'bank',
          provider: String(ch?.provider || '').trim(),
          accountName: String(ch?.accountName || '').trim(),
          accountNumber: String(ch?.accountNumber || '').trim(),
          qrImageUrl: String(ch?.qrImageUrl || '').trim(),
          active: ch?.active !== false,
        }))
      : DEFAULT_PAYMENT_SETTINGS.channels;

  const rawTerms = payload.terms || {};
  const sections =
    Array.isArray(rawTerms.sections) && rawTerms.sections.length > 0
      ? rawTerms.sections.map((s, idx) => ({
          id: s?.id || `clause-${idx + 1}`,
          title: String(s?.title || '').trim(),
          body: String(s?.body || '').trim(),
        }))
      : DEFAULT_PAYMENT_SETTINGS.terms.sections;

  const rawDefaultFee = Number(payload.defaultReservationFee);
  const defaultReservationFee =
    Number.isFinite(rawDefaultFee) && rawDefaultFee > 0
      ? rawDefaultFee
      : DEFAULT_PAYMENT_SETTINGS.defaultReservationFee;

  return {
    defaultReservationFee,
    channels,
    terms: {
      title: String(rawTerms.title || DEFAULT_PAYMENT_SETTINGS.terms.title),
      lastUpdated: String(rawTerms.lastUpdated || DEFAULT_PAYMENT_SETTINGS.terms.lastUpdated),
      noticeTitle: String(rawTerms.noticeTitle || DEFAULT_PAYMENT_SETTINGS.terms.noticeTitle),
      noticeBody: String(rawTerms.noticeBody || DEFAULT_PAYMENT_SETTINGS.terms.noticeBody),
      sections,
    },
  };
}

export default function PaymentsCmsEditor({
  contents = [],
  onSavePageSection,
  savingKey = '',
}) {
  const existingItem = contents.find(
    (item) => item.content_type === 'page' && item.slug === PAYMENT_SETTINGS_SLUG
  );

  const [form, setForm] = useState(() => normalizePaymentSettings(existingItem));

  useEffect(() => {
    setForm(normalizePaymentSettings(existingItem));
  }, [existingItem]);

  const isSaving = savingKey === PAYMENT_SETTINGS_SLUG;

  const updateChannel = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      channels: prev.channels.map((ch, i) => (i === idx ? { ...ch, [field]: value } : ch)),
    }));
  };

  const addChannel = (type = 'bank') => {
    setForm((prev) => ({
      ...prev,
      channels: [
        ...prev.channels,
        {
          id: `${type}-${Date.now()}`,
          type,
          provider: '',
          accountName: 'Human Shelter Realty Corp.',
          accountNumber: '',
          qrImageUrl: '',
          active: true,
        },
      ],
    }));
  };

  const removeChannel = (idx) => {
    setForm((prev) => ({
      ...prev,
      channels: prev.channels.filter((_, i) => i !== idx),
    }));
  };

  const updateTermsField = (field, value) => {
    setForm((prev) => ({
      ...prev,
      terms: { ...prev.terms, [field]: value },
    }));
  };

  const updateSection = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      terms: {
        ...prev.terms,
        sections: prev.terms.sections.map((s, i) => (i === idx ? { ...s, [field]: value } : s)),
      },
    }));
  };

  const addSection = () => {
    setForm((prev) => ({
      ...prev,
      terms: {
        ...prev.terms,
        sections: [
          ...prev.terms.sections,
          {
            id: `clause-${Date.now()}`,
            title: '',
            body: '',
          },
        ],
      },
    }));
  };

  const removeSection = (idx) => {
    setForm((prev) => ({
      ...prev,
      terms: {
        ...prev.terms,
        sections: prev.terms.sections.filter((_, i) => i !== idx),
      },
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSavePageSection?.(PAYMENT_SETTINGS_SLUG, {
      title: 'Payment Channels & Terms',
      payload: {
        defaultReservationFee:
          Number(form.defaultReservationFee) > 0
            ? Number(form.defaultReservationFee)
            : DEFAULT_PAYMENT_SETTINGS.defaultReservationFee,
        channels: form.channels,
        terms: {
          ...form.terms,
          lastUpdated: new Date().toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          }),
        },
      },
    });
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-6">
      {/* 1. Official Banking & E-Wallet Accounts */}
      <Card className="bg-surface border border-outline shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-4">
          <div className="flex items-start gap-2.5">
            <div className="size-9 rounded-lg bg-teal-100 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <CreditCard className="size-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-on-surface">
                Official Banking &amp; E-Wallet Accounts
              </CardTitle>
              <CardDescription className="text-xs text-on-surface-variant">
                Displayed to clients on their Transactions page and Reservation Invoices.
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addChannel('bank')}
              className="min-h-10 gap-1.5 text-xs"
            >
              <Landmark className="size-3.5 text-primary" aria-hidden="true" />
              <span>Add Bank</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addChannel('ewallet')}
              className="min-h-10 gap-1.5 text-xs"
            >
              <Wallet className="size-3.5 text-primary" aria-hidden="true" />
              <span>Add E-Wallet</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-5 flex flex-col gap-4">
          <div className="rounded-xl border border-primary/25 bg-teal-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <Label htmlFor="default-reservation-fee" className="text-sm font-semibold text-on-surface">
                Default Reservation Fee (PHP)
              </Label>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Used automatically on client transactions and invoices when a Broker has not set a custom fee.
              </p>
            </div>
            <Input
              id="default-reservation-fee"
              type="number"
              min="1"
              step="any"
              value={form.defaultReservationFee ?? ''}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, defaultReservationFee: e.target.value }))
              }
              placeholder="50000"
              className="h-10 w-full sm:w-44 text-sm font-semibold bg-surface tabular-nums shrink-0"
            />
          </div>

          {form.channels.length === 0 ? (
            <p className="text-sm text-on-surface-variant py-6 text-center">
              No payment accounts configured yet. Add a bank or e-wallet account above.
            </p>
          ) : (
            form.channels.map((ch, idx) => (
              <div
                key={ch.id}
                className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    {ch.type === 'ewallet' ? (
                      <Wallet className="size-4 text-primary" aria-hidden="true" />
                    ) : (
                      <Landmark className="size-4 text-primary" aria-hidden="true" />
                    )}
                    <span className="text-sm font-semibold text-on-surface">
                      {ch.provider || (ch.type === 'ewallet' ? 'New E-Wallet' : 'New Bank Account')}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        id={`channel-active-${ch.id}`}
                        checked={ch.active}
                        onCheckedChange={(checked) => updateChannel(idx, 'active', checked)}
                      />
                      <Label htmlFor={`channel-active-${ch.id}`} className="text-xs text-on-surface-variant">
                        {ch.active ? 'Visible to clients' : 'Hidden'}
                      </Label>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove payment account"
                      onClick={() => removeChannel(idx)}
                      className="size-9 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`ch-type-${ch.id}`} className="text-xs font-medium">
                      Channel Type
                    </Label>
                    <NativeSelect
                      id={`ch-type-${ch.id}`}
                      value={ch.type}
                      onChange={(e) => updateChannel(idx, 'type', e.target.value)}
                      className="h-10 text-sm bg-surface"
                    >
                      <NativeSelectOption value="bank">Bank Transfer</NativeSelectOption>
                      <NativeSelectOption value="ewallet">E-Wallet</NativeSelectOption>
                    </NativeSelect>
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`ch-provider-${ch.id}`} className="text-xs font-medium">
                      {ch.type === 'ewallet' ? 'E-Wallet Provider' : 'Bank Name'}
                    </Label>
                    <Input
                      id={`ch-provider-${ch.id}`}
                      value={ch.provider}
                      onChange={(e) => updateChannel(idx, 'provider', e.target.value)}
                      placeholder={ch.type === 'ewallet' ? 'e.g. GCash, Maya' : 'e.g. BDO, BPI'}
                      className="h-10 text-sm bg-surface"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`ch-acc-name-${ch.id}`} className="text-xs font-medium">
                      Account Name
                    </Label>
                    <Input
                      id={`ch-acc-name-${ch.id}`}
                      value={ch.accountName}
                      onChange={(e) => updateChannel(idx, 'accountName', e.target.value)}
                      placeholder="Human Shelter Realty Corp."
                      className="h-10 text-sm bg-surface"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`ch-acc-num-${ch.id}`} className="text-xs font-medium">
                      {ch.type === 'ewallet' ? 'Mobile Number' : 'Account Number'}
                    </Label>
                    <Input
                      id={`ch-acc-num-${ch.id}`}
                      value={ch.accountNumber}
                      onChange={(e) => updateChannel(idx, 'accountNumber', e.target.value)}
                      placeholder={ch.type === 'ewallet' ? '0917-000-0000' : '0012-3456-7890'}
                      className="h-10 text-sm bg-surface tabular-nums"
                    />
                  </div>
                </div>

                <CmsMediaField
                  label="QR Code Image (Optional)"
                  value={ch.qrImageUrl}
                  onChange={(url) => updateChannel(idx, 'qrImageUrl', url)}
                  placeholder="Upload or paste QR code image URL..."
                />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 2. Payment Terms & Conditions */}
      <Card className="bg-surface border border-outline shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-4">
          <div className="flex items-start gap-2.5">
            <div className="size-9 rounded-lg bg-teal-100 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-on-surface">
                Payment Terms &amp; Conditions
              </CardTitle>
              <CardDescription className="text-xs text-on-surface-variant">
                Clients must agree to these terms before unlocking Invoice &amp; Receipt upload.
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addSection}
            className="min-h-10 gap-1.5 text-xs shrink-0"
          >
            <Plus className="size-3.5 text-primary" aria-hidden="true" />
            <span>Add Clause</span>
          </Button>
        </CardHeader>

        <CardContent className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="terms-title" className="text-xs font-medium">
                Policy Title
              </Label>
              <Input
                id="terms-title"
                value={form.terms.title}
                onChange={(e) => updateTermsField('title', e.target.value)}
                className="h-10 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="terms-notice-title" className="text-xs font-medium">
                Key Notice Heading
              </Label>
              <Input
                id="terms-notice-title"
                value={form.terms.noticeTitle}
                onChange={(e) => updateTermsField('noticeTitle', e.target.value)}
                className="h-10 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="terms-notice-body" className="text-xs font-medium">
              Key Notice Summary
            </Label>
            <Textarea
              id="terms-notice-body"
              rows={2}
              value={form.terms.noticeBody}
              onChange={(e) => updateTermsField('noticeBody', e.target.value)}
              className="text-sm resize-none"
            />
          </div>

          <Separator />

          <div className="flex flex-col gap-3">
            {form.terms.sections.map((section, idx) => (
              <div
                key={section.id}
                className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant tabular-nums">
                    Clause {String(idx + 1).padStart(2, '0')}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove clause"
                    onClick={() => removeSection(idx)}
                    className="size-8 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>

                <div className="flex flex-col gap-1">
                  <Label htmlFor={`clause-title-${section.id}`} className="text-xs font-medium">
                    Section Heading
                  </Label>
                  <Input
                    id={`clause-title-${section.id}`}
                    value={section.title}
                    onChange={(e) => updateSection(idx, 'title', e.target.value)}
                    placeholder="e.g. Reservation Fee Verification"
                    className="h-10 text-sm bg-surface"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <Label htmlFor={`clause-body-${section.id}`} className="text-xs font-medium">
                    Clause Text (one paragraph or bullet per line)
                  </Label>
                  <Textarea
                    id={`clause-body-${section.id}`}
                    rows={3}
                    value={section.body}
                    onChange={(e) => updateSection(idx, 'body', e.target.value)}
                    className="text-sm bg-surface resize-y"
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving} className="min-h-11 px-6 gap-2">
          {isSaving ? (
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          <span>Save &amp; Publish Payment Settings</span>
        </Button>
      </div>
    </form>
  );
}
