// Token Radar v2 ("radar-3"): empirically fitted valuation, token-odds, bootstrap stability,
// 758-protocol accounting ledger, and costed farm economics — Node 22 standard library only.
//
// No protocol name is ever hardcoded in scoring or farm derivation. Every coefficient is fitted
// at runtime from the sealed DefiLlama snapshot, validated out-of-sample (5-fold random CV and
// walk-forward by listed_at), and exported so the static dashboard recomputes every row in-page.

export const MODEL_VERSION = 'radar-3';

/** Explicit, auditable assumptions stated on the dashboard cover and in README.md. */
export const ASSUMPTIONS = {
  farmer_share: 0.05,
  farmer_tvl_divisor: 2000,
  farmer_min: 500,
  farmer_max: 100_000,
  hourly_rate_usd: 15,
  odds_horizon_months: 12,
  bootstrap_resamples: 200,
  growth_floor: -60,
  growth_cap: 120,
  top_cat_min_count: 25,
  early_cap: 158,
} as const;

/**
 * Small documented table of typical per-transaction gas fees (USD) by primary chain.
 * Explicitly labeled "typical" in code and UI — not live RPC quotes.
 */
export const TYPICAL_GAS_USD: Record<string, { usd: number; tier: 'High (L1)' | 'Mid' | 'Low (L2 / fast L1)' }> = {
  Ethereum: { usd: 4.50, tier: 'High (L1)' },
  Bitcoin: { usd: 3.00, tier: 'High (L1)' },
  Tron: { usd: 0.75, tier: 'Mid' },
  Binance: { usd: 0.30, tier: 'Mid' },
  Avalanche: { usd: 0.25, tier: 'Mid' },
  Arbitrum: { usd: 0.10, tier: 'Low (L2 / fast L1)' },
  Optimism: { usd: 0.08, tier: 'Low (L2 / fast L1)' },
  'Hyperliquid L1': { usd: 0.08, tier: 'Low (L2 / fast L1)' },
  'zkSync Era': { usd: 0.08, tier: 'Low (L2 / fast L1)' },
  Starknet: { usd: 0.08, tier: 'Low (L2 / fast L1)' },
  Berachain: { usd: 0.08, tier: 'Low (L2 / fast L1)' },
  Base: { usd: 0.06, tier: 'Low (L2 / fast L1)' },
  Polygon: { usd: 0.06, tier: 'Low (L2 / fast L1)' },
  Mantle: { usd: 0.06, tier: 'Low (L2 / fast L1)' },
  Ink: { usd: 0.06, tier: 'Low (L2 / fast L1)' },
  Solana: { usd: 0.05, tier: 'Low (L2 / fast L1)' },
  Monad: { usd: 0.05, tier: 'Low (L2 / fast L1)' },
  Sui: { usd: 0.04, tier: 'Low (L2 / fast L1)' },
  Aptos: { usd: 0.04, tier: 'Low (L2 / fast L1)' },
  Flare: { usd: 0.04, tier: 'Low (L2 / fast L1)' },
  Stellar: { usd: 0.02, tier: 'Low (L2 / fast L1)' },
};

export const DEFAULT_TYPICAL_GAS = { usd: 0.30, tier: 'Mid (default)' as const };

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface CandidateTest {
  term: string;
  label: string;
  cv_miss: number;
  cv_mae: number;
  wf_miss: number;
  wf_mae: number;
  passed_cv: boolean;
  passed_wf: boolean;
  kept: boolean;
  reason: string;
}

export interface SizeCurveFit {
  n_comps: number;
  n_dated_comps: number;
  excluded_zero_mcap: number;
  excluded_negative_mcap: number;
  a: number;
  b: number;
  kept_terms: string[];
  kept_betas: number[];
  median_age_comps: number;
  cv_miss: number;
  cv_mae: number;
  wf_miss: number;
  wf_mae: number;
  wf_train_n: number;
  wf_test_n: number;
  wf_cutoff_date: string;
  starter_baseline_miss: number;
  starter_baseline_mae: number;
  candidates: CandidateTest[];
  note: string;
}

export interface OddsModelFit {
  n_total: number;
  n_positive: number;
  n_negative: number;
  base_rate: number;
  base_rate_brier: number;
  median_age_days: number;
  top_categories: string[];
  feature_names: string[];
  means: number[];
  stds: number[];
  intercept: number;
  weights: number[];
  l2: number;
  cv_auc: number;
  cv_brier: number;
  wf_auc: number;
  wf_brier: number;
  wf_train_n: number;
  wf_test_n: number;
  wf_cutoff_date: string;
  wf_test_base_rate: number;
}

export interface FarmStep {
  title: string;
  text: string;
  txs: number;
  gas_usd: number;
  minutes: number;
  cost_label: string;
  time_label: string;
}

export type Verdict = 'FARM' | 'MARGINAL' | 'WAIT';

export interface FarmEconomics {
  chain: string;
  gas_per_tx_usd: number;
  gas_tier: string;
  capital_usd: number;
  hold_days: number;
  touches: number;
  total_txs: number;
  gas_total_usd: number;
  active_minutes: number;
  active_hours: number;
  time_cost_usd: number;
  estimated_farmers: number;
  expected_gross_usd: number;
  net_usd: number;
  net_per_hour_usd: number;
  verdict: Verdict;
  steps: FarmStep[];
}

export type Cohort = 'watchlist' | 'off_watchlist_above_floor' | 'early_below_floor';

export interface BoardRow {
  rank: number;
  rank_p10: number;
  rank_p90: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'records-no-token';
  cohort: Cohort;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    fitted_value_usd: number;
    token_odds: number;
    expected_value_usd: number;
    log10_tvl: number;
    age_days: number | null;
    change_7d: number | null;
    chains_count: number;
    category: string | null;
    rank_p10: number;
    rank_p90: number;
  };
  farm: {
    verdict: Verdict;
    capital_usd: number;
    hold_days: number;
    gas_per_tx_usd: number;
    gas_tier: string;
    gas_total_usd: number;
    active_hours: number;
    time_cost_usd: number;
    estimated_farmers: number;
    expected_gross_usd: number;
    net_usd: number;
    net_per_hour_usd: number;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  rank_p10: number;
  rank_p90: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  cohort: Cohort;
  fitted_value_usd: number;
  token_odds: number;
  expected_value_usd: number;
  implied_value_usd: number;
  verdict: Verdict;
  net_per_hour_usd: number;
  net_usd: number;
  gas_total_usd: number;
  active_hours: number;
  expected_gross_usd: number;
  estimated_farmers: number;
  capital_usd: number;
  hold_days: number;
  step_count: number;
}

export interface LiveRow {
  slug: string;
  name: string;
  symbol: string | null;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  fitted_value_usd: number;
  ratio_actual_to_fit: number;
}

export interface LedgerBucket {
  lane: 'ranked' | 'has_token' | 'set_aside';
  key: string;
  label: string;
  count: number;
  detail: string;
}

