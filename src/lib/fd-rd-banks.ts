export type DepositType = "FD" | "RD";
export type CompoundingFrequency = "quarterly" | "monthly" | "yearly";

export interface BankRateSlab {
  minMonths: number;
  maxMonths: number;
  fdRate: number; // % p.a. regular
  rdRate: number; // % p.a. regular
}

export interface BankSpecialScheme {
  id: string;
  name: string;
  days: number;
  fdRate: number;
}

export interface TopBankInfo {
  id: string;
  name: string;
  shortName: string;
  type: "Public Bank" | "Private Bank" | "NBFC" | "Govt Scheme";
  badgeColor: string;
  seniorBonus: number; // extra % p.a. for senior citizens
  defaultCompounding: CompoundingFrequency;
  slabs: BankRateSlab[];
  schemes?: BankSpecialScheme[];
  highlightRate: number; // best regular rate for quick display
}

export const TOP_BANKS: TopBankInfo[] = [
  {
    id: "sbi",
    name: "State Bank of India (SBI)",
    shortName: "SBI",
    type: "Public Bank",
    badgeColor: "#1D4ED8",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.25,
    schemes: [
      { id: "sbi-400", name: "Amrit Kalash (400 Days)", days: 400, fdRate: 7.1 },
      { id: "sbi-444", name: "Amrit Vrishti (444 Days)", days: 444, fdRate: 7.25 },
    ],
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.5, rdRate: 5.5 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 23, fdRate: 6.8, rdRate: 6.8 },
      { minMonths: 24, maxMonths: 35, fdRate: 7.0, rdRate: 7.0 },
      { minMonths: 36, maxMonths: 59, fdRate: 6.75, rdRate: 6.75 },
      { minMonths: 60, maxMonths: 120, fdRate: 6.5, rdRate: 6.5 },
    ],
  },
  {
    id: "hdfc",
    name: "HDFC Bank",
    shortName: "HDFC",
    type: "Private Bank",
    badgeColor: "#004C8F",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.25,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.75, rdRate: 5.75 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 17, fdRate: 6.6, rdRate: 6.6 },
      { minMonths: 18, maxMonths: 35, fdRate: 7.25, rdRate: 7.1 },
      { minMonths: 36, maxMonths: 59, fdRate: 7.0, rdRate: 7.0 },
      { minMonths: 60, maxMonths: 120, fdRate: 7.0, rdRate: 7.0 },
    ],
  },
  {
    id: "icici",
    name: "ICICI Bank",
    shortName: "ICICI",
    type: "Private Bank",
    badgeColor: "#B45309",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.25,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.75, rdRate: 5.75 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 17, fdRate: 6.7, rdRate: 6.7 },
      { minMonths: 18, maxMonths: 24, fdRate: 7.25, rdRate: 7.2 },
      { minMonths: 25, maxMonths: 59, fdRate: 7.0, rdRate: 7.0 },
      { minMonths: 60, maxMonths: 120, fdRate: 7.0, rdRate: 7.0 },
    ],
  },
  {
    id: "axis",
    name: "Axis Bank",
    shortName: "Axis",
    type: "Private Bank",
    badgeColor: "#9F1239",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.25,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.75, rdRate: 5.75 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 14, fdRate: 6.7, rdRate: 6.7 },
      { minMonths: 15, maxMonths: 35, fdRate: 7.25, rdRate: 7.1 },
      { minMonths: 36, maxMonths: 120, fdRate: 7.0, rdRate: 7.0 },
    ],
  },
  {
    id: "kotak",
    name: "Kotak Mahindra Bank",
    shortName: "Kotak",
    type: "Private Bank",
    badgeColor: "#DC2626",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.3,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.75, rdRate: 5.75 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 14, fdRate: 7.1, rdRate: 7.0 },
      { minMonths: 15, maxMonths: 24, fdRate: 7.3, rdRate: 7.15 },
      { minMonths: 25, maxMonths: 59, fdRate: 7.0, rdRate: 6.85 },
      { minMonths: 60, maxMonths: 120, fdRate: 6.2, rdRate: 6.2 },
    ],
  },
  {
    id: "idfc",
    name: "IDFC FIRST Bank",
    shortName: "IDFC FIRST",
    type: "Private Bank",
    badgeColor: "#7C2D12",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.75,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 6.0, rdRate: 6.0 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.75, rdRate: 6.75 },
      { minMonths: 12, maxMonths: 17, fdRate: 7.25, rdRate: 7.25 },
      { minMonths: 18, maxMonths: 24, fdRate: 7.75, rdRate: 7.5 },
      { minMonths: 25, maxMonths: 59, fdRate: 7.25, rdRate: 7.25 },
      { minMonths: 60, maxMonths: 120, fdRate: 7.0, rdRate: 7.0 },
    ],
  },
  {
    id: "indusind",
    name: "IndusInd Bank",
    shortName: "IndusInd",
    type: "Private Bank",
    badgeColor: "#991B1B",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.75,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 6.0, rdRate: 6.0 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.75, rdRate: 6.75 },
      { minMonths: 12, maxMonths: 17, fdRate: 7.5, rdRate: 7.5 },
      { minMonths: 18, maxMonths: 35, fdRate: 7.75, rdRate: 7.75 },
      { minMonths: 36, maxMonths: 120, fdRate: 7.25, rdRate: 7.25 },
    ],
  },
  {
    id: "yes",
    name: "Yes Bank",
    shortName: "Yes Bank",
    type: "Private Bank",
    badgeColor: "#0369A1",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.75,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 6.0, rdRate: 6.0 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.5, rdRate: 6.5 },
      { minMonths: 12, maxMonths: 17, fdRate: 7.25, rdRate: 7.25 },
      { minMonths: 18, maxMonths: 35, fdRate: 7.75, rdRate: 7.5 },
      { minMonths: 36, maxMonths: 120, fdRate: 7.25, rdRate: 7.25 },
    ],
  },
  {
    id: "pnb",
    name: "Punjab National Bank (PNB)",
    shortName: "PNB",
    type: "Public Bank",
    badgeColor: "#9A3412",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.25,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.5, rdRate: 5.5 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 14, fdRate: 6.8, rdRate: 6.75 },
      { minMonths: 15, maxMonths: 24, fdRate: 7.25, rdRate: 7.0 },
      { minMonths: 25, maxMonths: 120, fdRate: 6.5, rdRate: 6.5 },
    ],
  },
  {
    id: "bob",
    name: "Bank of Baroda (BoB)",
    shortName: "BoB",
    type: "Public Bank",
    badgeColor: "#EA580C",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.15,
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 5.6, rdRate: 5.6 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.25, rdRate: 6.25 },
      { minMonths: 12, maxMonths: 17, fdRate: 6.85, rdRate: 6.85 },
      { minMonths: 18, maxMonths: 35, fdRate: 7.15, rdRate: 7.05 },
      { minMonths: 36, maxMonths: 120, fdRate: 6.5, rdRate: 6.5 },
    ],
  },
  {
    id: "kvb",
    name: "Karur Vysya Bank (KVB)",
    shortName: "KVB",
    type: "Private Bank",
    badgeColor: "#047857",
    seniorBonus: 0.5,
    defaultCompounding: "quarterly",
    highlightRate: 7.5,
    schemes: [
      { id: "kvb-samriddhi-400", name: "Samriddhi (400 Days)", days: 400, fdRate: 7.5 },
    ],
    slabs: [
      { minMonths: 1, maxMonths: 6, fdRate: 6.0, rdRate: 6.0 },
      { minMonths: 7, maxMonths: 11, fdRate: 6.5, rdRate: 6.5 },
      { minMonths: 12, maxMonths: 17, fdRate: 7.0, rdRate: 7.0 },
      { minMonths: 18, maxMonths: 35, fdRate: 7.25, rdRate: 7.1 },
      { minMonths: 36, maxMonths: 120, fdRate: 6.75, rdRate: 6.75 },
    ],
  },
  {
    id: "bajaj",
    name: "Bajaj Finance",
    shortName: "Bajaj Fin",
    type: "NBFC",
    badgeColor: "#0284C7",
    seniorBonus: 0.25,
    defaultCompounding: "yearly",
    highlightRate: 7.85,
    slabs: [
      { minMonths: 12, maxMonths: 17, fdRate: 7.4, rdRate: 7.4 },
      { minMonths: 18, maxMonths: 35, fdRate: 7.85, rdRate: 7.65 },
      { minMonths: 36, maxMonths: 60, fdRate: 7.65, rdRate: 7.5 },
    ],
  },
  {
    id: "indiapost",
    name: "India Post (Post Office)",
    shortName: "India Post",
    type: "Govt Scheme",
    badgeColor: "#B91C1C",
    seniorBonus: 0.0,
    defaultCompounding: "quarterly",
    highlightRate: 7.5,
    slabs: [
      { minMonths: 12, maxMonths: 23, fdRate: 6.9, rdRate: 6.7 },
      { minMonths: 24, maxMonths: 35, fdRate: 7.0, rdRate: 6.7 },
      { minMonths: 36, maxMonths: 59, fdRate: 7.1, rdRate: 6.7 },
      { minMonths: 60, maxMonths: 120, fdRate: 7.5, rdRate: 6.7 },
    ],
  },
];

