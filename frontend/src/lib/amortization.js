export const FINANCING_PLAN_PRESETS = [
  {
    type: 'bank',
    label: 'Bank Financing',
    defaultDownpaymentPercent: 20,
    defaultInterestRate: 7.5,
    defaultTermYears: 15,
    maxTermYears: 25,
  },
  {
    type: 'pagibig',
    label: 'Pag-IBIG',
    defaultDownpaymentPercent: 10,
    defaultInterestRate: 6.25,
    defaultTermYears: 20,
    maxTermYears: 30,
  },
  {
    type: 'inhouse',
    label: 'In-House',
    defaultDownpaymentPercent: 20,
    defaultInterestRate: 12,
    defaultTermYears: 10,
    maxTermYears: 15,
  },
];

export const DOWNPAYMENT_TERM_OPTIONS = [
  'Spot Cash',
  '6 Months',
  '12 Months',
  '18 Months',
  '24 Months',
  '36 Months',
];

export function parseNumericAmount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }
  const parsed = Number(String(value ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function getFinancingPreset(type) {
  return FINANCING_PLAN_PRESETS.find((preset) => preset.type === type) || FINANCING_PLAN_PRESETS[0];
}

export function createDefaultFinancingPlan(type) {
  const preset = getFinancingPreset(type);
  return {
    id: `${preset.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: preset.type,
    label: preset.label,
    downpaymentPercent: preset.defaultDownpaymentPercent,
    downpaymentAmount: '',
    downpaymentTerm: '',
    loanableAmount: '',
    interestRate: preset.defaultInterestRate,
    termYears: preset.defaultTermYears,
    monthlyAmortization: '',
    isManual: true,
  };
}

export function createManualFinancingRow(overrides = {}) {
  return {
    id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'custom',
    label: '',
    downpaymentAmount: '',
    downpaymentTerm: '',
    loanableAmount: '',
    interestRate: '',
    termYears: '',
    monthlyAmortization: '',
    isManual: true,
    ...overrides,
  };
}

export function normalizeFinancingPlans(rawPlans) {
  if (!Array.isArray(rawPlans)) return [];
  const normalized = [];
  rawPlans.forEach((plan, idx) => {
    if (!plan || typeof plan !== 'object') return;
    const isManual =
      Boolean(plan.isManual) ||
      plan.downpaymentAmount !== undefined ||
      plan.loanableAmount !== undefined ||
      plan.monthlyAmortization !== undefined;

    if (isManual) {
      normalized.push({
        id: String(plan.id || `${plan.type || 'plan'}-${idx}`),
        type: plan.type || 'custom',
        label: String(plan.label || '').trim() || `Financing Option ${idx + 1}`,
        downpaymentAmount: plan.downpaymentAmount ?? '',
        downpaymentPercent: plan.downpaymentPercent ?? '',
        downpaymentTerm: typeof plan.downpaymentTerm === 'string' ? plan.downpaymentTerm : '',
        loanableAmount: plan.loanableAmount ?? '',
        interestRate: plan.interestRate ?? '',
        termYears: plan.termYears ?? '',
        monthlyAmortization: plan.monthlyAmortization ?? '',
        isManual: true,
      });
      return;
    }

    if (!plan.type) return;
    const preset = getFinancingPreset(plan.type);
    const dp = Number(plan.downpaymentPercent);
    const rate = Number(plan.interestRate);
    const years = Number(plan.termYears);
    normalized.push({
      id: String(plan.id || `${preset.type}-${idx}`),
      type: preset.type,
      label: plan.label || preset.label,
      downpaymentPercent: Number.isFinite(dp) ? Math.min(100, Math.max(0, dp)) : preset.defaultDownpaymentPercent,
      downpaymentTerm: typeof plan.downpaymentTerm === 'string' ? plan.downpaymentTerm : '',
      interestRate: Number.isFinite(rate) && rate >= 0 ? rate : preset.defaultInterestRate,
      termYears: Number.isFinite(years) && years > 0 ? Math.min(preset.maxTermYears, Math.round(years)) : preset.defaultTermYears,
      isManual: false,
    });
  });
  return normalized;
}

export function calculateAmortization({
  price,
  downpaymentPercent = 20,
  interestRate = 7.5,
  termYears = 15,
}) {
  const sellingPrice = parseNumericAmount(price);
  const dpNum = Number(downpaymentPercent);
  const safeDp = Number.isFinite(dpNum) ? Math.min(100, Math.max(0, dpNum)) : 0;
  const rateNum = Number(interestRate);
  const safeRate = Number.isFinite(rateNum) && rateNum >= 0 ? rateNum : 0;
  const yearsNum = Number(termYears);
  const safeYears = Number.isFinite(yearsNum) && yearsNum > 0 ? yearsNum : 0;
  const months = Math.round(safeYears * 12);

  if (sellingPrice <= 0) {
    return {
      sellingPrice: 0,
      downpaymentPercent: safeDp,
      downpaymentAmount: 0,
      loanableAmount: 0,
      interestRate: safeRate,
      monthlyInterestRate: 0,
      termYears: safeYears,
      months,
      monthlyAmortization: 0,
      totalInterest: 0,
    };
  }

  const downpaymentAmount = Math.round(sellingPrice * (safeDp / 100));
  const loanableAmount = Math.max(0, Math.round(sellingPrice - downpaymentAmount));

  if (loanableAmount <= 0 || months <= 0) {
    return {
      sellingPrice,
      downpaymentPercent: safeDp,
      downpaymentAmount,
      loanableAmount,
      interestRate: safeRate,
      monthlyInterestRate: 0,
      termYears: safeYears,
      months,
      monthlyAmortization: 0,
      totalInterest: 0,
    };
  }

  if (safeRate === 0) {
    return {
      sellingPrice,
      downpaymentPercent: safeDp,
      downpaymentAmount,
      loanableAmount,
      interestRate: 0,
      monthlyInterestRate: 0,
      termYears: safeYears,
      months,
      monthlyAmortization: Math.round(loanableAmount / months),
      totalInterest: 0,
    };
  }

  const monthlyRate = safeRate / 100 / 12;
  const factor = Math.pow(1 + monthlyRate, months);
  const exactMonthly = (loanableAmount * monthlyRate * factor) / (factor - 1);
  const monthlyAmortization = Math.round(exactMonthly);
  const totalInterest = Math.max(0, Math.round(exactMonthly * months - loanableAmount));
  const monthlyInterestRate = Math.round((safeRate / 12) * 100) / 100;

  return {
    sellingPrice,
    downpaymentPercent: safeDp,
    downpaymentAmount,
    loanableAmount,
    interestRate: safeRate,
    monthlyInterestRate,
    termYears: safeYears,
    months,
    monthlyAmortization,
    totalInterest,
  };
}