export interface LedgerEntry {
  slug: string;
  name: string;
  category: string | null;
  chain: string;
  tvl_usd: number;
  mcap_usd: number | null;
  symbol: string | null;
  lane: 'ranked' | 'has_token' | 'set_aside';
  key: string;
  reason: string;
  rank: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  total_protocols: number;
  watchlist_size: number;
  watchlist_slugs: string[];
  board_size: number;
  early_size: number;
  off_wl_above_floor_size: number;
  below_floor_size: number;
  live_token_total: number;
  live_positive_mcap: number;
  set_aside_size: number;
  verdict_counts: Record<Verdict, number>;
  assumptions: typeof ASSUMPTIONS;
  typical_gas: typeof TYPICAL_GAS_USD;
  default_gas: typeof DEFAULT_TYPICAL_GAS;
  model: {
    size_curve: SizeCurveFit;
    odds: OddsModelFit;
  };
  comps_scatter: Array<[number, number, string, string]>; // [log10_tvl, log10_mcap, slug, name]
  rows: RadarRow[];
  live: LiveRow[];
  ledger_buckets: LedgerBucket[];
  ledger_entries: LedgerEntry[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_STAKED = /\b(wrapped|staked|staking)\b/i;
const EXCH_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
const EXCLUDED_CATS = new Set([
  'CEX',
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
]);

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Deterministic PRNG (Mulberry32) so every run writes byte-identical outputs. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = values.slice().sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? s[mid]! : 0.5 * (s[mid - 1]! + s[mid]!);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function hasRecordedToken(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null || p.mcap_usd !== null;
}

export function isRankablePreToken(p: SnapshotProtocol): boolean {
  if (hasRecordedToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATS.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_STAKED.test(p.name)) return false;
  if (EXCH_PREFIX.test(p.name)) return false;
  return true;
}

// ---------------------------------------------------------------- Huber IRLS regression

/** Solve linear system A * x = b via Gaussian elimination with partial pivoting. */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r;
    }
    const tmp = M[col]!;
    M[col] = M[piv]!;
    M[piv] = tmp;
    const diag = M[col]![col]!;
    if (Math.abs(diag) < 1e-12) return new Array<number>(n).fill(0);
    for (let j = col; j <= n; j++) M[col]![j] = M[col]![j]! / diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r]![col]!;
      for (let j = col; j <= n; j++) M[r]![j] = M[r]![j]! - factor * M[col]![j]!;
    }
  }
  return M.map((row) => row[n]!);
}

/** Huber M-estimator via IRLS with MAD scale (delta = 1.345 * 1.4826 * median(|r|)). */
function fitHuber(X: number[][], y: number[], ridge = 1e-6, iters = 60): number[] {
  const n = X.length;
  const p = X[0]!.length;
  const w = new Float64Array(n).fill(1);
  let beta = new Array<number>(p).fill(0);
  for (let it = 0; it < iters; it++) {
    const XtWX: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
    const XtWy = new Array<number>(p).fill(0);
    for (let i = 0; i < n; i++) {
      const wi = w[i]!;
      const xi = X[i]!;
      const yi = y[i]!;
      for (let j = 0; j < p; j++) {
        XtWy[j] = XtWy[j]! + wi * xi[j]! * yi;
        for (let k = j; k < p; k++) {
          XtWX[j]![k] = XtWX[j]![k]! + wi * xi[j]! * xi[k]!;
        }
      }
    }
    for (let j = 0; j < p; j++) {
      for (let k = 0; k < j; k++) XtWX[j]![k] = XtWX[k]![j]!;
      if (j > 0) XtWX[j]![j] = XtWX[j]![j]! + ridge;
    }
    beta = solveLinear(XtWX, XtWy);
    const absR = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      const xi = X[i]!;
      let pred = 0;
      for (let j = 0; j < p; j++) pred += xi[j]! * beta[j]!;
      absR[i] = Math.abs(y[i]! - pred);
    }
    const mad = Math.max(1e-6, 1.4826 * median(absR));
    const delta = 1.345 * mad;
    for (let i = 0; i < n; i++) {
      const a = absR[i]!;
      w[i] = a <= delta ? 1 : delta / a;
    }
  }
  return beta;
}

/** Fast 2-parameter Huber IRLS used in the 200-resample rank bootstrap. */
function fitHuber2(xs: number[], ys: number[], iters = 50): [number, number] {
  const n = xs.length;
  const w = new Float64Array(n).fill(1);
  let a = 0;
  let b = 0;
  const absR = new Array<number>(n);
  for (let it = 0; it < iters; it++) {
    let sw = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      const wi = w[i]!;
      const xi = xs[i]!;
      const yi = ys[i]!;
      sw += wi;
      sx += wi * xi;
      sy += wi * yi;
      sxx += wi * xi * xi;
      sxy += wi * xi * yi;
    }
    const det = sw * sxx - sx * sx;
    if (Math.abs(det) < 1e-12) break;
    a = (sxx * sy - sx * sxy) / det;
    b = (sw * sxy - sx * sy) / det;
    for (let i = 0; i < n; i++) absR[i] = Math.abs(ys[i]! - (a + b * xs[i]!));
    const delta = 1.345 * Math.max(1e-6, 1.4826 * median(absR));
    for (let i = 0; i < n; i++) w[i] = absR[i]! <= delta ? 1 : delta / absR[i]!;
  }
  return [a, b];
}

interface CompRecord {
  slug: string;
  name: string;
  category: string | null;
  listed_at: string | null;
  age: number | null;
  tvl: number;
  mcap: number;
  logTvl: number;
  logMcap: number;
  chg: number;
  chainsCount: number;
}

function categoryGroup(category: string | null): 'trading' | 'lending' | 'yield' | 'infra' | 'other' {
  const c = (category ?? '').toLowerCase();
  if (c.includes('dex') || c.includes('derivative') || c.includes('option') || c.includes('prediction')) return 'trading';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'lending';
  if (c.includes('yield') || c.includes('curator') || c.includes('allocator') || c.includes('basis') || c.includes('farm') || c.includes('liquidity manager')) return 'yield';
  if (c.includes('staking') || c.includes('restak') || c.includes('bridge') || c.includes('cex')) return 'infra';
  return 'other';
}

function sizeFeatures(rec: CompRecord, term: string, medAge: number): number[] {
  const base = [1, rec.logTvl];
  if (term === 'age') return [...base, Math.log10((rec.age ?? medAge) + 1)];
  if (term === 'change_7d') return [...base, rec.chg / 100];
  if (term === 'chains') return [...base, rec.chainsCount];
  if (term === 'category') {
    const g = categoryGroup(rec.category);
    return [...base, g === 'trading' ? 1 : 0, g === 'lending' ? 1 : 0, g === 'yield' ? 1 : 0, g === 'infra' ? 1 : 0];
  }
  return base;
}

function logMissStats(predsLog: number[], actualsLog: number[]): { miss: number; mae: number } {
  const diffs = predsLog.map((p, i) => Math.abs(p - actualsLog[i]!));
  const mae = diffs.reduce((s, d) => s + d, 0) / diffs.length;
  return { miss: Math.pow(10, median(diffs)), mae };
}

