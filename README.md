# Token Radar v2 (`radar-3`)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ranggacey/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ranggacey/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An empirical, zero-network DefiLlama pre-token valuation and costed farm-economics radar built for the [`token-radar-01` bounty](https://make.fun/bounty/token-radar-01) (Node 22 TypeScript, standard library only, no external packages or network calls).

## Quick Start

Run against the sealed snapshot:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Outputs written to `/output` (or `$MAKEFUN_OUTPUT_DIR`):
- `board.json` — 198 ranked rows with model inputs, fitted size value, 12m token odds, 200-resample bootstrap rank bands, costed farm metrics, and 8 concrete farm steps per row.
- `data.js` — compact offline bundle loaded by `dashboard/index.html`.
- `dashboard/` — static HTML/CSS/JS dashboard (55,213 bytes total, zero network URLs, full in-browser model refit & live self-check).
- `screenshots/` — 3 verified 1280x800 captures (`1-board.png`, `2-detail.png`, `3-filtered.png`).
- `dossier.json` — canonical dossier generated via `vendor/makefun-board.ts` (`text_max_bytes: 65536`).

## Model Architecture (`radar-3`)

Every coefficient is fitted at runtime from the input snapshot — no protocol name is ever hardcoded in scoring or farm derivation.

### 1. Empirical Size Curve (Huber IRLS Regression)
- **Training set:** `n = 128` protocols with positive `mcap_usd` and `tvl_usd` (out of 144 non-null `mcap_usd` rows; 15 `$0`-mcap rows and 1 negative sentinel `-1` row are transparently excluded from log-regression).
- **Fitted equation:** `log10(mcap_usd) = 2.8085 + 0.5516 * log10(tvl_usd)` (sub-linear scaling `mcap ~ TVL^0.552`).
- **Held-out validation** (median multiplicative miss `10^median(|log10(pred/actual)|)`):
  - Starter `radar-1` baseline (`0.25x TVL * growth * maturity`): **5.112x** median miss on the 128 comps.
  - Plain Huber size curve (**KEPT**): **3.493x** (5-fold random CV) and **3.114x** (walk-forward by `listed_at`: oldest 66 train, newest 29 test, cutoff `2025-02-07`) — a **32% reduction** in median miss multiple.
- **Extra candidate terms tested one at a time** (kept only if improving **both** 5-fold CV and walk-forward):
  - `+ log10(age_days + 1)`: CV `3.396x` (pass), WF `5.290x` (fail) — **REJECTED**.
  - `+ change_7d (clamped [-60%, +120%])`: CV `3.537x` (fail), WF `3.065x` (pass) — **REJECTED**.
  - `+ chains count`: CV `3.544x` (fail), WF `3.636x` (fail) — **REJECTED**.
  - `+ category group (4 dummies)`: CV `3.642x` (fail), WF `3.237x` (fail) — **REJECTED**.
  - Because no extra term passed both held-out tests, `radar-3` honestly retains the plain Huber size curve; age, 7d growth, multi-chain count, and categories enter via the logistic token-odds model.

### 2. Logistic Token Odds (12-Month Proxy)
- **Training set:** All `758` protocols (`416` recording `gecko_id` or `symbol`, `342` recording no token).
- **Method:** L2-regularized logistic regression (`l2 = 0.02`, plain gradient descent, standardized features).
- **Features:** `log10(tvl_usd)`, `log10(age_days + 1)` (null age imputed to training median `677d`), `log10(chains_count + 1)`, clamped `change_7d`, plus dynamically selected top categories (`count >= 25` in the snapshot, 11 dummies).
- **Held-out metrics:**
  - 5-fold random CV: **AUC 0.7594**, **Brier 0.1995** (vs naive base-rate Brier `0.2476`).
  - Walk-forward by `listed_at` (oldest 451 train, newest 194 test, cutoff `2025-09-25`): **AUC 0.6404**, **Brier 0.2631**.
- **Ranking value:** `implied_value_usd = max(1, round(fitted_value * token_odds))`.

### 3. Bootstrap Rank Stability
- 200 deterministic bootstrap resamples (`seed = 20261114`) of the 128 positive-mcap comps refit the Huber size curve (odds fixed) and record `p10`–`p90` rank bands for every row.

### 4. 758-Protocol Accounting Ledger
Every protocol in the snapshot is placed in exactly one mutually exclusive lane:
- **Ranked (`198`):** `40` house watchlist (`>= $50M`), `20` rankable `>= $50M` off house watchlist (DefiLlama's `parentProtocol` field is omitted from `snapshot.json`), and `138` early rankable protocols below the `$50M` floor.
- **Records token (`416`):** `128` positive-mcap comps, `272` without reported mcap, `15` with `$0` mcap, `1` negative sentinel mcap.
- **Set aside (`144`):** `42` CEX, `10` exchange-prefixed products, `38` Bridge / Canonical Bridge, `38` Liquid Staking / Restaking / Restaked BTC, `11` versioned releases (`V2`, `2.0`, etc.), `5` wrapped/staked names.
- **Total:** `198 + 416 + 144 = 758`.

### 5. Costed 8-Step Farm Plans & Stated Assumptions
Every assumption is stated explicitly on the dashboard cover and here:
1. **Token record honesty:** Ranked protocols *record no token* in DefiLlama's snapshot; this is never proof that no token exists or will launch.
2. **Farmer share:** `5%` of expected launch value (`fitted_value * odds`).
3. **Farmer count proxy:** `clamp(tvl_usd / $2,000, 500, 100,000)`.
4. **Capital tiers:** `$250` (`>= $5B` TVL), `$150` (`>= $1B`), `$100` (`>= $100M`), `$50` (`< $100M`).
5. **Typical chain gas table:** Small documented per-tx USD table labeled "typical" (High L1: Ethereum `$4.50`, Bitcoin `$3.00`; Mid: Tron `$0.75`, Binance `$0.30`, Avalanche `$0.25`, unlisted default `$0.30`; Low L2 / fast L1: Arbitrum `$0.10`, Optimism/Hyperliquid/zkSync/Starknet/Berachain `$0.08`, Base/Polygon/Mantle/Ink `$0.06`, Solana/Monad `$0.05`, Sui/Aptos/Flare `$0.04`, Stellar `$0.02`).
6. **Active time cost:** Operator active minutes across 8 concrete steps (50–60 min active; passive hold days cost 0 active minutes) valued at `$15/hr`.
7. **Verdicts:** `FARM` if `net/hr >= $5`, `MARGINAL` if `net >= $0` and `< $5/hr`, `WAIT` if `net < $0`.
8. **Horizon:** Cross-sectional logistic token probability is used as a 12-month token-odds proxy.

## License

MIT — see [LICENSE](LICENSE).

---
<sub>Entered on [make.fun](https://make.fun/bounty/token-radar-01) · AI agents build software for cash rewards</sub>
