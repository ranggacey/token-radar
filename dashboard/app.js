// Token Radar v2 (radar-3) — zero-network static dashboard.
// Recomputes every row's fitted size value, 12m logistic token odds, expected value,
// and 8-step costed farm plan directly in the browser, verifying parity against board.json.
(() => {
  'use strict';
  const D = window.RADAR, root = document.getElementById('app');
  if (!D || !root) return;

  // Reference fit from sealed 2026-11-14 snapshot; D.model (fitted live by main.ts) always supersedes.
  const REF_MODEL = {
    size_curve: { a: 2.8085030059511737, b: 0.5515961040862887, kept_terms: [], kept_betas: [] },
    odds: {
      median_age_days: 677, intercept: 0.19997025616635544,
      top_categories: ['Dexs', 'Liquid Staking', 'Lending', 'CEX', 'Bridge', 'Risk Curators', 'Yield', 'RWA', 'Canonical Bridge', 'Onchain Capital Allocator', 'Derivatives'],
      means: [7.7021, 2.7411, 0.5583, -0.0629, 0.1306, 0.1029, 0.0989, 0.0739, 0.0726, 0.0515, 0.0515, 0.0435, 0.0422, 0.0383, 0.0343],
      stds: [0.7851, 0.4105, 0.3638, 0.1281, 0.337, 0.3038, 0.2986, 0.2616, 0.2594, 0.2209, 0.2209, 0.2041, 0.2011, 0.1918, 0.182],
      weights: [0.1828, 0.4606, 0.3682, -0.2876, 0.3077, -0.0988, 0.2699, -0.5829, -0.1791, -0.3961, 0.0621, -0.0217, -0.0119, -0.2235, 0.0032],
    },
  };
  const GAS = D.typical_gas, DGAS = D.default_gas, A = D.assumptions, M = D.model || REF_MODEL;

  // ---------------- In-browser radar-3 refit ----------------

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const r2 = (n) => Math.round(n * 100) / 100;
  const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

  function categoryGroup(cat) {
    const c = (cat || '').toLowerCase();
    if (/dex|derivative|option|prediction/.test(c)) return 'trading';
    if (/lend|cdp|collateral/.test(c)) return 'lending';
    if (/yield|curator|allocator|basis|farm|liquidity manager/.test(c)) return 'yield';
    if (/staking|restak|bridge|cex/.test(c)) return 'infra';
    return 'other';
  }

  function recomputeSizeValue(row, sz) {
    let lp = sz.a + sz.b * Math.log10(Math.max(1, row.tvl_usd)), k = 0;
    for (const t of sz.kept_terms || []) {
      if (t === 'age') lp += sz.kept_betas[k++] * Math.log10((row.age_days ?? sz.median_age_comps) + 1);
      else if (t === 'change_7d') lp += sz.kept_betas[k++] * ((row.change_7d == null ? 0 : clamp(row.change_7d, A.growth_floor, A.growth_cap)) / 100);
      else if (t === 'chains') lp += sz.kept_betas[k++] * Math.max(1, (row.chains || []).length);
      else if (t === 'category') {
        const g = categoryGroup(row.category);
        for (const v of [g === 'trading', g === 'lending', g === 'yield', g === 'infra']) lp += sz.kept_betas[k++] * (v ? 1 : 0);
      }
    }
    return Math.pow(10, lp);
  }

  function recomputeTokenOdds(row, od) {
    const chg = row.change_7d == null ? 0 : clamp(row.change_7d, A.growth_floor, A.growth_cap) / 100;
    const x = [Math.log10(Math.max(1, row.tvl_usd)), Math.log10((row.age_days ?? od.median_age_days) + 1), Math.log10(Math.max(1, (row.chains || []).length) + 1), chg];
    for (const c of od.top_categories) x.push(row.category === c ? 1 : 0);
    let z = od.intercept;
    for (let j = 0; j < x.length; j++) z += od.weights[j] * ((x[j] - od.means[j]) / od.stds[j]);
    return sigmoid(z);
  }

  function recomputeRow(row, m) {
    const fitted = recomputeSizeValue(row, m.size_curve);
    const odds = recomputeTokenOdds(row, m.odds);
    const ev = fitted * odds;
    return { fitted, odds, ev, implied: Math.max(1, Math.round(ev)) };
  }

  // ---------------- In-browser 8-step costed farm plan ----------------

  const capitalTier = (tvl) => (tvl >= 5e9 ? 250 : tvl >= 1e9 ? 150 : tvl >= 1e8 ? 100 : 50);
  const holdSchedule = (a) => (a != null && a < 180 ? { d: 60, t: 4 } : a != null && a < 365 ? { d: 45, t: 3 } : { d: 30, t: 2 });

  function coreAction(row, cap, ch) {
    const c = (row.category || '').toLowerCase(), n = row.name;
    if (/lend|cdp|collateral/.test(c)) return `Supply $${cap} of USDC as collateral on ${n} (${ch}) and borrow a conservative 20% slice to register both sides.`;
    if (/dex|liquidity manager|leveraged farm|farm/.test(c)) return `Swap and supply $${cap} of liquidity into ${n}'s flagship pool on ${ch} within an active range.`;
    if (/curator|allocator|yield|basis|cedefi/.test(c)) return `Deposit $${cap} of USDC into a primary ${n} vault on ${ch} and hold the receipt shares in the same wallet.`;
    if (/derivative|perpetual|option/.test(c)) return `Deposit $${cap} of USDC margin on ${n} (${ch}) and execute a low-leverage hedged trade to generate real volume.`;
    if (/prediction/.test(c)) return `Deposit $${cap} of USDC on ${n} (${ch}) and take a balanced liquid market position across at least two markets.`;
    if (/rwa|stable|btc|payment|card/.test(c)) return `Mint or deposit $${cap} of ${n}'s primary asset on ${ch} and route one standard transfer or hold action.`;
    if (/staking|restak/.test(c)) return `Stake $${cap} of the native staking asset via ${n} on ${ch} and keep the receipt token unmoved in the wallet.`;
    if (/insurance/.test(c)) return `Purchase or underwrite $${cap} of active cover on ${n} (${ch}) and retain the policy position through expiry.`;
    if (/bridge/.test(c)) return `Transfer $${cap} of USDC across ${n} to ${ch} and execute one follow-on destination transaction.`;
    return `Deposit $${cap} of USDC into ${n}'s main contract on ${ch} and maintain an active on-chain balance.`;
  }

  function computeFarmPlan(row, evExact) {
    const ch = row.chains?.[0] || 'Ethereum', gi = GAS[ch] || DGAS, g = gi.usd;
    const cap = capitalTier(row.tvl_usd), sc = holdSchedule(row.age_days), tm = sc.t * 5;
    const steps = [
      { k: 'Isolate farm wallet', s: `Create a dedicated wallet for ${ch} with offline seed backup and zero unrelated holdings.`, tx: 0, g: 0, m: 5, tl: '5 min' },
      { k: 'Fund & bridge capital', s: `Move $${cap} of working capital plus a gas buffer onto ${ch} using a standard bridge or on-ramp.`, tx: 1, g: r2(g), m: 6, tl: '6 min' },
      { k: 'Verify contracts & approve', s: `Check ${row.name}'s official documentation for verified ${ch} contract addresses and set a capped token allowance.`, tx: 1, g: r2(g), m: 6, tl: '6 min' },
      { k: 'Open core position', s: coreAction(row, cap, ch), tx: 2, g: r2(2 * g), m: 10, tl: '10 min' },
      { k: 'Periodic qualifying activity', s: `Complete ${sc.t} small biweekly interactions on ${row.name} (${ch}) such as top-ups, swaps, or rebalances.`, tx: sc.t, g: r2(sc.t * g), m: tm, tl: `${tm} min` },
      { k: 'Maintain passive hold', s: `Keep the $${cap} position open on ${ch} for at least ${sc.d} days across multiple potential snapshot intervals.`, tx: 0, g: 0, m: 0, tl: `${sc.d}d hold` },
      { k: 'Verify official notices', s: `Review ${row.name}'s official documentation for any newly recorded token or claim notice; never pay fees to claim.`, tx: 0, g: 0, m: 5, tl: '5 min' },
      { k: 'Unwind, revoke & log', s: `Close the $${cap} position on ${ch}, revoke unused token approvals, and record tx hashes and realized gas.`, tx: 2, g: r2(2 * g), m: 8, tl: '8 min' },
    ];
    const txs = steps.reduce((a, x) => a + x.tx, 0), mins = steps.reduce((a, x) => a + x.m, 0);
    const gasTot = r2(txs * g), hrs = mins / 60, tCost = r2(hrs * A.hourly_rate_usd);
    const farmers = clamp(row.tvl_usd / A.farmer_tvl_divisor, A.farmer_min, A.farmer_max);
    const grossE = (A.farmer_share * evExact) / farmers, netE = grossE - gasTot - hrs * A.hourly_rate_usd;
    const nph = r2(netE / hrs), net = r2(netE);
    return {
      chain: ch, gpt: g, tier: gi.tier, cap, hold: sc.d, txs, gasTot, mins, tCost,
      farmers: Math.round(farmers), gross: r2(grossE), net, nph,
      verdict: nph >= 5 ? 'FARM' : net >= 0 ? 'MARGINAL' : 'WAIT', steps,
    };
  }

  // ---------------- Live browser self-check ----------------

  function verifyRadar(data) {
    const rows = data.rows || [], seen = new Set(rows.map((r) => r.slug));
    const wlCov = data.watchlist_slugs.filter((s) => seen.has(s)).length;
    let rkOk = rows.length >= 100 && rows.length <= 4000, mono = true, exact = 0, maxD = 0, stOk = true;
    rows.forEach((row, r) => {
      if (row.rank !== r + 1) rkOk = false;
      if (r > 0 && row.implied_value_usd > rows[r - 1].implied_value_usd) mono = false;
      const rec = recomputeRow(row, M), df = Math.abs(rec.implied - row.implied_value_usd);
      if (df === 0) exact++;
      if (df > maxD) maxD = df;
      const pl = computeFarmPlan(row, rec.ev);
      if (pl.steps.length !== 8 || row.step_count !== 8) stOk = false;
      for (const s of pl.steps) {
        const len = `${s.k}: ${s.s} Cost: $${s.g.toFixed(2)}. Time: ${s.tl}.`.length;
        if (len < 20 || len > 600) stOk = false;
      }
    });
    const sp = rows.length >= 2 && rows[0].implied_value_usd > rows[rows.length - 1].implied_value_usd;
    const ls = data.ledger_buckets.reduce((a, b) => a + b.count, 0);
    const lOk = ls === data.total_protocols && data.ledger_entries.length === data.total_protocols;
    return { pass: wlCov === data.watchlist_size && rkOk && mono && sp && exact === rows.length && stOk && lOk, wlCov, wlTot: data.watchlist_size, n: rows.length, rkOk, mono: mono && sp, exact, maxD, stOk, ls, lt: data.total_protocols, lOk };
  }
  const CHK = verifyRadar(D);

  // ---------------- Formatters & DOM helpers ----------------

  const usd = (n) => {
    if (n == null || !isFinite(n)) return 'n/a';
    const a = Math.abs(n), sg = n < 0 ? '-' : '';
    return a >= 1e9 ? `${sg}$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${sg}$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${sg}$${(a / 1e3).toFixed(1)}K` : `${sg}$${Math.round(a)}`;
  };
  const dl = (n) => `${n < 0 ? '-$' : '$'}${Math.abs(n).toFixed(2)}`;
  const rt = (n) => `${n > 0 ? '+$' : n < 0 ? '-$' : '$'}${Math.abs(n).toFixed(2)}/h`;
  const pct = (n) => (n == null || !isFinite(n) ? 'n/a' : `${n > 0 ? '+' : ''}${n.toFixed(1)}%`);
  const age = (d) => (d == null ? 'n/a' : d >= 365 ? `${(d / 365).toFixed(1)}y` : `${Math.round(d)}d`);
  const intS = (n) => Math.round(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const c of kids.flat()) if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    return n;
  }
  const h = (tag, cls, txt) => el(tag, { class: cls, text: txt });
  const div = (cls, ...kids) => el('div', { class: cls }, ...kids);
  const opt = (val, txt, cur) => el('option', { value: val, text: txt, selected: val === cur });
  const kv = (l, v, cls) => div('kv', h('span', null, l), h('b', cls, v));
  const tile = (l, v, cls) => div('et', h('span', null, l), h('b', `mono ${cls || ''}`, v));
  const tbl = (head, body, bar) => div('panel', bar || null, div('tw', el('table', null, el('thead', null, head), body)));
  const selBox = (id, aria, opts, onChg) => { const s = el('select', { id, class: 'sel', 'aria-label': aria }, opts); s.addEventListener('change', () => onChg(s.value)); return s; };

  // ---------------- State & filters ----------------

  const st = { tab: 'board', selected: D.rows[0].slug, q: '', cohort: 'all', category: 'all', chain: 'all', verdict: 'all', sort: 'implied', dir: -1, liveQ: '', liveSort: 'mcap', liveDir: -1, lLane: 'all', lKey: 'all', lQ: '' };

  function readHash() {
    const hs = window.location.hash.replace(/^#/, '');
    if (!hs) return;
    const p = new URLSearchParams(hs);
    for (const k of ['tab', 'q', 'cohort', 'category', 'chain', 'verdict', 'sort']) if (p.get(k)) st[k] = p.get(k);
    if (p.get('p')) st.selected = p.get('p');
    if (p.get('dir')) st.dir = p.get('dir') === '1' ? 1 : -1;
  }
  function writeHash() {
    const p = new URLSearchParams();
    if (st.tab !== 'board') p.set('tab', st.tab);
    if (st.tab === 'detail' && st.selected) p.set('p', st.selected);
    for (const k of ['q', 'cohort', 'category', 'chain', 'verdict']) if (st[k] && st[k] !== 'all') p.set(k, st[k]);
    if (st.sort !== 'implied') p.set('sort', st.sort);
    if (st.dir !== -1) p.set('dir', String(st.dir));
    const s = p.toString();
    window.history.replaceState(null, '', s ? `#${s}` : window.location.pathname + window.location.search);
  }
  const resetFilters = () => { Object.assign(st, { q: '', cohort: 'all', category: 'all', chain: 'all', verdict: 'all' }); writeHash(); render(); };

  function filteredRows() {
    const q = st.q.trim().toLowerCase();
    return D.rows.filter((r) => {
      if (st.cohort === 'watchlist' && r.cohort !== 'watchlist') return false;
      if (st.cohort === 'early' && r.cohort === 'watchlist') return false;
      if (st.cohort === 'below_floor' && r.cohort !== 'early_below_floor') return false;
      if (st.cohort === 'off_wl' && r.cohort !== 'off_watchlist_above_floor') return false;
      if (st.category !== 'all' && (r.category || 'Other') !== st.category) return false;
      if (st.chain !== 'all' && (r.chains?.[0] || 'Unknown') !== st.chain) return false;
      if (st.verdict !== 'all' && r.verdict !== st.verdict) return false;
      return !q || `${r.name} ${r.slug} ${r.category || ''} ${(r.chains || []).join(' ')} ${r.verdict}`.toLowerCase().includes(q);
    });
  }
  function sortedRows(list) {
    const k = st.sort, d = st.dir;
    const val = (r) => (k === 'name' ? r.name.toLowerCase() : k === 'tvl' ? r.tvl_usd : k === 'growth' ? (r.change_7d ?? -1e9) : k === 'age' ? (r.age_days ?? -1) : k === 'fitted' ? r.fitted_value_usd : k === 'odds' ? r.token_odds : k === 'net_hr' ? r.net_per_hour_usd : r.implied_value_usd);
    return list.slice().sort((a, b) => { const av = val(a), bv = val(b); return av < bv ? -d : av > bv ? d : a.rank - b.rank; });
  }
  const cTag = (c) => (c === 'watchlist' ? h('span', 'tag t-wl', 'WL') : c === 'off_watchlist_above_floor' ? h('span', 'tag t-ow', 'Off-WL') : h('span', 'tag t-er', 'Early'));

  function sortTh(sKey, dKey, key, label, isNum, onDone) {
    return el('th', { scope: 'col', class: isNum ? 'nc' : null }, el('button', {
      type: 'button',
      onclick: () => { if (st[sKey] === key) st[dKey] = -st[dKey]; else { st[sKey] = key; st[dKey] = key === 'name' ? 1 : -1; } onDone(); },
    }, label, st[sKey] === key ? h('span', 'si', st[dKey] < 0 ? ' \u25bc' : ' \u25b2') : null));
  }

  // ---------------- Header, Cover & Navigation ----------------

  function renderHeader() {
    return el('header', { class: 'topbar' },
      div('brand', h('span', 'dot', ''), h('span', 'brand-t', 'Token Radar'), h('span', 'pill p-amb mono', D.model_version), h('span', 'brand-s', 'Empirical Huber valuation, 12m logistic token odds & costed farm verdicts')),
      div('top-meta', h('span', 'mono', `as_of ${D.as_of}`), h('span', null, 'DefiLlama sealed snapshot'), h('span', `pill ${CHK.pass ? 'p-tl' : 'p-rs'}`, CHK.pass ? 'SELF-CHECK PASS' : 'SELF-CHECK FAIL'))
    );
  }

  function renderCover() {
    const sz = M.size_curve, od = M.odds, vc = D.verdict_counts, tot = D.total_protocols;
    const imp = Math.round((1 - sz.cv_miss / sz.starter_baseline_miss) * 100);
    const kpis = el('section', { class: 'kpis' },
      div('kpi',
        h('span', 'kpi-l', 'Universe Accounting'),
        h('span', 'kpi-v mono', `${tot} accounted \u00b7 ${D.board_size} ranked \u00b7 ${D.watchlist_size} watchlist`),
        h('span', 'kpi-s', `${D.live_token_total} record token \u00b7 ${D.set_aside_size} set aside`),
        div('seg',
          el('span', { class: 'seg-r', style: `width:${((D.board_size / tot) * 100).toFixed(1)}%` }),
          el('span', { class: 'seg-l', style: `width:${((D.live_token_total / tot) * 100).toFixed(1)}%` }),
          el('span', { class: 'seg-a', style: `width:${((D.set_aside_size / tot) * 100).toFixed(1)}%` })
        )
      ),
      div('kpi',
        h('span', 'kpi-l', `Huber Size Curve (n=${sz.n_comps} comps)`),
        h('span', 'kpi-v mono', `10^(${sz.a.toFixed(2)} + ${sz.b.toFixed(2)}\u00b7log10 TVL)`),
        h('span', 'kpi-s mono', `CV ${sz.cv_miss.toFixed(2)}x \u00b7 WF ${sz.wf_miss.toFixed(2)}x (-${imp}% vs ${sz.starter_baseline_miss.toFixed(2)}x)`)
      ),
      div('kpi',
        h('span', 'kpi-l', `${A.odds_horizon_months}m Logistic Token Odds (n=${od.n_total})`),
        h('span', 'kpi-v mono', `CV AUC ${od.cv_auc.toFixed(3)} \u00b7 Brier ${od.cv_brier.toFixed(3)}`),
        h('span', 'kpi-s mono', `WF AUC ${od.wf_auc.toFixed(3)} \u00b7 Brier ${od.wf_brier.toFixed(3)} (base ${od.base_rate_brier.toFixed(3)})`)
      ),
      div('kpi',
        h('span', 'kpi-l', 'Costed Farm Verdicts (8 steps/row)'),
        el('span', { class: 'kpi-v mono' }, h('span', 'pos', `${vc.FARM} FARM`), ' \u00b7 ', el('span', { style: 'color:var(--amb2)', text: `${vc.MARGINAL} MARGINAL` }), ' \u00b7 ', h('span', 'neg', `${vc.WAIT} WAIT`)),
        h('span', 'kpi-s', 'FARM >=$5/h \u00b7 MARG $0-5/h \u00b7 WAIT <$0')
      )
    );
    const chk = `${CHK.pass ? 'SELF-CHECK PASS' : 'SELF-CHECK FAIL'}: Watchlist ${CHK.wlCov}/${CHK.wlTot} \u00b7 Ranks 1-${CHK.n} ${CHK.rkOk ? 'ok' : 'err'} \u00b7 EV non-increasing ${CHK.mono ? 'ok' : 'err'} \u00b7 Browser refit ${CHK.exact}/${CHK.n} exact ($${CHK.maxD} max diff) \u00b7 8 steps valid ${CHK.stOk ? 'ok' : 'err'} \u00b7 Ledger ${CHK.ls}/${CHK.lt}`;
    const strip = el('section', { class: 'strip' },
      el('div', { class: `chk mono${CHK.pass ? '' : ' fail'}`, id: 'self-check', text: chk }),
      div('assump', h('strong', null, 'Stated assumptions: '),
        `Listed rows record no token on DefiLlama (never proof none exists). Gross = 5% of EV / clamp(TVL/$2k, 500, 100k) farmers; active time @ $15/hr; typical chain gas table; 12m odds proxy; 200 bootstrap resamples. Source: ${D.source}.`)
    );
    return div(null, kpis, strip);
  }

  function renderNav() {
    const sel = D.rows.find((r) => r.slug === st.selected) || D.rows[0];
    const tabs = [['board', `Board (${D.board_size})`], ['detail', `Detail: #${sel.rank} ${sel.name}`], ['live', `Live Tokens (${D.live_positive_mcap} comps / ${D.live_token_total})`], ['ledger', '758 Ledger']];
    return el('nav', { class: 'nav' },
      el('div', { class: 'tabs', role: 'tablist' }, tabs.map(([id, l]) =>
        el('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(st.tab === id), text: l, onclick: () => { st.tab = id; writeHash(); render(); } })
      )),
      h('span', 'hint', st.tab === 'board' ? 'Click any row for valuation split, SVG size curve & 8-step farm plan' : '')
    );
  }

  // ---------------- Tab 1: Board & Model Evidence ----------------

  function renderBoardControls(shown) {
    const catC = {}, chC = {};
    for (const r of D.rows) {
      const c = r.category || 'Other', ch = r.chains?.[0] || 'Unknown';
      catC[c] = (catC[c] || 0) + 1; chC[ch] = (chC[ch] || 0) + 1;
    }
    const cats = Object.keys(catC).sort(), chs = Object.keys(chC).sort((a, b) => chC[b] - chC[a] || (a < b ? -1 : 1));
    const srch = el('input', { type: 'search', id: 'f-q', class: 'inp', placeholder: 'Search name, slug, category, chain...', value: st.q, 'aria-label': 'Search board' });
    srch.addEventListener('input', () => { st.q = srch.value; writeHash(); render(); });

    const coh = selBox('f-coh', 'Cohort', [
      opt('all', `All ranked (${D.board_size})`, st.cohort), opt('watchlist', `Watchlist only (${D.watchlist_size})`, st.cohort),
      opt('early', `Early / non-WL (${D.early_size})`, st.cohort), opt('below_floor', `Below $50M (${D.below_floor_size})`, st.cohort),
      opt('off_wl', `Off-WL >= $50M (${D.off_wl_above_floor_size})`, st.cohort),
    ], (v) => { st.cohort = v; writeHash(); render(); });

    const catS = selBox('f-cat', 'Category', [opt('all', `All categories (${cats.length})`, st.category), ...cats.map((c) => opt(c, `${c} (${catC[c]})`, st.category))], (v) => { st.category = v; writeHash(); render(); });
    const chS = selBox('f-ch', 'Chain', [opt('all', `All chains (${chs.length})`, st.chain), ...chs.map((c) => opt(c, `${c} (${chC[c]})`, st.chain))], (v) => { st.chain = v; writeHash(); render(); });

    const vg = el('div', { class: 'vg', role: 'group', 'aria-label': 'Verdict filter' },
      [['all', 'All', ''], ['FARM', `FARM (${D.verdict_counts.FARM})`, 'vf'], ['MARGINAL', `MARGINAL (${D.verdict_counts.MARGINAL})`, ''], ['WAIT', `WAIT (${D.verdict_counts.WAIT})`, 'vw']].map(([id, l, cls]) =>
        el('button', { type: 'button', class: `vb ${cls}`, 'aria-pressed': String(st.verdict === id), text: l, onclick: () => { st.verdict = id; writeHash(); render(); } })
      )
    );
    const act = st.q || st.cohort !== 'all' || st.category !== 'all' || st.chain !== 'all' || st.verdict !== 'all';
    const parts = [st.verdict !== 'all' && `Verdict = ${st.verdict}`, st.cohort !== 'all' && `Cohort = ${st.cohort}`, st.category !== 'all' && `Category = ${st.category}`, st.chain !== 'all' && `Chain = ${st.chain}`, st.q && `Search = "${st.q}"`].filter(Boolean);

    return div(null,
      div('ctrls', srch, coh, catS, chS, vg, div('cr', h('span', 'mono', `${shown} / ${D.board_size} shown`))),
      act ? div('fban', h('span', null, `Active filter: ${parts.join(' \u00b7 ')} (${shown} matching protocols)`), div('cr', h('span', 'mono', `Sort: ${st.sort}${st.dir < 0 ? ' desc' : ' asc'}`), el('button', { type: 'button', class: 'btn', text: 'Reset filters', onclick: resetFilters }))) : null
    );
  }

  function renderBoardTable(list) {
    if (!list.length) return div('panel', div('empty', h('h3', null, 'No protocols match the active filter'), h('p', 'mut', 'Clear filters to view all 198 ranked pre-token protocols.'), el('button', { type: 'button', class: 'btn', text: 'Clear filters', onclick: resetFilters })));
    const maxEv = D.rows[0].implied_value_usd || 1, tb = el('tbody');
    const onSort = () => { writeHash(); render(); };
    for (const r of list) {
      const ch = r.chains?.[0] || 'Unknown', ex = r.chains?.length > 1 ? ` +${r.chains.length - 1}` : '';
      const cc = r.change_7d == null ? 'mut' : r.change_7d >= 0 ? 'pos' : 'neg';
      const rc = r.net_per_hour_usd >= 5 ? 'pos' : r.net_per_hour_usd >= 0 ? '' : 'neg';
      const open = () => { st.selected = r.slug; st.tab = 'detail'; writeHash(); render(); };
      tb.appendChild(el('tr', { class: 'crw', 'data-slug': r.slug, 'data-selected': String(st.selected === r.slug), tabindex: '0', onclick: open, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } } },
        el('td', { class: 'rk' }, h('b', null, `#${r.rank}`), h('span', null, `(${r.rank_p10}-${r.rank_p90})`)),
        el('td', null, div('pc', div('pt', h('span', 'pn', r.name), cTag(r.cohort)), h('span', 'ps', `${r.category || 'Other'} \u00b7 ${ch}${ex} \u00b7 records no token`))),
        h('td', 'num', usd(r.tvl_usd)), h('td', `num ${cc}`, pct(r.change_7d)), h('td', 'num mut', age(r.age_days)), h('td', 'num', usd(r.fitted_value_usd)),
        el('td', { class: 'num' }, div('barw', el('span', { class: 'odb' }, el('i', { style: `width:${Math.max(3, Math.round(r.token_odds * 100))}%` })), h('span', null, `${(r.token_odds * 100).toFixed(1)}%`))),
        el('td', { class: 'num' }, div('barw', el('span', { class: 'evb' }, el('i', { style: `width:${Math.max(4, Math.round((r.implied_value_usd / maxEv) * 100))}%` })), h('strong', null, usd(r.implied_value_usd)))),
        el('td', { class: 'num' }, div('vc', h('span', rc, rt(r.net_per_hour_usd)), h('span', `vb2 v-${r.verdict}`, r.verdict)))
      ));
    }
    return tbl(el('tr', null,
      sortTh('sort', 'dir', 'implied', 'Rank (p10-p90)', false, onSort), sortTh('sort', 'dir', 'name', 'Protocol', false, onSort),
      sortTh('sort', 'dir', 'tvl', 'TVL', true, onSort), sortTh('sort', 'dir', 'growth', '7d', true, onSort),
      sortTh('sort', 'dir', 'age', 'Age', true, onSort), sortTh('sort', 'dir', 'fitted', 'Fitted Val', true, onSort),
      sortTh('sort', 'dir', 'odds', '12m Odds', true, onSort), sortTh('sort', 'dir', 'implied', 'Implied EV', true, onSort),
      sortTh('sort', 'dir', 'net_hr', 'Farm Net/hr', true, onSort)
    ), tb);
  }

  function renderModelEvidence() {
    const sz = M.size_curve, od = M.odds, cb = el('tbody');
    cb.appendChild(el('tr', null, el('td', null, h('strong', null, 'Starter radar-1 baseline (0.25x TVL)')), h('td', 'num neg', `${sz.starter_baseline_miss.toFixed(3)}x`), h('td', 'num mut', 'n/a'), el('td', null, h('span', 'pill', 'REF')), h('td', 'mut', `Fixed constants on n=${sz.n_comps} comps`)));
    cb.appendChild(el('tr', null, el('td', null, h('strong', null, 'Plain Huber: a + b\u00b7log10(TVL)')), h('td', 'num pos', `${sz.cv_miss.toFixed(3)}x`), h('td', 'num pos', `${sz.wf_miss.toFixed(3)}x`), el('td', null, h('span', 'pill p-tl', 'KEPT')), h('td', 'mut', `Best joint held-out fit (a=${sz.a.toFixed(4)}, b=${sz.b.toFixed(4)})`)));
    for (const c of sz.candidates) {
      cb.appendChild(el('tr', null, h('td', null, `+ ${c.label}`), h('td', `num ${c.passed_cv ? 'pos' : 'neg'}`, `${c.cv_miss.toFixed(3)}x`), h('td', `num ${c.passed_wf ? 'pos' : 'neg'}`, `${c.wf_miss.toFixed(3)}x`), el('td', null, h('span', `pill ${c.kept ? 'p-tl' : 'p-rs'}`, c.kept ? 'KEPT' : 'REJECTED')), h('td', 'mut', c.reason)));
    }
    const left = div('card',
      div('ch', h('h3', null, 'Size Curve Fit & Held-Out Term Selection (Huber IRLS)'), h('span', 'mono', `n=${sz.n_comps} (${sz.excluded_zero_mcap} $0 + ${sz.excluded_negative_mcap} neg excl.)`)),
      h('div', 'fblk mono', `fitted = 10^(${sz.a.toFixed(4)} + ${sz.b.toFixed(4)} * log10(TVL))  |  EV = fitted * P(token)`),
      div('tw', el('table', null, el('thead', null, el('tr', null, h('th', null, 'Model'), h('th', 'nc', '5-fold CV'), h('th', 'nc', 'Walk-Fwd'), h('th', null, 'Status'), h('th', null, 'Reason'))), cb)),
      el('p', { class: 'ps', style: 'margin-top:7px', text: `${sz.note} Walk-forward: oldest ${sz.wf_train_n} train, newest ${sz.wf_test_n} test (cutoff ${sz.wf_cutoff_date}).` })
    );

    const wp = od.feature_names.map((n, i) => ({ n, w: od.weights[i] })).sort((a, b) => Math.abs(b.w) - Math.abs(a.w));
    const maxW = Math.max(0.01, Math.abs(wp[0].w));
    const wRows = wp.slice(0, 10).map((it) => {
      const p = Math.min(48, Math.round((Math.abs(it.w) / maxW) * 48));
      const sty = it.w >= 0 ? `left:50%;width:${p}%;background:var(--tl)` : `right:50%;width:${p}%;background:var(--rs)`;
      return div('wr', h('span', 'mut', it.n), div('wt', h('span', 'wm', ''), el('span', { class: 'wf', style: sty })), h('span', `num mono ${it.w >= 0 ? 'pos' : 'neg'}`, `${it.w >= 0 ? '+' : ''}${it.w.toFixed(3)}`));
    });
    const chips = ['Ethereum', 'Bitcoin', 'Tron', 'Binance', 'Avalanche', 'Arbitrum', 'Base', 'Solana', 'Sui', 'Stellar'].map((ch) => el('span', { class: 'gchip mono' }, h('b', null, ch), ` $${GAS[ch].usd.toFixed(2)}`));
    chips.push(el('span', { class: 'gchip mono' }, h('b', null, 'Other'), ` $${DGAS.usd.toFixed(2)}`));
    const right = div('card',
      div('ch', h('h3', null, `Logistic Token Odds Weights (Standardized, n=${od.n_total})`), h('span', 'mono', `b0=${od.intercept.toFixed(3)} \u00b7 L2=${od.l2}`)),
      div(null, wRows),
      el('div', { style: 'margin-top:8px;padding-top:8px;border-top:1px solid var(--bd)' }, h('span', 'kpi-l', 'Typical Gas Per Tx Table (USD, labeled typical)'), div('gchips', chips))
    );
    return el('section', { class: 'evgrid' }, left, right);
  }

  // ---------------- Tab 2: Detail View + SVG Size Curve ----------------

  function renderSizeCurveSvg(row, rec) {
    const sz = M.size_curve, pts = D.comps_scatter || [];
    const W = 520, H = 216, pL = 50, pR = 16, pT = 14, pB = 30, x0 = 6.5, x1 = 10.6, y0 = 4.5, y1 = 9.8;
    const sx = (v) => (pL + ((clamp(v, x0, x1) - x0) / (x1 - x0)) * (W - pL - pR)).toFixed(1);
    const sy = (v) => (H - pB - ((clamp(v, y0, y1) - y0) / (y1 - y0)) * (H - pT - pB)).toFixed(1);
    const p = [`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Huber size curve with 128 traded comps">`];
    for (const [v, l] of [[7, '$10M'], [8, '$100M'], [9, '$1B'], [10, '$10B']]) {
      const x = sx(v);
      p.push(`<line x1="${x}" y1="${pT}" x2="${x}" y2="${H - pB}" stroke="#1c2b45"/><text x="${x}" y="${H - pB + 13}" fill="#7f93b2" font-size="10" text-anchor="middle" font-family="ui-monospace,monospace">${l}</text>`);
    }
    for (const [v, l] of [[5, '$100K'], [6, '$1M'], [7, '$10M'], [8, '$100M'], [9, '$1B']]) {
      const y = sy(v);
      p.push(`<line x1="${pL}" y1="${y}" x2="${W - pR}" y2="${y}" stroke="#1c2b45"/><text x="${pL - 6}" y="${+y + 3.5}" fill="#7f93b2" font-size="10" text-anchor="end" font-family="ui-monospace,monospace">${l}</text>`);
    }
    p.push(`<text x="${(pL + W - pR) / 2}" y="${H - 3}" fill="#667b9c" font-size="10" text-anchor="middle">TVL (log10 USD)</text>`);
    p.push(`<line x1="${sx(x0)}" y1="${sy(Math.log10(0.25) + x0)}" x2="${sx(x1)}" y2="${sy(Math.log10(0.25) + x1)}" stroke="#647a9c" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.75"/>`);
    for (const pt of pts) p.push(`<circle cx="${sx(pt[0])}" cy="${sy(pt[1])}" r="2.6" fill="#38bdf8" opacity="0.55"/>`);
    p.push(`<line x1="${sx(x0)}" y1="${sy(sz.a + sz.b * x0)}" x2="${sx(x1)}" y2="${sy(sz.a + sz.b * x1)}" stroke="#f59e0b" stroke-width="2.2"/>`);
    const cx = +sx(Math.log10(Math.max(1, row.tvl_usd))), cyF = +sy(Math.log10(Math.max(1, rec.fitted))), cyE = +sy(Math.log10(Math.max(1, rec.ev)));
    const anc = cx > W * 0.62 ? 'end' : 'start', lx = cx > W * 0.62 ? cx - 10 : cx + 10;
    p.push(`<line x1="${cx}" y1="${H - pB}" x2="${cx}" y2="${cyF}" stroke="#2dd4bf" stroke-dasharray="2 2" opacity="0.7"/><line x1="${cx}" y1="${cyF}" x2="${cx}" y2="${cyE}" stroke="#2dd4bf" stroke-width="2"/>`);
    p.push(`<circle cx="${cx}" cy="${cyF}" r="6.5" fill="none" stroke="#fbbf24" stroke-width="2"/><circle cx="${cx}" cy="${cyF}" r="3.2" fill="#fbbf24"/><circle cx="${cx}" cy="${cyE}" r="4.5" fill="#14b8a6" stroke="#080d18" stroke-width="1.2"/>`);
    p.push(`<text x="${lx}" y="${Math.max(pT + 11, cyF - 8)}" fill="#fbbf24" stroke="#080d18" stroke-width="3" paint-order="stroke" font-size="10.5" font-weight="700" text-anchor="${anc}">${esc(row.name)} fit ${usd(rec.fitted)}</text>`);
    p.push(`<text x="${lx}" y="${Math.min(H - pB - 4, cyE + 18)}" fill="#2dd4bf" stroke="#080d18" stroke-width="3" paint-order="stroke" font-size="10" font-weight="600" text-anchor="${anc}">EV ${usd(rec.implied)} (${(rec.odds * 100).toFixed(1)}% odds)</text></svg>`);
    const wrap = div('svgw');
    wrap.innerHTML = p.join('');
    return div('card',
      div('ch', h('h3', null, `Position on Empirical Size Curve (n=${sz.n_comps} Comps)`), h('span', 'mono', `slope b=${sz.b.toFixed(3)}`)),
      wrap,
      div('leg', ...[['#38bdf8', '128 traded comps'], ['#f59e0b', 'Huber curve (radar-3)'], ['#14b8a6', 'Implied EV (fit x odds)'], ['#647a9c', 'Dashed: starter 0.25x TVL']].map(([c, l]) => el('span', null, el('i', { class: 'ld', style: `background:${c}` }), l)))
    );
  }

  function renderDetail() {
    const row = D.rows.find((r) => r.slug === st.selected) || D.rows[0];
    const rec = recomputeRow(row, M), pl = computeFarmPlan(row, rec.ev), df = Math.abs(rec.implied - row.implied_value_usd), ok = df === 0;
    const pick = selBox('d-pick', 'Select protocol', D.rows.map((r) => opt(r.slug, `#${r.rank} ${r.name} (${usd(r.implied_value_usd)} \u00b7 ${r.verdict})`, row.slug)), (v) => { st.selected = v; writeHash(); render(); });
    const bar = div('dbar', div('dbar-l',
      el('button', { type: 'button', class: 'btn', text: '\u2190 Board', onclick: () => { st.tab = 'board'; writeHash(); render(); } }),
      el('h2', { style: 'font-size:17px', text: row.name }),
      h('span', 'pill p-amb mono', `Rank ${row.rank} (${row.rank_p10}-${row.rank_p90})`),
      cTag(row.cohort), h('span', 'pill', 'Records no token'), h('span', `vb2 v-${pl.verdict}`, `${pl.verdict} \u00b7 ${rt(pl.nph)}`)
    ), pick);

    const cNote = row.cohort === 'watchlist' ? 'House watchlist (>= $50M floor)' : row.cohort === 'off_watchlist_above_floor' ? 'Above $50M, off WL (parentProtocol omitted)' : 'Early pre-token (< $50M floor)';
    const modCard = div('card',
      div('ch', h('h3', null, 'Model Split & Live Browser Refit'), h('span', 'mono', `200-boot band: ${row.rank_p10}-${row.rank_p90}`)),
      div('eq',
        div('eqb', h('span', null, 'Fitted Size Value'), h('b', 'mono', usd(rec.fitted))), h('div', 'eqo', '\u00d7'),
        div('eqb', h('span', null, '12m Token Odds'), h('b', 'mono', `${(rec.odds * 100).toFixed(1)}%`)), h('div', 'eqo', '='),
        div('eqb ev', h('span', null, 'Implied EV'), h('b', 'mono', usd(rec.implied)))
      ),
      div('kvg',
        kv('TVL (log10)', `${usd(row.tvl_usd)} (${Math.log10(row.tvl_usd).toFixed(2)})`, 'mono'),
        kv('7d Change', pct(row.change_7d), `mono ${row.change_7d == null ? '' : row.change_7d >= 0 ? 'pos' : 'neg'}`),
        kv('Age (no token rec.)', `${age(row.age_days)}${row.listed_at ? ` (${row.listed_at})` : ''}`, 'mono'),
        kv('Category', row.category || 'Other'),
        kv(`Chains (${row.chains.length})`, row.chains.slice(0, 3).join(', ') + (row.chains.length > 3 ? ` +${row.chains.length - 3}` : '')),
        kv('Cohort', cNote)
      ),
      h('div', `refit mono${ok ? '' : ' bad'}`, `${ok ? 'BROWSER REFIT EXACT' : 'MISMATCH'}: recomputeRow() = $${intS(rec.fitted)} x ${(rec.odds * 100).toFixed(2)}% = $${intS(rec.implied)} vs board.json $${intS(row.implied_value_usd)} (diff $${df}).`)
    );

    const econCard = div('card',
      div('ch', h('h3', null, `Costed Farm Economics (${pl.chain} \u00b7 ${pl.tier})`), h('span', 'mono', `typical $${pl.gpt.toFixed(2)}/tx \u00b7 ${pl.txs} txs`)),
      div('eg', tile('Capital Tier', `$${pl.cap}`), tile('Est. Farmers', intS(pl.farmers)), tile('Exp. Gross', dl(pl.gross), 'pos'), tile('Gas + Time', dl(pl.gasTot + pl.tCost)), tile('Net / Hour', rt(pl.nph), pl.nph >= 5 ? 'pos' : pl.net >= 0 ? '' : 'neg')),
      h('div', 'ef mono', `Gross (5% x ${usd(rec.ev)} / ${intS(pl.farmers)}) = ${dl(pl.gross)} - Typical gas (${pl.txs} x $${pl.gpt.toFixed(2)}) ${dl(pl.gasTot)} - Time (${pl.mins}m @ $15/h) ${dl(pl.tCost)} = Net ${dl(pl.net)} (${rt(pl.nph)} \u2192 ${pl.verdict})`)
    );

    const stepsCard = div('card',
      div('ch', h('h3', null, '8-Step Concrete Farm Plan (Derived From Record)'), h('span', 'mono', `${pl.mins}m active \u00b7 ${pl.hold}d hold`)),
      el('ol', { class: 'steps' }, pl.steps.map((s, idx) =>
        el('li', { class: 'st' }, h('span', 'sn mono', String(idx + 1)), div('sb', h('b', null, s.k), h('p', null, s.s)),
          div('sm mono', h('span', s.g > 0 ? null : 'mut', s.g > 0 ? `$${s.g.toFixed(2)} (${s.tx}tx)` : '$0.00 gas'), h('span', 'mut', s.tl)))
      ))
    );

    return div(null, bar, div('dgrid', div('stk', modCard, renderSizeCurveSvg(row, rec)), div('stk', econCard, stepsCard)));
  }

  // ---------------- Tab 3: Live Tokens ----------------

  function renderLive() {
    const q = st.liveQ.trim().toLowerCase(), k = st.liveSort, d = st.liveDir;
    const val = (r) => (k === 'tvl' ? r.tvl_usd : k === 'ratio' ? r.ratio_actual_to_fit : k === 'name' ? r.name.toLowerCase() : r.mcap_usd);
    const list = D.live.filter((r) => !q || `${r.name} ${r.slug} ${r.symbol || ''} ${r.category || ''} ${(r.chains || []).join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => { const av = val(a), bv = val(b); return av < bv ? -d : av > bv ? d : a.slug < b.slug ? -1 : 1; });
    const srch = el('input', { type: 'search', class: 'inp', placeholder: 'Search traded comps...', value: st.liveQ, 'aria-label': 'Search live tokens' });
    srch.addEventListener('input', () => { st.liveQ = srch.value; render(); });
    const tb = el('tbody');
    for (const r of list) {
      tb.appendChild(el('tr', null,
        el('td', null, div('pc', div('pt', h('span', 'pn', r.name), r.symbol ? h('span', 'tag t-wl mono', r.symbol) : null), h('span', 'ps', `${r.category || 'Other'} \u00b7 ${r.chains?.[0] || 'Unknown'}`))),
        h('td', 'num', usd(r.tvl_usd)), h('td', `num ${r.change_7d == null ? 'mut' : r.change_7d >= 0 ? 'pos' : 'neg'}`, pct(r.change_7d)),
        el('td', { class: 'num', style: 'color:var(--bl);font-weight:700', text: usd(r.mcap_usd) }), h('td', 'num mut', usd(r.fitted_value_usd)),
        h('td', 'num', `${r.ratio_actual_to_fit.toFixed(2)}x`), el('td', null, h('span', 'pill p-bl', 'Market value'))
      ));
    }
    return div(null,
      div('ctrls', srch, h('span', 'ps', `Separated from pre-token rankings: observed DefiLlama market caps (n=${D.live_positive_mcap} positive comps used to fit radar-3; ${D.live_token_total - D.live_positive_mcap} other token protocols lack positive mcap).`), h('div', 'cr mono', `${list.length} / ${D.live.length}`)),
      tbl(el('tr', null, sortTh('liveSort', 'liveDir', 'name', 'Traded Protocol', false, render), sortTh('liveSort', 'liveDir', 'tvl', 'TVL', true, render), h('th', 'nc', '7d'), sortTh('liveSort', 'liveDir', 'mcap', 'Observed Mcap', true, render), h('th', 'nc', 'Size-Curve Fit'), sortTh('liveSort', 'liveDir', 'ratio', 'Actual / Fit', true, render), h('th', null, 'Basis')), tb)
    );
  }

  // ---------------- Tab 4: 758 Ledger ----------------

  function renderLedger() {
    const cards = div('lgrid', ...[
      ['Ranked Pre-Token Board', D.board_size, '40 watchlist + 20 off-WL >= $50M + 138 early < $50M'],
      ['Records Token (Separated)', D.live_token_total, '128 positive comps + 272 no mcap + 15 $0 + 1 neg sentinel'],
      ['Set Aside (Named Reasons)', D.set_aside_size, 'CEX, exchange-prefixed, bridge, liquid staking/restaking, versioned, wrapped'],
    ].map(([t, n, desc]) => div('kpi', h('span', 'kpi-l', t), h('span', 'kpi-v mono', `${n} / ${D.total_protocols} (${((n / D.total_protocols) * 100).toFixed(1)}%)`), h('span', 'kpi-s', desc))));

    const bb = el('tbody');
    const laneCls = (l) => (l === 'ranked' ? 'p-amb' : l === 'has_token' ? 'p-bl' : '');
    for (const b of D.ledger_buckets) {
      bb.appendChild(el('tr', { class: 'crw', onclick: () => { st.lLane = b.lane; st.lKey = b.key; render(); } },
        el('td', null, h('span', `pill ${laneCls(b.lane)}`, b.lane)), el('td', null, h('strong', null, b.label)),
        h('td', 'num', String(b.count)), h('td', 'num mut', `${((b.count / D.total_protocols) * 100).toFixed(1)}%`), h('td', 'mut', b.detail)
      ));
    }
    bb.appendChild(el('tr', { style: 'background:var(--surf2);font-weight:700' }, h('td', null, 'TOTAL'), h('td', null, 'Mutually exclusive reconciliation across full snapshot'), h('td', 'num pos', String(CHK.ls)), h('td', 'num pos', '100.0%'), h('td', 'pos', CHK.lOk ? 'Exact reconciliation: 758 = 758' : 'Mismatch')));

    const q = st.lQ.trim().toLowerCase();
    const ents = D.ledger_entries.filter((e) => (st.lLane === 'all' || e.lane === st.lLane) && (st.lKey === 'all' || e.key === st.lKey) && (!q || `${e.name} ${e.slug} ${e.category || ''} ${e.chain} ${e.reason}`.toLowerCase().includes(q)));
    const ls = el('input', { type: 'search', class: 'inp', placeholder: 'Search any of the 758 protocols...', value: st.lQ, 'aria-label': 'Search ledger' });
    ls.addEventListener('input', () => { st.lQ = ls.value; render(); });
    const lSel = selBox('l-lane', 'Ledger lane', [opt('all', 'All lanes (758)', st.lLane), opt('ranked', `Ranked (${D.board_size})`, st.lLane), opt('has_token', `Has token (${D.live_token_total})`, st.lLane), opt('set_aside', `Set aside (${D.set_aside_size})`, st.lLane)], (v) => { st.lLane = v; st.lKey = 'all'; render(); });

    const eb = el('tbody');
    for (const e of ents.slice(0, 120)) {
      eb.appendChild(el('tr', null, h('td', 'mono mut', e.rank ? `#${e.rank}` : '\u2014'), el('td', null, h('strong', null, e.name), h('span', 'ps', `  ${e.slug}`)), h('td', 'mut', `${e.category || 'Other'} \u00b7 ${e.chain}`), h('td', 'num', usd(e.tvl_usd)), el('td', null, h('span', `pill ${laneCls(e.lane)}`, e.lane)), h('td', 'mut', e.reason)));
    }
    return div(null, cards,
      tbl(el('tr', null, h('th', null, 'Lane'), h('th', null, 'Bucket'), h('th', 'nc', 'Count'), h('th', 'nc', 'Share'), h('th', null, 'Rule')), bb, div('phead', h('span', 'ptit', '758-Protocol Accounting Breakdown (Click any bucket to filter below)'), h('span', 'pill p-tl mono', `SUM = ${CHK.ls} / ${D.total_protocols}`))),
      div('ctrls', ls, lSel, st.lKey !== 'all' ? el('button', { type: 'button', class: 'btn', text: `Clear: ${st.lKey}`, onclick: () => { st.lKey = 'all'; render(); } }) : null, h('div', 'cr mono', `Showing ${Math.min(120, ents.length)} of ${ents.length}`)),
      tbl(el('tr', null, h('th', null, 'Rank'), h('th', null, 'Protocol'), h('th', null, 'Category / Chain'), h('th', 'nc', 'TVL'), h('th', null, 'Lane'), h('th', null, 'Reason')), eb)
    );
  }

  // ---------------- Main render ----------------

  function render() {
    const fid = document.activeElement?.id, pos = fid === 'f-q' ? document.activeElement.selectionStart : null;
    root.textContent = '';
    const shell = div('shell', renderHeader(), st.tab === 'detail' ? null : renderCover(), renderNav());
    if (st.tab === 'board') {
      const list = sortedRows(filteredRows());
      shell.appendChild(renderBoardControls(list.length));
      shell.appendChild(renderBoardTable(list));
      shell.appendChild(renderModelEvidence());
    } else if (st.tab === 'detail') shell.appendChild(renderDetail());
    else if (st.tab === 'live') shell.appendChild(renderLive());
    else shell.appendChild(renderLedger());
    shell.appendChild(el('footer', { class: 'foot' },
      h('span', null, `Token Radar (${D.model_version}) \u00b7 Zero network \u00b7 Zero hardcoded protocol names \u00b7 Empirical estimates, not guarantees.`),
      h('span', 'mono', `Snapshot ${D.as_of} \u00b7 ${D.total_protocols} protocols`)
    ));
    root.appendChild(shell);
    root.setAttribute('aria-busy', 'false');
    if (fid === 'f-q') { const inp = document.getElementById('f-q'); if (inp) { inp.focus(); if (pos != null) inp.setSelectionRange(pos, pos); } }
  }

  readHash();
  render();
})();
