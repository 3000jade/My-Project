import React, { useState, useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  calculateAmortization,
  getFinancingPreset,
  normalizeFinancingPlans,
} from '@/lib/amortization';

function formatPhp(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return '—';
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}

function PlanCalculatorBody({ plan, sellingPrice }) {
  const preset = getFinancingPreset(plan.type);
  const [downpaymentPercent, setDownpaymentPercent] = useState(plan.downpaymentPercent);
  const [termYears, setTermYears] = useState(plan.termYears);

  const isModified =
    downpaymentPercent !== plan.downpaymentPercent || termYears !== plan.termYears;

  const result = useMemo(
    () =>
      calculateAmortization({
        price: sellingPrice,
        downpaymentPercent,
        interestRate: plan.interestRate,
        termYears,
      }),
    [sellingPrice, downpaymentPercent, plan.interestRate, termYears]
  );

  const handleReset = () => {
    setDownpaymentPercent(plan.downpaymentPercent);
    setTermYears(plan.termYears);
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      {/* Highlighted Monthly Estimate */}
      <div className="rounded-xl bg-surface-variant border border-outline p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant block">
            Estimated Monthly Amortization
          </span>
          <span className="text-2xl font-bold text-primary tabular-nums">
            {result.monthlyAmortization > 0
              ? `${formatPhp(result.monthlyAmortization)} / mo`
              : 'Price on Request'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-surface border-outline text-on-surface">
            {plan.interestRate}% est. annual rate
          </Badge>
          {isModified && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="min-h-9 rounded-lg border-outline bg-surface text-on-surface cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Buyer-Adjustable Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 rounded-xl border border-outline bg-surface p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-on-surface">Downpayment</span>
            <span className="font-semibold text-primary tabular-nums">
              {downpaymentPercent}% ({formatPhp(result.downpaymentAmount)})
            </span>
          </div>
          <Slider
            value={[downpaymentPercent]}
            min={0}
            max={80}
            step={5}
            aria-label={`Downpayment percentage for ${plan.label}`}
            onValueChange={(val) => {
              const next = Array.isArray(val) ? val[0] : val;
              if (Number.isFinite(next)) setDownpaymentPercent(next);
            }}
          />
          <div className="flex items-center justify-between text-xs text-on-surface-variant tabular-nums">
            <span>0%</span>
            {plan.downpaymentTerm && <span>Downpayment: {plan.downpaymentTerm}</span>}
            <span>80%</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-on-surface">Loan Term</span>
            <span className="font-semibold text-primary tabular-nums">
              {termYears} {termYears === 1 ? 'Year' : 'Years'} ({result.months} {result.months === 1 ? 'month' : 'months'})
            </span>
          </div>
          <Slider
            value={[termYears]}
            min={1}
            max={preset.maxTermYears}
            step={1}
            aria-label={`Loan term in years for ${plan.label}`}
            onValueChange={(val) => {
              const next = Array.isArray(val) ? val[0] : val;
              if (Number.isFinite(next)) setTermYears(next);
            }}
          />
          <div className="flex items-center justify-between text-xs text-on-surface-variant tabular-nums">
            <span>1 year</span>
            <span>{preset.maxTermYears} years</span>
          </div>
        </div>
      </div>

      {/* Breakdown Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-outline bg-surface p-4">
          <span className="text-xs font-medium text-on-surface-variant block">
            Downpayment ({downpaymentPercent}%)
          </span>
          <span className="text-sm font-semibold text-on-surface tabular-nums">
            {formatPhp(result.downpaymentAmount)}
          </span>
        </div>
        <div className="rounded-lg border border-outline bg-surface p-4">
          <span className="text-xs font-medium text-on-surface-variant block">
            Loanable Amount
          </span>
          <span className="text-sm font-semibold text-on-surface tabular-nums">
            {formatPhp(result.loanableAmount)}
          </span>
        </div>
        <div className="rounded-lg border border-outline bg-surface p-4">
          <span className="text-xs font-medium text-on-surface-variant block">
            Est. Total Interest ({result.monthlyInterestRate}% / mo)
          </span>
          <span className="text-sm font-semibold text-on-surface tabular-nums">
            {result.totalInterest > 0 ? formatPhp(result.totalInterest) : '₱0'}
          </span>
        </div>
      </div>

      <p className="text-xs text-on-surface-variant">
        Figures are estimates for planning purposes only. Final rates and approval depend on the lender.
      </p>
    </div>
  );
}

function formatManualValue(value, fallback = '—') {
  if (value === null || value === undefined || String(value).trim() === '') return fallback;
  return String(value).trim();
}

function formatManualCurrency(value) {
  const raw = formatManualValue(value, '');
  if (!raw) return '—';
  if (/^[₱$]|PHP|%/i.test(raw)) return raw;
  const num = Number(raw.replace(/,/g, ''));
  if (Number.isFinite(num) && num > 0) {
    return `₱${Math.round(num).toLocaleString('en-PH')}`;
  }
  return raw;
}

export default function PropertyAmortizationPanel({
  financingPlans = [],
  sellingPrice = 0,
  activePlanType = null,
  onActivePlanChange,
}) {
  const plans = useMemo(() => normalizeFinancingPlans(financingPlans), [financingPlans]);
  const [internalTab, setInternalTab] = useState(null);
  const hasManualPlans = plans.some((p) => p.isManual);

  const planDefaults = useMemo(() => {
    const map = {};
    for (const plan of plans) {
      if (plan.isManual) continue;
      map[plan.type] = calculateAmortization({
        price: sellingPrice,
        downpaymentPercent: plan.downpaymentPercent,
        interestRate: plan.interestRate,
        termYears: plan.termYears,
      }).monthlyAmortization;
    }
    return map;
  }, [plans, sellingPrice]);

  if (plans.length === 0) return null;

  if (hasManualPlans) {
    return (
      <div className="flex flex-col gap-4" data-testid="public-manual-financing-list">
        {plans.map((plan, idx) => (
          <div
            key={plan.id || `public-plan-${idx}`}
            className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-base font-bold text-on-surface">{plan.label}</h4>
                {plan.downpaymentTerm && (
                  <Badge variant="outline" className="text-xs">
                    DP Term: {plan.downpaymentTerm}
                  </Badge>
                )}
              </div>
              <div className="text-right">
                <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant block">
                  Monthly Amortization
                </span>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {formatManualCurrency(plan.monthlyAmortization)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="rounded-lg border border-outline bg-background p-3">
                <span className="text-xs text-on-surface-variant block">Downpayment</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {formatManualCurrency(plan.downpaymentAmount)}
                </span>
              </div>
              <div className="rounded-lg border border-outline bg-background p-3">
                <span className="text-xs text-on-surface-variant block">Loanable Amount</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {formatManualCurrency(plan.loanableAmount)}
                </span>
              </div>
              <div className="rounded-lg border border-outline bg-background p-3">
                <span className="text-xs text-on-surface-variant block">Interest Rate</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {formatManualValue(plan.interestRate)}
                </span>
              </div>
              <div className="rounded-lg border border-outline bg-background p-3">
                <span className="text-xs text-on-surface-variant block">Loan Term</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {plan.termYears !== '' && plan.termYears !== null && plan.termYears !== undefined
                    ? /^\d+$/.test(String(plan.termYears).trim())
                      ? `${plan.termYears} yrs`
                      : String(plan.termYears)
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (Number(sellingPrice) <= 0) {
    return null;
  }

  const validTypes = new Set(plans.map((p) => p.type));
  const resolvedTab =
    (activePlanType && validTypes.has(activePlanType) ? activePlanType : null) ||
    (internalTab && validTypes.has(internalTab) ? internalTab : null) ||
    plans[0].type;

  const handleTabChange = (nextType) => {
    setInternalTab(nextType);
    onActivePlanChange?.(nextType);
  };

  return (
    <div className="flex flex-col gap-4" data-testid="property-amortization-panel">
      {plans.length === 1 ? (
        <PlanCalculatorBody
          key={`${plans[0].type}-${plans[0].downpaymentPercent}-${plans[0].termYears}-${plans[0].interestRate}`}
          plan={plans[0]}
          sellingPrice={sellingPrice}
        />
      ) : (
        <Tabs value={resolvedTab} onValueChange={handleTabChange} className="w-full">
          <TabsList className="w-full sm:w-auto flex flex-wrap h-auto gap-1">
            {plans.map((plan) => {
              const monthly = planDefaults[plan.type];
              return (
                <TabsTrigger key={plan.type} value={plan.type} className="min-h-9 gap-2">
                  <span>{plan.label}</span>
                  {monthly > 0 && (
                    <span className="text-xs font-normal text-on-surface-variant tabular-nums">
                      · {formatPhp(monthly)}/mo
                    </span>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {plans.map((plan) => (
            <TabsContent key={plan.type} value={plan.type}>
              <PlanCalculatorBody
                key={`${plan.type}-${plan.downpaymentPercent}-${plan.termYears}-${plan.interestRate}`}
                plan={plan}
                sellingPrice={sellingPrice}
              />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