export function fitSizeCurve(snapshot: Snapshot): { fit: SizeCurveFit; comps: CompRecord[] } {
  let excludedZero = 0;
  let excludedNeg = 0;
  const comps: CompRecord[] = [];
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null) continue;
    if (p.mcap_usd === 0) {
      excludedZero++;
      continue;
    }
    if (p.mcap_usd < 0) {
      excludedNeg++;
      continue;
    }
    if (p.tvl_usd <= 0) continue;
    comps.push({
      slug: p.slug,
      name: p.name,
      category: p.category,
      listed_at: p.listed_at,
      age: ageDays(snapshot.as_of, p.listed_at),
      tvl: p.tvl_usd,
      mcap: p.mcap_usd,
      logTvl: Math.log10(p.tvl_usd),
      logMcap: Math.log10(p.mcap_usd),
      chg: p.change_7d === null ? 0 : clamp(p.change_7d, ASSUMPTIONS.growth_floor, ASSUMPTIONS.growth_cap),
      chainsCount: Math.max(1, p.chains.length),
    });
  }

  // Starter radar-1 baseline on the exact same positive-mcap comps for empirical reference.
  const starterPredsLog = comps.map((c) => {
    const gm = 1 + (c.chg / 100) * 0.5;
    const ageVal = c.age ?? 365;
    const mm = 0.6 + (Math.min(Math.max(ageVal, 0), 1095) / 1095) * 0.4;
    const pred = Math.max(1, Math.round(c.tvl * 0.25 * gm * mm));
    return Math.log10(pred);
  });
  const starterStats = logMissStats(starterPredsLog, comps.map((c) => c.logMcap));

  // Deterministic 5-fold CV split (seed 42).
  const rand = mulberry32(42);
  const order = comps.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }

  const evalCV = (term: string): { miss: number; mae: number } => {
    const preds = new Array<number>(comps.length);
    const actuals = comps.map((c) => c.logMcap);
    const ridge = term === 'category' ? 1e-2 : 1e-6;
    for (let fold = 0; fold < 5; fold++) {
      const testIdx = order.filter((_, k) => k % 5 === fold);
      const trainIdx = order.filter((_, k) => k % 5 !== fold);
      const train = trainIdx.map((i) => comps[i]!);
      const test = testIdx.map((i) => comps[i]!);
      const medAge = median(train.filter((c) => c.age !== null).map((c) => c.age!));
      const Xtr = train.map((c) => sizeFeatures(c, term, medAge));
      const ytr = train.map((c) => c.logMcap);
      const beta = fitHuber(Xtr, ytr, ridge);
      const Xte = test.map((c) => sizeFeatures(c, term, medAge));
      for (let k = 0; k < testIdx.length; k++) {
        let pred = 0;
        const x = Xte[k]!;
        for (let j = 0; j < beta.length; j++) pred += x[j]! * beta[j]!;
        preds[testIdx[k]!] = pred;
      }
    }
    return logMissStats(preds, actuals);
  };

  // Walk-forward by listed_at: oldest 70% dated comps train, newest 30% dated comps test.
  const dated = comps
    .filter((c) => c.listed_at !== null)
    .sort((a, b) => cmpStr(a.listed_at!, b.listed_at!) || cmpStr(a.slug, b.slug));
  const wfCut = Math.floor(dated.length * 0.7);
  const wfTrain = dated.slice(0, wfCut);
  const wfTest = dated.slice(wfCut);
  const wfCutoffDate = wfTest[0]?.listed_at ?? snapshot.as_of;

  const evalWF = (term: string): { miss: number; mae: number } => {
    const ridge = term === 'category' ? 1e-2 : 1e-6;
    const medAge = median(wfTrain.filter((c) => c.age !== null).map((c) => c.age!));
    const Xtr = wfTrain.map((c) => sizeFeatures(c, term, medAge));
    const ytr = wfTrain.map((c) => c.logMcap);
    const beta = fitHuber(Xtr, ytr, ridge);
    const preds = wfTest.map((c) => {
      const x = sizeFeatures(c, term, medAge);
      let s = 0;
      for (let j = 0; j < beta.length; j++) s += x[j]! * beta[j]!;
      return s;
    });
    return logMissStats(preds, wfTest.map((c) => c.logMcap));
  };

  const baseCV = evalCV('none');
  const baseWF = evalWF('none');

  const candidateSpecs: Array<{ term: string; label: string }> = [
    { term: 'age', label: 'log10(age_days + 1)' },
    { term: 'change_7d', label: 'change_7d (clamped [-60%, +120%])' },
    { term: 'chains', label: 'chains count' },
    { term: 'category', label: 'category group (4 dummies)' },
  ];

  const candidates: CandidateTest[] = candidateSpecs.map((spec) => {
    const cv = evalCV(spec.term);
    const wf = evalWF(spec.term);
    const passedCV = cv.miss < baseCV.miss;
    const passedWF = wf.miss < baseWF.miss;
    const kept = passedCV && passedWF;
    let reason: string;
    if (kept) reason = 'Improved both 5-fold CV and walk-forward miss multiple';
    else if (!passedCV && !passedWF) reason = 'Worsened both 5-fold CV and walk-forward miss multiple';
    else if (!passedWF) reason = 'Improved 5-fold CV slightly but failed walk-forward time split';
    else reason = 'Improved walk-forward slightly but worsened 5-fold CV miss multiple';
    return {
      term: spec.term,
      label: spec.label,
      cv_miss: round4(cv.miss),
      cv_mae: round4(cv.mae),
      wf_miss: round4(wf.miss),
      wf_mae: round4(wf.mae),
      passed_cv: passedCV,
      passed_wf: passedWF,
      kept,
      reason,
    };
  });

  const keptTerms = candidates.filter((c) => c.kept).map((c) => c.term);
  const fullMedAge = median(comps.filter((c) => c.age !== null).map((c) => c.age!));

  // Build final design matrix from base + any kept terms.
  const finalX = comps.map((c) => {
    const row = [1, c.logTvl];
    for (const term of keptTerms) {
      row.push(...sizeFeatures(c, term, fullMedAge).slice(2));
    }
    return row;
  });
  const finalBeta = fitHuber(finalX, comps.map((c) => c.logMcap), keptTerms.includes('category') ? 1e-2 : 1e-6);

  const note =
    keptTerms.length === 0
      ? 'No extra candidate term improved both 5-fold CV and walk-forward miss multiple; plain Huber size curve retained honestly. Age, 7d growth, chains, and categories enter via the logistic token-odds model.'
      : `Retained ${keptTerms.join(', ')} alongside log10(TVL) after passing both held-out tests.`;

  return {
    comps,
    fit: {
      n_comps: comps.length,
      n_dated_comps: dated.length,
      excluded_zero_mcap: excludedZero,
      excluded_negative_mcap: excludedNeg,
      a: finalBeta[0]!,
      b: finalBeta[1]!,
      kept_terms: keptTerms,
      kept_betas: finalBeta.slice(2),
      median_age_comps: fullMedAge,
      cv_miss: round4(baseCV.miss),
      cv_mae: round4(baseCV.mae),
      wf_miss: round4(baseWF.miss),
      wf_mae: round4(baseWF.mae),
      wf_train_n: wfTrain.length,
      wf_test_n: wfTest.length,
      wf_cutoff_date: wfCutoffDate,
      starter_baseline_miss: round4(starterStats.miss),
      starter_baseline_mae: round4(starterStats.mae),
      candidates,
      note,
    },
  };
}

