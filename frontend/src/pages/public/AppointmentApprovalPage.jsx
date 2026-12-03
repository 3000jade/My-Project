import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { appointmentService } from '@/services/appointmentService';

export default function AppointmentApprovalPage() {
  const { token } = useParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    appointmentService
      .getApprovalByToken(token)
      .then((found) => {
        if (!active) return;
        setRecord(found);
        setApproved(Boolean(found?.approved));
      })
      .catch(() => {
        if (active) setRecord(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleApprove = async (e) => {
    e.preventDefault();
    if (!record || submitting) return;
    if (record.is_new_client) {
      if (password.length < 8) {
        setError('Please choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }
    setError('');
    setSubmitting(true);
    try {
      const updated = await appointmentService.verifyApprovalOtp({ token: record.token });
      setRecord((prev) => ({ ...(prev || {}), ...updated, approved: true }));
      setApproved(true);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to confirm viewing.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="w-full max-w-md border-outline bg-surface">
          <CardContent className="p-6 text-sm text-on-surface-variant text-center">
            Loading appointment approval details...
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="w-full max-w-md border-outline bg-surface">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldAlert className="size-5 text-destructive" />
              Approval Link Not Found
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-on-surface-variant">
              This mock approval link has expired or does not exist in this browser session.
            </p>
            <Button asChild>
              <Link to="/login">Go to Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const apt = record.appointment;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="w-full max-w-lg border-outline bg-surface">
        <CardHeader className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="outline"
              className={
                approved
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }
            >
              {approved ? 'Confirmed' : 'Pending Your Approval'}
            </Badge>
            <span className="text-xs text-on-surface-variant">Human Shelter Realty</span>
          </div>
          <CardTitle className="text-xl">
            {approved
              ? 'Your Viewing Is Confirmed'
              : record.is_new_client
                ? 'Approve Your Viewing & Activate Account'
                : 'Approve Your Property Viewing'}
          </CardTitle>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {/* Appointment Summary */}
          <div className="rounded-lg border border-outline bg-surface-variant/40 p-4 flex flex-col gap-2.5 text-sm">
            <div className="flex items-start gap-2.5">
              <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-on-surface">{apt.property_title}</div>
                {apt.location && (
                  <div className="text-xs text-on-surface-variant">{apt.location}</div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2.5 text-on-surface">
              <Calendar className="size-4 text-primary shrink-0" />
              <span className="tabular-nums">{apt.appointment_date}</span>
              <Clock className="size-4 text-primary shrink-0 ml-2" />
              <span className="tabular-nums">{apt.appointment_time} (Manila)</span>
            </div>
            <div className="flex items-center gap-2.5 text-on-surface-variant text-xs">
              <UserCheck className="size-4 text-primary shrink-0" />
              <span>
                Agent: <strong className="text-on-surface">{apt.agent_name}</strong> · Client:{' '}
                <strong className="text-on-surface">{apt.client_name}</strong>
              </span>
            </div>
          </div>

          {approved ? (
            <div className="flex flex-col gap-4">
              <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                <CheckCircle2 className="size-4 text-emerald-600" />
                <AlertDescription>
                  Thank you, <strong>{apt.client_name}</strong>! Your appointment is now confirmed
                  {record.is_new_client ? ' and your client account is active.' : '.'}
                </AlertDescription>
              </Alert>
              <Button asChild className="w-full">
                <Link to="/login">Sign In to Client Portal</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleApprove} className="flex flex-col gap-4">
              {record.is_new_client && (
                <div className="flex flex-col gap-3 rounded-lg border border-outline p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-on-surface">
                    <Lock className="size-4 text-primary" />
                    Set Your Client Account Password
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="approve-password">New Password</Label>
                    <Input
                      id="approve-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="approve-password-confirm">Confirm Password</Label>
                    <Input
                      id="approve-password-confirm"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      required
                    />
                  </div>
                </div>
              )}

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" className="w-full">
                <CheckCircle2 className="size-4 mr-1.5" />
                {record.is_new_client
                  ? 'Approve Viewing & Activate Account'
                  : 'Approve Viewing'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