export const TENURE_PRESETS = [
  { label: "6M", months: 6 },
  { label: "1Y", months: 12 },
  { label: "18M", months: 18 },
  { label: "2Y", months: 24 },
  { label: "3Y", months: 36 },
  { label: "5Y", months: 60 },
];

export function findBankByName(name?: string): TopBankInfo | undefined {
  if (!name) return undefined;
  const q = name.trim().toLowerCase();
  return TOP_BANKS.find(
    (b) =>
      b.name.toLowerCase() === q ||
      b.shortName.toLowerCase() === q ||
      b.id === q ||
      b.name.toLowerCase().includes(q)
  );
}

export function getBankInterestRate(
  bankName: string,
  depositType: DepositType,
  tenureMonths: number,
  isSeniorCitizen = false
): number {
  const bank = findBankByName(bankName);
  if (!bank) return depositType === "FD" ? 7.0 : 6.75;

  const clampedMonths = Math.max(1, Math.round(tenureMonths || 12));
  const slab =
    bank.slabs.find((s) => clampedMonths >= s.minMonths && clampedMonths <= s.maxMonths) ||
    bank.slabs[bank.slabs.length - 1];

  const baseRate = depositType === "FD" ? slab.fdRate : slab.rdRate;
  return Number((baseRate + (isSeniorCitizen ? bank.seniorBonus : 0)).toFixed(2));
}