export function predictSizeValue(p: SnapshotProtocol, age: number | null, fit: SizeCurveFit): number {
  const logTvl = Math.log10(Math.max(1, p.tvl_usd));
  let logPred = fit.a + fit.b * logTvl;
  let k = 0;
  for (const term of fit.kept_terms) {
    if (term === 'age') {
      logPred += fit.kept_betas[k++]! * Math.log10((age ?? fit.median_age_comps) + 1);
    } else if (term === 'change_7d') {
      const chg = p.change_7d === null ? 0 : clamp(p.change_7d, ASSUMPTIONS.growth_floor, ASSUMPTIONS.growth_cap);
      logPred += fit.kept_betas[k++]! * (chg / 100);
    } else if (term === 'chains') {
      logPred += fit.kept_betas[k++]! * Math.max(1, p.chains.length);
    } else if (term === 'category') {
      const g = categoryGroup(p.category);
      const dummies = [g === 'trading' ? 1 : 0, g === 'lending' ? 1 : 0, g === 'yield' ? 1 : 0, g === 'infra' ? 1 : 0];
      for (const d of dummies) logPred += fit.kept_betas[k++]! * d;
    }
  }
  return Math.pow(10, logPred);
}

// ---------------------------------------------------------------- Logistic Token Odds

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function fitStandardizer(X: number[][]): { means: number[]; stds: number[] } {
  const d = X[0]!.length;
  const n = X.length;
  const means = new Array<number>(d).fill(0);
  const stds = new Array<number>(d).fill(0);
  for (const row of X) {
    for (let j = 0; j < d; j++) means[j] = means[j]! + row[j]!;
  }
  for (let j = 0; j < d; j++) means[j] = means[j]! / n;
  for (const row of X) {
    for (let j = 0; j < d; j++) {
      const diff = row[j]! - means[j]!;
      stds[j] = stds[j]! + diff * diff;
    }
  }
  for (let j = 0; j < d; j++) {
    const s = Math.sqrt(stds[j]! / n);
    stds[j] = s > 1e-12 ? s : 1;
  }
  return { means, stds };
}

function standardize(X: number[][], means: number[], stds: number[]): number[][] {
  return X.map((row) => row.map((v, j) => (v - means[j]!) / stds[j]!));
}

function trainLogisticGD(Xs: number[][], y: number[], lr = 0.2, l2 = 0.02, iters = 1000): { intercept: number; weights: number[] } {
  const n = Xs.length;
  const d = Xs[0]!.length;
  let intercept = 0;
  const weights = new Array<number>(d).fill(0);
  for (let it = 0; it < iters; it++) {
    let gb = 0;
    const gw = new Array<number>(d).fill(0);
    for (let i = 0; i < n; i++) {
      const xi = Xs[i]!;
      let z = intercept;
      for (let j = 0; j < d; j++) z += weights[j]! * xi[j]!;
      const err = sigmoid(z) - y[i]!;
      gb += err;
      for (let j = 0; j < d; j++) gw[j] = gw[j]! + err * xi[j]!;
    }
    intercept -= lr * (gb / n);
    for (let j = 0; j < d; j++) weights[j] = weights[j]! - lr * (gw[j]! / n + l2 * weights[j]!);
  }
  return { intercept, weights };
}

function predictLogisticBatch(Xs: number[][], intercept: number, weights: number[]): number[] {
  return Xs.map((xi) => {
    let z = intercept;
    for (let j = 0; j < xi.length; j++) z += weights[j]! * xi[j]!;
    return sigmoid(z);
  });
}

function computeAUC(probs: number[], y: number[]): number {
  const pairs = probs.map((p, i) => ({ p, y: y[i]! })).sort((a, b) => b.p - a.p);
  let pos = 0;
  let neg = 0;
  for (const r of pairs) {
    if (r.y === 1) pos++;
    else neg++;
  }
  if (pos === 0 || neg === 0) return 0.5;
  let auc = 0;
  let tp = 0;
  let i = 0;
  while (i < pairs.length) {
    let j = i;
    while (j < pairs.length && pairs[j]!.p === pairs[i]!.p) j++;
    let tPos = 0;
    let tNeg = 0;
    for (let k = i; k < j; k++) {
      if (pairs[k]!.y === 1) tPos++;
      else tNeg++;
    }
    auc += tNeg * (tp + 0.5 * tPos);
    tp += tPos;
    i = j;
  }
  return auc / (pos * neg);
}

function computeBrier(probs: number[], y: number[]): number {
  let sum = 0;
  for (let i = 0; i < y.length; i++) {
    const d = probs[i]! - y[i]!;
    sum += d * d;
  }
  return sum / y.length;
}

function oddsFeatureVector(p: SnapshotProtocol, age: number | null, medAge: number, topCats: string[]): number[] {
  const logTvl = Math.log10(Math.max(1, p.tvl_usd));
  const logAge = Math.log10((age ?? medAge) + 1);
  const logChains = Math.log10(Math.max(1, p.chains.length) + 1);
  const chg = p.change_7d === null ? 0 : clamp(p.change_7d, ASSUMPTIONS.growth_floor, ASSUMPTIONS.growth_cap) / 100;
  const vec = [logTvl, logAge, logChains, chg];
  for (const cat of topCats) vec.push(p.category === cat ? 1 : 0);
  return vec;
}

export function predictTokenOdds(p: SnapshotProtocol, age: number | null, fit: OddsModelFit): number {
  const x = oddsFeatureVector(p, age, fit.median_age_days, fit.top_categories);
  let z = fit.intercept;
  for (let j = 0; j < x.length; j++) {
    z += fit.weights[j]! * ((x[j]! - fit.means[j]!) / fit.stds[j]!);
  }
  return sigmoid(z);
}

