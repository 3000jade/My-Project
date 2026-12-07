import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Copy, Check, KeyRound } from 'lucide-react';
import DashboardModal from '../dashboard/DashboardModal';
import { Spinner } from '../ui';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from '../ui/input-group';
import { Field, FieldGroup, FieldLabel, FieldDescription } from '../ui/field';
import { Alert, AlertDescription } from '../ui/alert';
import apiClient from '../../services/apiClient';

function generateStrongPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const nums = '23456789';
  const syms = '!@#$%^&*';
  const all = upper + lower + nums + syms;
  const pick = (str) => str[Math.floor(Math.random() * str.length)];
  const chars = [pick(upper), pick(lower), pick(nums), pick(syms)];
  for (let i = 0; i < 8; i += 1) {
    chars.push(pick(all));
  }
  return chars.sort(() => Math.random() - 0.5).join('');
}

export default function EditSalesAdminCredentialsModal({
  isOpen,
  user,
  onClose,
  onSaved,
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && user) {
      setFullName(user.full_name || user.fullName || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
      setPassword('');
      setShowPassword(false);
      setCopied(false);
      setError('');
    }
  }, [isOpen, user]);

  const handleCopy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanPassword = password.trim();

    if (cleanName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (
      cleanPassword &&
      (cleanPassword.length < 8 ||
        !/[A-Z]/.test(cleanPassword) ||
        !/[a-z]/.test(cleanPassword) ||
        !/[0-9]/.test(cleanPassword) ||
        !/[^A-Za-z0-9]/.test(cleanPassword))
    ) {
      setError(
        'New password must be at least 8 characters and include uppercase, lowercase, number, and symbol.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.patch(`/admin/users/${user.id}/credentials`, {
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password: cleanPassword,
      });
      if (onSaved) {
        onSaved(res?.data || { id: user.id, full_name: cleanName, email: cleanEmail });
      }
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.error || err.message || 'Unable to update Sales Admin credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardModal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Sales Admin Credentials"
      subtitle="Update login email, contact details, or set a new password."
      actions={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting} className="h-10">
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-sales-admin-credentials-form"
            disabled={submitting}
            className="h-10 bg-primary hover:bg-primary-hover text-white"
          >
            {submitting ? <Spinner className="size-4 mr-2" /> : <KeyRound className="size-4 mr-2" />}
            <span>Save Credentials</span>
          </Button>
        </div>
      }
    >
      <form
        id="edit-sales-admin-credentials-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="sa-cred-name">Full Name *</FieldLabel>
            <Input
              id="sa-cred-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Camille Mendoza"
              className="h-10 bg-surface border-outline"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="sa-cred-email">Login Email *</FieldLabel>
            <Input
              id="sa-cred-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sales.admin@company.com"
              className="h-10 bg-surface border-outline"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="sa-cred-phone">Phone Number</FieldLabel>
            <Input
              id="sa-cred-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+63 917 000 0000"
              className="h-10 bg-surface border-outline"
            />
          </Field>

          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="sa-cred-password">New Password (Optional)</FieldLabel>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPassword(generateStrongPassword());
                  setShowPassword(true);
                }}
                className="h-8 px-2 text-xs text-primary"
              >
                Generate Strong Password
              </Button>
            </div>
            <InputGroup className="h-10 bg-surface border-outline">
              <InputGroupInput
                id="sa-cred-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep current password"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </InputGroupButton>
                {password && (
                  <InputGroupButton
                    type="button"
                    onClick={handleCopy}
                    aria-label="Copy new password"
                  >
                    {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                  </InputGroupButton>
                )}
              </InputGroupAddon>
            </InputGroup>
            <FieldDescription>
              Only fill this if you want to reset their password (8+ chars, uppercase and lowercase letters, number, symbol).
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </DashboardModal>
  );
}
