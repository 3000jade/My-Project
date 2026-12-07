import React from 'react';
import { Award, Building2, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * AgentCredentialDrawer
 * Slide-out sheet for inspecting Agent PRC and DHSUD accreditation at medium scale.
 */
export default function AgentCredentialDrawer({ isOpen, onClose, agent }) {
  if (!agent) return null;

  const hasPrc = Boolean(agent.prc_license_no);
  const hasDhsud = Boolean(agent.dhsud_accreditation_no);
  const displayName = agent.fullName || agent.full_name || 'Agent';

  return (
    <Sheet open={isOpen} onOpenChange={(open) => { if (!open) onClose?.(); }}>
      <SheetContent className="w-full sm:max-w-md flex flex-col justify-between p-0">
        <div className="flex flex-col flex-1 overflow-y-auto">
          <SheetHeader className="p-6 border-b border-outline">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-teal-50 text-primary flex items-center justify-center shrink-0">
                <Award className="size-5" />
              </div>
              <div className="flex flex-col">
                <SheetTitle className="text-base font-semibold text-on-surface">
                  Professional Accreditation
                </SheetTitle>
                <SheetDescription className="text-sm">
                  Regulatory compliance review
                </SheetDescription>
              </div>
            </div>

            <div className="mt-4 p-3 bg-background border border-outline rounded-xl flex items-center gap-3">
              <div className="size-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm shrink-0">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-on-surface truncate">{displayName}</p>
                <p className="text-xs text-on-surface-variant truncate">{agent.email}</p>
              </div>
              <Badge variant="outline" className="bg-teal-50 text-primary border-teal-200 capitalize">
                {agent.role || 'Agent'}
              </Badge>
            </div>
          </SheetHeader>

          <div className="p-6 flex flex-col gap-4">
            <Card className="border-outline bg-surface shadow-xs">
              <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold text-on-surface flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary" />
                  <span>PRC Real Estate License</span>
                </CardTitle>
                {hasPrc ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                    Registered
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                    Unregistered
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                {hasPrc ? (
                  <div className="flex flex-col gap-2 text-sm">
                    <div className="flex justify-between py-1 border-b border-outline">
                      <span className="text-on-surface-variant">License Number</span>
                      <span className="font-mono font-semibold text-primary tabular-nums">
                        {agent.prc_license_no}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-on-surface-variant">Validity Date</span>
                      <span className="font-medium text-on-surface">
                        {agent.prc_validity || 'Valid (On File)'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <Alert className="bg-amber-50 border-amber-200 text-amber-800">
                    <AlertCircle className="size-4 text-amber-700" />
                    <AlertDescription className="text-sm text-amber-800">
                      This practitioner has not submitted a verified PRC License number. Public
                      listing creation is restricted.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            <Card className="border-outline bg-surface shadow-xs">
              <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold text-on-surface flex items-center gap-2">
                  <Building2 className="size-4 text-primary" />
                  <span>DHSUD Accreditation</span>
                </CardTitle>
                {hasDhsud ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                    Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200">
                    Not Registered
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                {hasDhsud ? (
                  <div className="flex flex-col gap-2 text-sm">
                    <div className="flex justify-between py-1 border-b border-outline">
                      <span className="text-on-surface-variant">Registration No</span>
                      <span className="font-mono font-semibold text-on-surface tabular-nums">
                        {agent.dhsud_accreditation_no}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-on-surface-variant">Accreditation Validity</span>
                      <span className="font-medium text-on-surface">
                        {agent.dhsud_validity || 'Active'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-on-surface-variant">
                    No DHSUD accreditation documents currently attached.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="p-4 border-t border-outline bg-background flex items-center justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close Drawer
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