export function fitTokenOdds(snapshot: Snapshot): OddsModelFit {
  const rows = snapshot.protocols.map((p) => ({
    p,
    y: p.gecko_id !== null || p.symbol !== null ? 1 : 0,
    age: ageDays(snapshot.as_of, p.listed_at),
  }));

  // Dynamically select top categories from the snapshot (count >= 25), no hardcoded list.
  const catCounts = new Map<string, number>();
  for (const r of rows) {
    if (r.p.category) catCounts.set(r.p.category, (catCounts.get(r.p.category) ?? 0) + 1);
  }
  const topCats = [...catCounts.entries()]
    .sort((a, b) => b[1] - a[1] || cmpStr(a[0], b[0]))
    .filter(([, n]) => n >= ASSUMPTIONS.top_cat_min_count)
    .map(([c]) => c);

  const l2 = 0.02;

  // 5-fold random CV across all 758 protocols (seed 42).
  const rand = mulberry32(42);
  const idx = rows.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = tmp;
  }
  const cvProbs = new Array<number>(rows.length);
  for (let fold = 0; fold < 5; fold++) {
    const testIdx = idx.filter((_, k) => k % 5 === fold);
    const trainIdx = idx.filter((_, k) => k % 5 !== fold);
    const train = trainIdx.map((i) => rows[i]!);
    const test = testIdx.map((i) => rows[i]!);
    const medAge = median(train.filter((r) => r.age !== null).map((r) => r.age!));
    const XtrRaw = train.map((r) => oddsFeatureVector(r.p, r.age, medAge, topCats));
    const st = fitStandardizer(XtrRaw);
    const mod = trainLogisticGD(standardize(XtrRaw, st.means, st.stds), train.map((r) => r.y), 0.2, l2);
    const Xte = standardize(test.map((r) => oddsFeatureVector(r.p, r.age, medAge, topCats)), st.means, st.stds);
    const preds = predictLogisticBatch(Xte, mod.intercept, mod.weights);
    for (let k = 0; k < testIdx.length; k++) cvProbs[testIdx[k]!] = preds[k]!;
  }
  const allY = rows.map((r) => r.y);
  const cvAuc = computeAUC(cvProbs, allY);
  const cvBrier = computeBrier(cvProbs, allY);

  // Walk-forward split by listed_at: oldest 70% dated train, newest 30% dated test.
  const dated = rows
    .filter((r) => r.p.listed_at !== null)
    .sort((a, b) => cmpStr(a.p.listed_at!, b.p.listed_at!) || cmpStr(a.p.slug, b.p.slug));
  const wfCut = Math.floor(dated.length * 0.7);
  const wfTrain = dated.slice(0, wfCut);
  const wfTest = dated.slice(wfCut);
  const wfCutoffDate = wfTest[0]?.p.listed_at ?? snapshot.as_of;
  const wfMedAge = median(wfTrain.map((r) => r.age!));
  const XtrWf = wfTrain.map((r) => oddsFeatureVector(r.p, r.age, wfMedAge, topCats));
  const stWf = fitStandardizer(XtrWf);
  const modWf = trainLogisticGD(standardize(XtrWf, stWf.means, stWf.stds), wfTrain.map((r) => r.y), 0.2, l2);
  const wfPreds = predictLogisticBatch(
    standardize(wfTest.map((r) => oddsFeatureVector(r.p, r.age, wfMedAge, topCats)), stWf.means, stWf.stds),
    modWf.intercept,
    modWf.weights,
  );
  const wfTestY = wfTest.map((r) => r.y);
  const wfAuc = computeAUC(wfPreds, wfTestY);
  const wfBrier = computeBrier(wfPreds, wfTestY);
  const wfTestBaseRate = wfTestY.reduce((s, v) => s + v, 0) / Math.max(1, wfTestY.length);

  // Full-sample fit on all 758 protocols.
  const fullMedAge = median(rows.filter((r) => r.age !== null).map((r) => r.age!));
  const Xfull = rows.map((r) => oddsFeatureVector(r.p, r.age, fullMedAge, topCats));
  const stFull = fitStandardizer(Xfull);
  const modFull = trainLogisticGD(standardize(Xfull, stFull.means, stFull.stds), allY, 0.2, l2);

  const nPos = allY.reduce((s, v) => s + v, 0);
  const baseRate = nPos / rows.length;

  return {
    n_total: rows.length,
    n_positive: nPos,
    n_negative: rows.length - nPos,
    base_rate: round4(baseRate),
    base_rate_brier: round4(baseRate * (1 - baseRate)),
    median_age_days: fullMedAge,
    top_categories: topCats,
    feature_names: ['log10(TVL)', 'log10(age_days + 1)', 'log10(chains + 1)', 'change_7d (clamped)', ...topCats.map((c) => `cat:${c}`)],
    means: stFull.means,
    stds: stFull.stds,
    intercept: modFull.intercept,
    weights: modFull.weights,
    l2,
    cv_auc: round4(cvAuc),
    cv_brier: round4(cvBrier),
    wf_auc: round4(wfAuc),
    wf_brier: round4(wfBrier),
    wf_train_n: wfTrain.length,
    wf_test_n: wfTest.length,
    wf_cutoff_date: wfCutoffDate,
    wf_test_base_rate: round4(wfTestBaseRate),
  };
}

// ---------------------------------------------------------------- Costed Farm Economics (8 steps)

export function gasInfoForChain(chain: string): { usd: number; tier: string } {
  const entry = TYPICAL_GAS_USD[chain];
  return entry !== undefined ? entry : DEFAULT_TYPICAL_GAS;
}

export function capitalTierFor(tvlUsd: number): number {
  if (tvlUsd >= 5_000_000_000) return 250;
  if (tvlUsd >= 1_000_000_000) return 150;
  if (tvlUsd >= 100_000_000) return 100;
  return 50;
}

export function holdScheduleFor(age: number | null): { hold_days: number; touches: number } {
  if (age !== null && age < 180) return { hold_days: 60, touches: 4 };
  if (age !== null && age < 365) return { hold_days: 45, touches: 3 };
  return { hold_days: 30, touches: 2 };
}

function coreActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const n = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Supply $${capital} of USDC as collateral on ${n} (${chain}) and borrow a conservative 20% slice to register both sides.`;
  }
  if (c.includes('dex') || c.includes('liquidity manager') || c.includes('leveraged farm') || c.includes('farm')) {
    return `Swap and supply $${capital} of liquidity into ${n}'s flagship pool on ${chain} within an active range.`;
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield') || c.includes('basis') || c.includes('cedefi')) {
    return `Deposit $${capital} of USDC into a primary ${n} vault on ${chain} and hold the receipt shares in the same wallet.`;
  }
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('option')) {
    return `Deposit $${capital} of USDC margin on ${n} (${chain}) and execute a low-leverage hedged trade to generate real volume.`;
  }
  if (c.includes('prediction')) {
    return `Deposit $${capital} of USDC on ${n} (${chain}) and take a balanced liquid market position across at least two markets.`;
  }
  if (c.includes('rwa') || c.includes('stable') || c.includes('btc') || c.includes('payment') || c.includes('card')) {
    return `Mint or deposit $${capital} of ${n}'s primary asset on ${chain} and route one standard transfer or hold action.`;
  }
  if (c.includes('staking') || c.includes('restak')) {
    return `Stake $${capital} of the native staking asset via ${n} on ${chain} and keep the receipt token unmoved in the wallet.`;
  }
  if (c.includes('insurance')) {
    return `Purchase or underwrite $${capital} of active cover on ${n} (${chain}) and retain the policy position through expiry.`;
  }
  if (c.includes('bridge')) {
    return `Transfer $${capital} of USDC across ${n} to ${chain} and execute one follow-on destination transaction.`;
  }
  return `Deposit $${capital} of USDC into ${n}'s main contract on ${chain} and maintain an active on-chain balance.`;
}

function fmtGas(n: number): string {
  return `$${n.toFixed(2)}`;
}

export function stepString(step: FarmStep): string {
  let s = `${step.title}: ${step.text} Cost: ${step.cost_label}. Time: ${step.time_label}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Maintain the position and verify official notices.`;
  return s;
}