function getCompoundingPeriodsPerYear(comp: CompoundingFrequency): number {
  if (comp === "monthly") return 12;
  if (comp === "yearly") return 1;
  return 4;
}

export function addDaysToDateStr(startDateStr: string, days: number): string {
  const base = startDateStr ? new Date(`${startDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return "";
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addMonthsToDateStr(startDateStr: string, months: number): string {
  const base = startDateStr ? new Date(`${startDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return "";
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export interface FdRdCalculation {
  depositType: DepositType;
  principalOrMonthly: number;
  totalPrincipalMaturity: number;
  depositedSoFar: number;
  accruedValue: number;
  accruedInterest: number;
  maturityValue: number;
  maturityInterest: number;
  effectiveYieldPct: number;
  maturityDate: string;
  elapsedMonths: number;
  progressPct: number;
}

export function calculateFdRdReturns(params: {
  depositType: DepositType;
  amount: number; // Lump sum principal for FD; monthly installment for RD
  annualRatePct: number;
  tenureMonths: number;
  tenureDays?: number;
  startDate?: string;
  compounding?: CompoundingFrequency;
  customMaturity?: number;
}): FdRdCalculation {
  const {
    depositType,
    amount,
    annualRatePct,
    tenureMonths,
    tenureDays,
    startDate,
    compounding = "quarterly",
    customMaturity,
  } = params;

  const safeAmount = Math.max(0, Number(amount) || 0);
  const hasDays = depositType === "FD" && Number(tenureDays) > 0;
  const safeDays = hasDays ? Math.max(1, Math.round(Number(tenureDays))) : 0;
  const safeMonths = Math.max(1, Math.round(Number(tenureMonths) || 12));
  const r = Math.max(0, Number(annualRatePct) || 0) / 100;
  const n = getCompoundingPeriodsPerYear(compounding);

  if (!startDate) {
    const tTotal = hasDays ? safeDays / 365 : safeMonths / 12;
    const isSimple = hasDays ? safeDays <= 180 : safeMonths <= 6;
    const totalPrincipalMaturity = depositType === "FD" ? safeAmount : safeAmount * safeMonths;
    let maturityValue = 0;
    if (depositType === "FD") {
      // Indian banks pay simple interest for FDs <= 6 months / 180 days, quarterly/periodic compound for longer
      maturityValue = isSimple
        ? safeAmount * (1 + r * tTotal)
        : safeAmount * Math.pow(1 + r / n, n * tTotal);
    } else {
      for (let k = 1; k <= safeMonths; k++) {
        maturityValue += safeAmount * Math.pow(1 + r / n, n * ((safeMonths - k + 1) / 12));
      }
    }
    const roundedMaturity =
      customMaturity && customMaturity > 0 ? customMaturity : Math.ceil(maturityValue);
    const maturityInterest = Math.max(0, roundedMaturity - totalPrincipalMaturity);
    const effectiveYieldPct =
      totalPrincipalMaturity > 0
        ? Number(((maturityInterest / totalPrincipalMaturity) * 100).toFixed(2))
        : 0;
    return {
      depositType,
      principalOrMonthly: safeAmount,
      totalPrincipalMaturity: Number(totalPrincipalMaturity.toFixed(2)),
      depositedSoFar: depositType === "FD" ? safeAmount : safeAmount,
      accruedValue: depositType === "FD" ? safeAmount : safeAmount,
      accruedInterest: 0,
      maturityValue: roundedMaturity,
      maturityInterest,
      effectiveYieldPct,
      maturityDate: "",
      elapsedMonths: 0,
      progressPct: 0,
    };
  }

  const start = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startStr = `${validStart.getFullYear()}-${String(validStart.getMonth() + 1).padStart(2, "0")}-${String(
    validStart.getDate()
  ).padStart(2, "0")}`;
  const maturityDate = hasDays
    ? addDaysToDateStr(startStr, safeDays)
    : addMonthsToDateStr(startStr, safeMonths);

  const elapsedMs = Math.max(0, today.getTime() - validStart.getTime());
  const elapsedDays = elapsedMs / (1000 * 60 * 60 * 24);
  const totalDays = hasDays ? Math.max(1, safeDays) : Math.max(1, (safeMonths / 12) * 365);
  const clampedElapsedDays = Math.min(totalDays, elapsedDays);

  const rawElapsedMonths =
    (today.getFullYear() - validStart.getFullYear()) * 12 +
    (today.getMonth() - validStart.getMonth()) +
    (today.getDate() >= validStart.getDate() ? 1 : 0);
  const elapsedMonths = Math.max(0, Math.min(safeMonths, rawElapsedMonths));
  const progressPct = Math.min(100, Math.max(0, Number(((clampedElapsedDays / totalDays) * 100).toFixed(1))));

  if (depositType === "FD") {
    const tTotal = hasDays ? safeDays / 365 : safeMonths / 12;
    const tElapsed = clampedElapsedDays / 365;
    const isSimple = hasDays ? safeDays <= 180 : safeMonths <= 6;
    // Indian banks pay simple interest for FDs <= 6 months / 180 days
    const maturityValue = isSimple
      ? safeAmount * (1 + r * tTotal)
      : safeAmount * Math.pow(1 + r / n, n * tTotal);
    const accruedValue = isSimple
      ? safeAmount * (1 + r * tElapsed)
      : safeAmount * Math.pow(1 + r / n, n * tElapsed);
    const roundedMaturity =
      customMaturity && customMaturity > 0 ? customMaturity : Math.ceil(maturityValue);
    const maturityInterest = Math.max(0, roundedMaturity - safeAmount);
    const accruedInterest = Math.max(0, accruedValue - safeAmount);
    const effectiveYieldPct =
      safeAmount > 0 ? Number(((maturityInterest / safeAmount) * 100).toFixed(2)) : 0;

    return {
      depositType: "FD",
      principalOrMonthly: safeAmount,
      totalPrincipalMaturity: safeAmount,
      depositedSoFar: safeAmount,
      accruedValue: Number(accruedValue.toFixed(2)),
      accruedInterest: Number(accruedInterest.toFixed(2)),
      maturityValue: roundedMaturity,
      maturityInterest,
      effectiveYieldPct,
      maturityDate,
      elapsedMonths,
      progressPct,
    };
  }

  // RD: Each monthly installment k (1..N) compounds for (N - k + 1) months
  let maturityValue = 0;
  for (let k = 1; k <= safeMonths; k++) {
    const monthsLeft = safeMonths - k + 1;
    maturityValue += safeAmount * Math.pow(1 + r / n, n * (monthsLeft / 12));
  }
  const totalPrincipalMaturity = safeAmount * safeMonths;
  const roundedMaturity =
    customMaturity && customMaturity > 0 ? customMaturity : Math.ceil(maturityValue);
  const maturityInterest = Math.max(0, roundedMaturity - totalPrincipalMaturity);

  // Accrued to date: installments paid so far (minimum 1 if started today or earlier)
  const paidInstallments = validStart <= today ? Math.max(1, elapsedMonths) : 0;
  const depositedSoFar = safeAmount * paidInstallments;
  let accruedValue = 0;
  for (let k = 1; k <= paidInstallments; k++) {
    const monthsInvested = Math.max(0, paidInstallments - k + 1);
    accruedValue += safeAmount * Math.pow(1 + r / n, n * (monthsInvested / 12));
  }
  const accruedInterest = Math.max(0, accruedValue - depositedSoFar);
  const effectiveYieldPct =
    totalPrincipalMaturity > 0
      ? Number(((maturityInterest / totalPrincipalMaturity) * 100).toFixed(2))
      : 0;

  return {
    depositType: "RD",
    principalOrMonthly: safeAmount,
    totalPrincipalMaturity: Number(totalPrincipalMaturity.toFixed(2)),
    depositedSoFar: Number(depositedSoFar.toFixed(2)),
    accruedValue: Number(accruedValue.toFixed(2)),
    accruedInterest: Number(accruedInterest.toFixed(2)),
    maturityValue: roundedMaturity,
    maturityInterest,
    effectiveYieldPct,
    maturityDate,
    elapsedMonths: paidInstallments,
    progressPct,
  };
}

export interface FdRdMeta {
  depositType: DepositType;
  rate: number;
  tenureMonths: number;
  tenureDays?: number;
  schemeName?: string;
  isSenior: boolean;
  compounding: CompoundingFrequency;
  customMaturity?: number;
}

export function encodeFdRdMeta(meta: FdRdMeta): string {
  const t = meta.depositType === "RD" ? "rd" : "fd";
  let base = `${t}|rate=${meta.rate}|tenure=${meta.tenureMonths}|senior=${meta.isSenior ? 1 : 0}|comp=${meta.compounding}`;
  if (meta.tenureDays && meta.tenureDays > 0) {
    base += `|days=${Math.round(meta.tenureDays)}`;
  }
  if (meta.schemeName && meta.schemeName.trim()) {
    base += `|scheme=${meta.schemeName.trim().replace(/[|=]/g, "")}`;
  }
  return meta.customMaturity && meta.customMaturity > 0
    ? `${base}|maturity=${meta.customMaturity}`
    : base;
}

export function parseFdRdMeta(
  sipStatus?: string,
  fallbackIsSip?: boolean
): FdRdMeta {
  const defaultType: DepositType = fallbackIsSip ? "RD" : "FD";
  if (!sipStatus || !sipStatus.includes("rate=")) {
    return {
      depositType: defaultType,
      rate: 7.0,
      tenureMonths: 12,
      isSenior: false,
      compounding: "quarterly",
    };
  }
  const parts = sipStatus.split("|");
  const depositType: DepositType =
    parts[0]?.toLowerCase() === "rd" ? "RD" : parts[0]?.toLowerCase() === "fd" ? "FD" : defaultType;
  let rate = 7.0;
  let tenureMonths = 12;
  let tenureDays: number | undefined;
  let schemeName: string | undefined;
  let isSenior = false;
  let compounding: CompoundingFrequency = "quarterly";
  let customMaturity: number | undefined;

  for (const p of parts.slice(1)) {
    const [k, v] = p.split("=");
    if (k === "rate" && Number.isFinite(Number(v))) rate = Number(v);
    if (k === "tenure" && Number.isFinite(Number(v))) tenureMonths = Math.max(1, Number(v));
    if (k === "days" && Number.isFinite(Number(v)) && Number(v) > 0) tenureDays = Math.round(Number(v));
    if (k === "scheme" && v) schemeName = v;
    if (k === "senior") isSenior = v === "1" || v === "true";
    if (k === "comp" && (v === "quarterly" || v === "monthly" || v === "yearly")) {
      compounding = v;
    }
    if (k === "maturity" && Number.isFinite(Number(v)) && Number(v) > 0) {
      customMaturity = Number(v);
    }
  }

  return { depositType, rate, tenureMonths, tenureDays, schemeName, isSenior, compounding, customMaturity };
}