export function computeFarmEconomics(p: SnapshotProtocol, age: number | null, expectedValueUsd: number): FarmEconomics {
  const chain = p.chains.length > 0 ? p.chains[0]! : 'Ethereum';
  const gasInfo = gasInfoForChain(chain);
  const g = gasInfo.usd;
  const capital = capitalTierFor(p.tvl_usd);
  const { hold_days, touches } = holdScheduleFor(age);
  const touchMins = touches * 5;

  const steps: FarmStep[] = [
    {
      title: 'Isolate farm wallet',
      text: `Create a dedicated wallet for ${chain} with offline seed backup and zero unrelated holdings.`,
      txs: 0,
      gas_usd: 0,
      minutes: 5,
      cost_label: '$0.00 gas (setup only)',
      time_label: '5 min active',
    },
    {
      title: 'Fund & bridge capital',
      text: `Move $${capital} of working capital plus a gas buffer onto ${chain} using a standard bridge or on-ramp.`,
      txs: 1,
      gas_usd: round2(g),
      minutes: 6,
      cost_label: `$${capital} capital + ${fmtGas(g)} typical gas (1 tx)`,
      time_label: '6 min active',
    },
    {
      title: 'Verify contracts & approve',
      text: `Check ${p.name}'s official documentation for verified ${chain} contract addresses and set a capped token allowance.`,
      txs: 1,
      gas_usd: round2(g),
      minutes: 6,
      cost_label: `${fmtGas(g)} typical gas (1 tx)`,
      time_label: '6 min active',
    },
    {
      title: 'Open core position',
      text: coreActionFor(p, capital, chain),
      txs: 2,
      gas_usd: round2(2 * g),
      minutes: 10,
      cost_label: `$${capital} deployed + ${fmtGas(2 * g)} typical gas (2 txs)`,
      time_label: '10 min active',
    },
    {
      title: 'Periodic qualifying activity',
      text: `Complete ${touches} small biweekly interactions on ${p.name} (${chain}) such as top-ups, swaps, or rebalances.`,
      txs: touches,
      gas_usd: round2(touches * g),
      minutes: touchMins,
      cost_label: `${fmtGas(touches * g)} typical gas (${touches} txs)`,
      time_label: `${touchMins} min active (${touches} x 5 min)`,
    },
    {
      title: 'Maintain passive hold',
      text: `Keep the $${capital} position open on ${chain} for at least ${hold_days} days across multiple potential snapshot intervals.`,
      txs: 0,
      gas_usd: 0,
      minutes: 0,
      cost_label: `$0.00 gas ($${capital} remains deployed)`,
      time_label: `0 min active (${hold_days} days elapsed)`,
    },
    {
      title: 'Verify official notices',
      text: `Review ${p.name}'s official documentation for any newly recorded token or claim notice; never pay fees to claim.`,
      txs: 0,
      gas_usd: 0,
      minutes: 5,
      cost_label: '$0.00 gas (read-only check)',
      time_label: '5 min active',
    },
    {
      title: 'Unwind, revoke & log',
      text: `Close the $${capital} position on ${chain}, revoke unused token approvals, and record tx hashes and realized gas.`,
      txs: 2,
      gas_usd: round2(2 * g),
      minutes: 8,
      cost_label: `${fmtGas(2 * g)} typical gas (2 txs)`,
      time_label: '8 min active',
    },
  ];

  const totalTxs = steps.reduce((s, st) => s + st.txs, 0);
  const gasTotal = round2(totalTxs * g);
  const activeMinutes = steps.reduce((s, st) => s + st.minutes, 0);
  const activeHours = activeMinutes / 60;
  const timeCost = activeHours * ASSUMPTIONS.hourly_rate_usd;
  const estimatedFarmers = clamp(p.tvl_usd / ASSUMPTIONS.farmer_tvl_divisor, ASSUMPTIONS.farmer_min, ASSUMPTIONS.farmer_max);
  const expectedGross = (ASSUMPTIONS.farmer_share * expectedValueUsd) / estimatedFarmers;
  const net = expectedGross - gasTotal - timeCost;
  const netPerHour = net / activeHours;
  const verdict: Verdict = netPerHour >= 5 ? 'FARM' : net >= 0 ? 'MARGINAL' : 'WAIT';

  return {
    chain,
    gas_per_tx_usd: g,
    gas_tier: gasInfo.tier,
    capital_usd: capital,
    hold_days,
    touches,
    total_txs: totalTxs,
    gas_total_usd: gasTotal,
    active_minutes: activeMinutes,
    active_hours: round4(activeHours),
    time_cost_usd: round2(timeCost),
    estimated_farmers: Math.round(estimatedFarmers),
    expected_gross_usd: round2(expectedGross),
    net_usd: round2(net),
    net_per_hour_usd: round2(netPerHour),
    verdict,
    steps,
  };
}

// ---------------------------------------------------------------- Ledger & Board assembly

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { fit: sizeFit, comps } = fitSizeCurve(snapshot);
  const oddsFit = fitTokenOdds(snapshot);
  const wlSet = new Set(snapshot.watchlist);

  // Classify every one of the 758 protocols into a mutually exclusive lane.
  const rankedCandidates: Array<{ p: SnapshotProtocol; cohort: Cohort; reason: string }> = [];
  const otherLedger: LedgerEntry[] = [];

  for (const p of snapshot.protocols) {
    const primaryChain = p.chains[0] ?? 'Unknown';
    if (hasRecordedToken(p)) {
      const key =
        p.mcap_usd !== null && p.mcap_usd > 0
          ? 'traded_comp'
          : p.mcap_usd === 0
            ? 'token_zero_mcap'
            : p.mcap_usd !== null && p.mcap_usd < 0
              ? 'token_invalid_mcap'
              : 'token_no_mcap';
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: p.mcap_usd,
        symbol: p.symbol,
        lane: 'has_token',
        key,
        reason:
          key === 'traded_comp'
            ? 'Records token with positive mcap (size-curve comp)'
            : key === 'token_zero_mcap'
              ? 'Records token (mcap reported as $0; excluded from log-fit)'
              : key === 'token_invalid_mcap'
                ? 'Records token (negative sentinel mcap; excluded from log-fit)'
                : 'Records token (gecko_id/symbol present, no mcap)',
        rank: null,
      });
      continue;
    }

    if (wlSet.has(p.slug)) {
      rankedCandidates.push({
        p,
        cohort: 'watchlist',
        reason: `Watchlist (>= $${Math.round(snapshot.floor_usd / 1e6)}M floor, records no token)`,
      });
      continue;
    }

    if (p.category === 'CEX') {
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: null,
        symbol: null,
        lane: 'set_aside',
        key: 'cex',
        reason: 'Set aside: CEX category',
        rank: null,
      });
      continue;
    }

    if (EXCH_PREFIX.test(p.name)) {
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: null,
        symbol: null,
        lane: 'set_aside',
        key: 'exchange_prefixed',
        reason: 'Set aside: exchange-prefixed product',
        rank: null,
      });
      continue;
    }

    if (p.category === 'Bridge' || p.category === 'Canonical Bridge') {
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: null,
        symbol: null,
        lane: 'set_aside',
        key: 'bridge',
        reason: `Set aside: ${p.category}`,
        rank: null,
      });
      continue;
    }

    if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') {
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: null,
        symbol: null,
        lane: 'set_aside',
        key: 'liquid_staking',
        reason: `Set aside: ${p.category}`,
        rank: null,
      });
      continue;
    }

    if (VERSIONED.test(p.name)) {
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: null,
        symbol: null,
        lane: 'set_aside',
        key: 'versioned',
        reason: 'Set aside: versioned release name',
        rank: null,
      });
      continue;
    }

    if (WRAPPED_STAKED.test(p.name)) {
      otherLedger.push({
        slug: p.slug,
        name: p.name,
        category: p.category,
        chain: primaryChain,
        tvl_usd: p.tvl_usd,
        mcap_usd: null,
        symbol: null,
        lane: 'set_aside',
        key: 'wrapped_staked',
        reason: 'Set aside: wrapped/staked product name',
        rank: null,
      });
      continue;
    }

    const aboveFloor = p.tvl_usd >= snapshot.floor_usd;
    rankedCandidates.push({
      p,
      cohort: aboveFloor ? 'off_watchlist_above_floor' : 'early_below_floor',
      reason: aboveFloor
        ? `Rankable >= $${Math.round(snapshot.floor_usd / 1e6)}M (off house watchlist; parentProtocol not in snapshot)`
        : `Early rankable below $${Math.round(snapshot.floor_usd / 1e6)}M floor`,
    });
  }

  // Keep all watchlist rows + highest-TVL non-watchlist rankable rows up to ASSUMPTIONS.early_cap.
  const wlChosen = rankedCandidates.filter((c) => c.cohort === 'watchlist');
  const nonWlSorted = rankedCandidates
    .filter((c) => c.cohort !== 'watchlist')
    .sort((a, b) => b.p.tvl_usd - a.p.tvl_usd || cmpStr(a.p.slug, b.p.slug));
  const nonWlChosen = nonWlSorted.slice(0, ASSUMPTIONS.early_cap);
  const nonWlOverflow = nonWlSorted.slice(ASSUMPTIONS.early_cap);
  for (const ov of nonWlOverflow) {
    otherLedger.push({
      slug: ov.p.slug,
      name: ov.p.name,
      category: ov.p.category,
      chain: ov.p.chains[0] ?? 'Unknown',
      tvl_usd: ov.p.tvl_usd,
      mcap_usd: null,
      symbol: null,
      lane: 'set_aside',
      key: 'below_board_cap',
      reason: 'Set aside: below early board cap',
      rank: null,
    });
  }

  const chosen = [...wlChosen, ...nonWlChosen];

  // Score each chosen protocol with fitted size curve * logistic token odds.
  const scored = chosen.map((item) => {
    const age = ageDays(snapshot.as_of, item.p.listed_at);
    const fitted = predictSizeValue(item.p, age, sizeFit);
    const odds = predictTokenOdds(item.p, age, oddsFit);
    const ev = fitted * odds;
    const implied = Math.max(1, Math.round(ev));
    return { ...item, age, fitted, odds, ev, implied, logTvl: Math.log10(Math.max(1, item.p.tvl_usd)) };
  });

  scored.sort((a, b) => b.implied - a.implied || b.ev - a.ev || cmpStr(a.p.slug, b.p.slug));

  // 200 deterministic bootstrap resamples of the positive-mcap comps (refit size curve, odds fixed).
  const R = ASSUMPTIONS.bootstrap_resamples;
  const randBoot = mulberry32(20261114);
  const compX = comps.map((c) => c.logTvl);
  const compY = comps.map((c) => c.logMcap);
  const nC = comps.length;
  const bx = new Array<number>(nC);
  const by = new Array<number>(nC);
  const bootRanks: number[][] = scored.map(() => new Array<number>(R));

  for (let r = 0; r < R; r++) {
    for (let i = 0; i < nC; i++) {
      const pick = Math.floor(randBoot() * nC);
      bx[i] = compX[pick]!;
      by[i] = compY[pick]!;
    }
    const [ak, bk] = fitHuber2(bx, by);
    const order = scored.map((s, idx) => {
      const evk = Math.pow(10, ak + bk * s.logTvl) * s.odds;
      return { idx, implied: Math.max(1, Math.round(evk)), evk };
    });
    order.sort((u, v) => v.implied - u.implied || v.evk - u.evk || u.idx - v.idx);
    for (let rankIdx = 0; rankIdx < order.length; rankIdx++) {
      bootRanks[order[rankIdx]!.idx]![r] = rankIdx + 1;
    }
  }

  const p10Idx = Math.floor(0.10 * (R - 1));
  const p90Idx = Math.ceil(0.90 * (R - 1));

  const verdictCounts: Record<Verdict, number> = { FARM: 0, MARGINAL: 0, WAIT: 0 };
  const rankedLedger: LedgerEntry[] = [];

  const board: BoardRow[] = scored.map((s, i) => {
    const rank = i + 1;
    const dist = bootRanks[i]!.slice().sort((x, y) => x - y);
    const rankP10 = dist[p10Idx]!;
    const rankP90 = dist[p90Idx]!;
    const farm = computeFarmEconomics(s.p, s.age, s.ev);
    verdictCounts[farm.verdict]++;

    rankedLedger.push({
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chain: s.p.chains[0] ?? 'Unknown',
      tvl_usd: s.p.tvl_usd,
      mcap_usd: null,
      symbol: null,
      lane: 'ranked',
      key: s.cohort,
      reason: s.reason,
      rank,
    });

    return {
      rank,
      rank_p10: rankP10,
      rank_p90: rankP90,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'records-no-token',
      cohort: s.cohort,
      age_days: s.age,
      implied_value_usd: s.implied,
      model: {
        fitted_value_usd: Math.round(s.fitted),
        token_odds: round4(s.odds),
        expected_value_usd: Math.round(s.ev),
        log10_tvl: round4(s.logTvl),
        age_days: s.age,
        change_7d: s.p.change_7d,
        chains_count: s.p.chains.length,
        category: s.p.category,
        rank_p10: rankP10,
        rank_p90: rankP90,
      },
      farm: {
        verdict: farm.verdict,
        capital_usd: farm.capital_usd,
        hold_days: farm.hold_days,
        gas_per_tx_usd: farm.gas_per_tx_usd,
        gas_tier: farm.gas_tier,
        gas_total_usd: farm.gas_total_usd,
        active_hours: farm.active_hours,
        time_cost_usd: farm.time_cost_usd,
        estimated_farmers: farm.estimated_farmers,
        expected_gross_usd: farm.expected_gross_usd,
        net_usd: farm.net_usd,
        net_per_hour_usd: farm.net_per_hour_usd,
      },
      farm_steps: farm.steps.map(stepString),
    };
  });

  // Traded live-token protocols with positive market cap (sorted by market cap desc).
  const live: LiveRow[] = snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || cmpStr(a.slug, b.slug))
    .map((p) => {
      const fitVal = predictSizeValue(p, ageDays(snapshot.as_of, p.listed_at), sizeFit);
      return {
        slug: p.slug,
        name: p.name,
        symbol: p.symbol,
        category: p.category,
        chains: p.chains,
        tvl_usd: p.tvl_usd,
        mcap_usd: p.mcap_usd!,
        change_7d: p.change_7d,
        listed_at: p.listed_at,
        fitted_value_usd: Math.round(fitVal),
        ratio_actual_to_fit: round2(p.mcap_usd! / Math.max(1, fitVal)),
      };
    });

  // Ledger summary buckets strictly summing to snapshot.protocols.length (758).
  const ledgerEntries = [...rankedLedger, ...otherLedger].sort((a, b) => {
    const laneOrd = { ranked: 0, has_token: 1, set_aside: 2 };
    if (laneOrd[a.lane] !== laneOrd[b.lane]) return laneOrd[a.lane] - laneOrd[b.lane];
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    return b.tvl_usd - a.tvl_usd || cmpStr(a.slug, b.slug);
  });

  const countKey = (lane: LedgerEntry['lane'], key?: string): number =>
    ledgerEntries.filter((e) => e.lane === lane && (key === undefined || e.key === key)).length;

  const bucketDefs: Array<{ lane: LedgerEntry['lane']; key: string; label: string; detail: string }> = [
    { lane: 'ranked', key: 'watchlist', label: 'Ranked — Watchlist', detail: `>= $${Math.round(snapshot.floor_usd / 1e6)}M floor, records no token, on house watchlist` },
    { lane: 'ranked', key: 'off_watchlist_above_floor', label: 'Ranked — Off-watchlist (>= $50M)', detail: 'Passes observable rankable rules; omitted by house parentProtocol filter' },
    { lane: 'ranked', key: 'early_below_floor', label: 'Ranked — Early (< $50M floor)', detail: 'Pre-token protocols below the $50M watchlist floor' },
    { lane: 'has_token', key: 'traded_comp', label: 'Has token — Positive mcap comps', detail: 'Used to fit the Huber size curve (mcap_usd > 0)' },
    { lane: 'has_token', key: 'token_no_mcap', label: 'Has token — No mcap reported', detail: 'Records gecko_id or symbol with null mcap_usd' },
    { lane: 'has_token', key: 'token_zero_mcap', label: 'Has token — $0 mcap reported', detail: 'Records token with mcap_usd = 0 (excluded from log-fit)' },
    { lane: 'has_token', key: 'token_invalid_mcap', label: 'Has token — Invalid sentinel mcap', detail: 'Records token with negative mcap_usd (excluded from log-fit)' },
    { lane: 'set_aside', key: 'cex', label: 'Set aside — CEX', detail: 'Centralized exchanges excluded from DeFi launch radar' },
    { lane: 'set_aside', key: 'exchange_prefixed', label: 'Set aside — Exchange-prefixed', detail: 'Exchange-branded wrapped/staked/bridge products (Binance, Coinbase, etc.)' },
    { lane: 'set_aside', key: 'bridge', label: 'Set aside — Bridge / Canonical Bridge', detail: 'Bridge contracts wrapping assets from other ecosystems' },
    { lane: 'set_aside', key: 'liquid_staking', label: 'Set aside — Liquid Staking / Restaking', detail: 'Staked/restaked derivatives of existing L1/BTC tokens' },
    { lane: 'set_aside', key: 'versioned', label: 'Set aside — Versioned release', detail: 'Name ends in version marker (V2, v3, 2.0, etc.)' },
    { lane: 'set_aside', key: 'wrapped_staked', label: 'Set aside — Wrapped / staked name', detail: 'Name carries whole word wrapped, staked, or staking' },
    { lane: 'set_aside', key: 'below_board_cap', label: 'Set aside — Below board cap', detail: 'Rankable pre-token protocols beyond the early cap' },
  ];

  const ledgerBuckets: LedgerBucket[] = bucketDefs
    .map((b) => ({ ...b, count: countKey(b.lane, b.key) }))
    .filter((b) => b.count > 0);

  const radarRows: RadarRow[] = board.map((r) => ({
    rank: r.rank,
    rank_p10: r.rank_p10,
    rank_p90: r.rank_p90,
    slug: r.slug,
    name: r.name,
    category: r.category,
    chains: r.chains,
    tvl_usd: r.tvl_usd,
    change_7d: r.change_7d,
    listed_at: r.listed_at,
    age_days: r.age_days,
    cohort: r.cohort,
    fitted_value_usd: r.model.fitted_value_usd,
    token_odds: r.model.token_odds,
    expected_value_usd: r.model.expected_value_usd,
    implied_value_usd: r.implied_value_usd,
    verdict: r.farm.verdict,
    net_per_hour_usd: r.farm.net_per_hour_usd,
    net_usd: r.farm.net_usd,
    gas_total_usd: r.farm.gas_total_usd,
    active_hours: r.farm.active_hours,
    expected_gross_usd: r.farm.expected_gross_usd,
    estimated_farmers: r.farm.estimated_farmers,
    capital_usd: r.farm.capital_usd,
    hold_days: r.farm.hold_days,
    step_count: r.farm_steps.length,
  }));

  const compsScatter: Array<[number, number, string, string]> = comps.map((c) => [
    round4(c.logTvl),
    round4(c.logMcap),
    c.slug,
    c.name,
  ]);

  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    total_protocols: snapshot.protocols.length,
    watchlist_size: snapshot.watchlist.length,
    watchlist_slugs: snapshot.watchlist.slice(),
    board_size: board.length,
    early_size: nonWlChosen.length,
    off_wl_above_floor_size: countKey('ranked', 'off_watchlist_above_floor'),
    below_floor_size: countKey('ranked', 'early_below_floor'),
    live_token_total: countKey('has_token'),
    live_positive_mcap: live.length,
    set_aside_size: countKey('set_aside'),
    verdict_counts: verdictCounts,
    assumptions: ASSUMPTIONS,
    typical_gas: TYPICAL_GAS_USD,
    default_gas: DEFAULT_TYPICAL_GAS,
    model: {
      size_curve: sizeFit,
      odds: oddsFit,
    },
    comps_scatter: compsScatter,
    rows: radarRows,
    live,
    ledger_buckets: ledgerBuckets,
    ledger_entries: ledgerEntries,
  };

  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not valid JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SnapshotError('snapshot.json is not a JSON object');
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) {
    throw new SnapshotError('snapshot.json has no valid as_of date');
  }
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) {
    throw new SnapshotError('snapshot.json has no valid floor_usd');
  }
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) {
    throw new SnapshotError('snapshot.json has no valid watchlist array');
  }
  const protocols: SnapshotProtocol[] = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      throw new SnapshotError(`snapshot.json protocol ${i} is not an object`);
    }
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json protocol ${i} lacks slug, name, or finite tvl_usd`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Gate preflight validator: verifies every board_file, sorted_by_value, coverage, and farm_steps rule. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `board has ${board.length} rows (gate requires 100..4000)`;
  const validSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  for (const r of board) {
    if (!validSlugs.has(r.slug)) return `slug ${r.slug} is not in snapshot.protocols`;
    if (seen.has(r.slug)) return `duplicate slug ${r.slug}`;
    seen.add(r.slug);
    if (!r.name || r.name.trim().length === 0) return `${r.slug} has empty name`;
  }
  const missing = snapshot.watchlist.filter((s) => !seen.has(s));
  if (missing.length > 0) return `missing ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  const byRank = board.slice().sort((a, b) => a.rank - b.rank);
  for (let i = 0; i < byRank.length; i++) {
    if (byRank[i]!.rank !== i + 1) return `expected rank ${i + 1}, got ${byRank[i]!.rank}`;
    if (i > 0 && byRank[i]!.implied_value_usd > byRank[i - 1]!.implied_value_usd) {
      return `rank ${i + 1} (${byRank[i]!.slug}) implied value exceeds rank ${i}`;
    }
  }
  if (byRank.length >= 2 && byRank[0]!.implied_value_usd === byRank[byRank.length - 1]!.implied_value_usd) {
    return 'all rows share the same implied_value_usd';
  }
  for (const r of board) {
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `${r.slug} has invalid implied_value_usd ${r.implied_value_usd}`;
    }
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm_steps`;
    for (const s of r.farm_steps) {
      const len = s.trim().length;
      if (len < 20 || len > 600) return `${r.slug} has farm_step length ${len}`;
    }
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
