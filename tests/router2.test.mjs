// Routing Engine 2.0 tests. Run: node tests/router2.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const R = createRequire(import.meta.url)('../src/router2.js');

let pass = 0, fail = 0;
const failures = [];
async function test(name, fn) {
  try { await fn(); pass++; console.log(`PASS ${name}`); }
  catch (e) { fail++; failures.push(name); console.log(`FAIL ${name}: ${e.message}`); }
}
const near = (a, b, eps = 0.001) => assert.ok(Math.abs(a - b) <= eps, `${a} !~= ${b}`);

// Base candidate: approved, chat, provably free, keyed.
const cand = (id, extra = {}) => ({
  id, providerId: `prov-${id}`, modelId: `model-${id}`, keyId: `key-${id}`,
  approved: true, chat: true, canBill: false, hasKey: true,
  contextTokens: 128000, maxOutputTokens: 8192, ...extra,
});
const req = (extra = {}) => ({ profile: 'general', estIn: 1000, maxOut: 500, ...extra });

/* T1 — scoring arithmetic + lane order (coding).
 * A free Q.80 ok40 fail2 ttft900 H.60 F.906
 * B free Q.88 ok3  fail2 ttft4000 H.20 F.940 unstable (penalty .10)
 * C limited Q.95 ok10 fail0 ttft2000 H.90 F.940
 * Expected S ~ .822 / .608 / .910; order A,B,C (free lane before limited,
 * even though C scores highest). */
await test('T1 arithmetic and lane order', () => {
  const A = cand('A', { q: 0.80, ok: 40, fail: 2, ttftMs: 900, headroom: 0.60, fit: 0.906 });
  const B = cand('B', { q: 0.88, ok: 3, fail: 2, ttftMs: 4000, headroom: 0.20, fit: 0.940, unstable: true });
  const C = cand('C', { q: 0.95, ok: 10, fail: 0, ttftMs: 2000, headroom: 0.90, fit: 0.940, limited: true });
  const r = req({ profile: 'coding' });
  const sA = R.score(A, r), sB = R.score(B, r), sC = R.score(C, r);
  console.log(`  T1 actual S: A=${sA.S.toFixed(6)} B=${sB.S.toFixed(6)} C=${sC.S.toFixed(6)}`);
  console.log(`  T1 components A: R=${sA.R.toFixed(6)} V=${sA.V.toFixed(6)} | B: R=${sB.R.toFixed(6)} V=${sB.V.toFixed(6)} pen=${sB.penalties} | C: R=${sC.R.toFixed(6)} V=${sC.V.toFixed(6)}`);
  near(sA.S, 0.822); near(sB.S, 0.608); near(sC.S, 0.910);
  assert.equal(sB.penalties, 0.10);
  const order = R.orderCandidates([C, B, A], r).map((x) => x.candidate.id);
  assert.deepEqual(order, ['A', 'B', 'C']);
});

await test('T2 429 failover to next route', async () => {
  const calls = [];
  const res = await R.route(req(), [cand('A', { q: 0.9 }), cand('B', { q: 0.5 })], {
    send: async (c) => {
      calls.push(c.id);
      if (c.id === 'A') throw { status: 429, code: 'rate_limit', retryAfterMs: 60000 };
      return { text: 'ok' };
    },
  });
  assert.equal(res.ok, true); assert.equal(res.routeId, 'B');
  assert.deepEqual(calls, ['A', 'B']); assert.equal(res.attempts, 2);
});

await test('T3 shared pool: 429 cools whole pool, sibling skipped', async () => {
  const calls = [];
  const A = cand('A', { q: 0.9, poolId: 'shared' });
  const B = cand('B', { q: 0.8, poolId: 'shared' });
  const C = cand('C', { q: 0.5, poolId: 'other' });
  const res = await R.route(req(), [A, B, C], {
    send: async (c) => {
      calls.push(c.id);
      if (c.id === 'A') throw { status: 429, retryAfterMs: 60000 };
      return { text: 'ok' };
    },
  });
  assert.equal(res.ok, true); assert.equal(res.routeId, 'C');
  assert.deepEqual(calls, ['A', 'C']); // B never called: same cooled pool
});

await test('T5 $0 ceiling: paid route never called', async () => {
  let calls = 0;
  const paid = cand('P', { canBill: true, priceInPerM: 3, priceOutPerM: 15 });
  assert.equal(R.reject(paid, req({ ceilingMicro: 0 })), 'CEILING');
  const res = await R.route(req({ ceilingMicro: 0 }), [paid], {
    send: async () => { calls++; return { text: 'ok' }; },
  });
  assert.equal(res.ok, false); assert.equal(calls, 0); assert.equal(res.attempts, 0);
});

await test('T7 restricted request: no external route, local serves', async () => {
  const calls = [];
  const ext = cand('E', { q: 0.99 }); // privacyOk not set
  const loc = cand('L', { q: 0.4, local: true, canBill: false, hasKey: false });
  assert.equal(R.reject(ext, req({ privacy: 'restricted' })), 'PRIVACY');
  assert.equal(R.reject(ext, req({ localOnly: true })), 'LOCAL_ONLY');
  const res = await R.route(req({ privacy: 'restricted' }), [ext, loc], {
    send: async (c) => { calls.push(c.id); return { text: 'ok' }; },
  });
  assert.equal(res.ok, true); assert.equal(res.routeId, 'L');
  assert.deepEqual(calls, ['L']);
});

await test('T8 pinned route: no fallback when it fails', async () => {
  const calls = [];
  const res = await R.route(req({ pinnedRouteId: 'B' }),
    [cand('A', { q: 0.99 }), cand('B', { q: 0.5 })], {
      send: async (c) => { calls.push(c.id); throw { status: 500, message: 'boom' }; },
    });
  assert.equal(res.ok, false); assert.deepEqual(calls, ['B']);
  assert.equal(R.reject(cand('A'), req({ pinnedRouteId: 'B' })), 'NOT_PINNED');
});

await test('T9 fallback list order wins over score/lane', async () => {
  const calls = [];
  const hi = cand('HI', { q: 0.99 });
  const first = cand('F1', { q: 0.3 });
  const second = cand('F2', { q: 0.2 });
  const res = await R.route(req({ fallbackRouteIds: ['F1', 'F2'] }), [hi, second, first], {
    send: async (c) => {
      calls.push(c.id);
      if (c.id === 'F1') throw { status: 503, message: 'down' };
      return { text: 'ok' };
    },
  });
  assert.equal(res.ok, true); assert.equal(res.routeId, 'F2');
  assert.deepEqual(calls, ['F1', 'F2']);
});

await test('T11 committed stream: no second attempt', async () => {
  const calls = [];
  const res = await R.route(req(), [cand('A', { q: 0.9 }), cand('B', { q: 0.5 })], {
    send: async (c) => {
      calls.push(c.id);
      throw { status: 500, message: 'stream broke', committed: true };
    },
  });
  assert.equal(res.ok, false); assert.equal(res.code, 'COMMITTED');
  assert.deepEqual(calls, ['A']);
});

await test('T13 bad request from 2 providers stops (BAD_REQUEST)', async () => {
  const calls = [];
  const mk = (id, q) => cand(id, { q });
  const res = await R.route(req(), [mk('A', 0.9), mk('B', 0.8), mk('C', 0.7)], {
    send: async (c) => { calls.push(c.id); throw { status: 400, message: 'malformed request body' }; },
  });
  assert.equal(res.ok, false); assert.equal(res.code, 'BAD_REQUEST');
  assert.deepEqual(calls, ['A', 'B']); // third provider never blamed
});

await test('T14 invalid key: second route serves', async () => {
  const calls = [];
  const state = R.createState();
  const res = await R.route(req(), [cand('A', { q: 0.9 }), cand('B', { q: 0.5 })], {
    state,
    send: async (c) => {
      calls.push(c.id);
      if (c.id === 'A') throw { status: 401, message: 'invalid api key' };
      return { text: 'ok' };
    },
  });
  assert.equal(res.ok, true); assert.equal(res.routeId, 'B');
  assert.deepEqual(calls, ['A', 'B']);
  assert.ok(state.keyDead.has('key-A'));
});

await test('T16 wait <=10s for reset, never wait 20s (fake clock)', async () => {
  // 8s reset: waits, retries same route, succeeds.
  let now = 1_000_000; const sleeps = []; let n = 0;
  const res = await R.route(req(), [cand('A')], {
    now: () => now,
    sleep: async (ms) => { sleeps.push(ms); now += ms; },
    send: async () => {
      n++;
      if (n === 1) throw { status: 429, resetAt: now + 8000 };
      return { text: 'ok' };
    },
  });
  assert.equal(res.ok, true); assert.equal(n, 2); assert.deepEqual(sleeps, [8000]);

  // 20s reset: no wait, no retry.
  now = 1_000_000; sleeps.length = 0; n = 0;
  const res2 = await R.route(req(), [cand('A')], {
    now: () => now,
    sleep: async (ms) => { sleeps.push(ms); now += ms; },
    send: async () => { n++; throw { status: 429, resetAt: now + 20000 }; },
  });
  assert.equal(res2.ok, false); assert.equal(n, 1); assert.deepEqual(sleeps, []);
});

/* ---- extra coverage (unnumbered; T4/T6/T10/T12/T15/T17-T22 definitions
 * were not in the task brief, so these are not claimed under those numbers) ---- */

await test('X1 reserve: all buckets or none, breaker claimed last', () => {
  const log = [];
  const store = {
    reserveBucket: (id) => { log.push(`reserve:${id}`); return id !== 'b2'; },
    releaseBucket: (id) => { log.push(`release:${id}`); },
    claimBreaker: () => { log.push('breaker'); return true; },
  };
  const c = cand('A', { buckets: [{ id: 'b1', kind: 'requests' }, { id: 'b2', kind: 'tokens' }] });
  const r1 = R.reserve(c, req(), store);
  assert.equal(r1.ok, false); assert.equal(r1.reason, 'BUCKET');
  assert.deepEqual(log, ['reserve:b1', 'reserve:b2', 'release:b1']); // rolled back, no breaker

  log.length = 0;
  const store2 = { ...store, reserveBucket: (id) => { log.push(`reserve:${id}`); return true; } };
  const r2 = R.reserve(c, req(), store2);
  assert.equal(r2.ok, true);
  assert.deepEqual(log, ['reserve:b1', 'reserve:b2', 'breaker']); // breaker last

  log.length = 0;
  const store3 = { ...store2, claimBreaker: () => { log.push('breaker'); return false; } };
  const r3 = R.reserve(c, req(), store3);
  assert.equal(r3.ok, false); assert.equal(r3.reason, 'BREAKER_OPEN');
  assert.deepEqual(log, ['reserve:b1', 'reserve:b2', 'breaker', 'release:b2', 'release:b1']);
});

await test('X2 costMicro arithmetic + unknown price + paid off', () => {
  const paid = cand('P', { canBill: true, priceInPerM: 3, priceOutPerM: 15, perRequestUsd: 0.001 });
  // marginIn=ceil(1000*1.15)=1150; ceil(1150*3 + 500*15 + 0.001*1e6)=ceil(3450+7500+1000)=11950
  assert.equal(R.costMicro(paid, req()), 11950);
  assert.equal(R.reject(paid, req({ allowPaid: false })), 'PAID_OFF');
  assert.equal(R.reject(cand('U', { canBill: true }), req()), 'UNKNOWN_PRICE');
  assert.equal(R.reject(cand('U2', {}), req()), null); // canBill false = free
  assert.equal(R.laneOf(cand('U3', { canBill: undefined })), 'paid'); // unknown billing = paid
  assert.equal(R.reject(paid, req({ ceilingMicro: 11949 })), 'CEILING');
  assert.equal(R.reject(paid, req({ ceilingMicro: 11950 })), null);
});

await test('X3 gates: approval/exclude/chat/capability/context/output/key/expiry/history', () => {
  const now = 1_000_000;
  assert.equal(R.reject(cand('A', { approved: false }), req(), { now }), 'NOT_APPROVED');
  assert.equal(R.reject(cand('A', { userState: 'exclude' }), req(), { now }), 'USER_EXCLUDED');
  assert.equal(R.reject(cand('A', { chat: false }), req(), { now }), 'NOT_CHAT');
  assert.equal(R.reject(cand('A', { capabilities: ['tools'] }),
    req({ requiredCapabilities: ['vision'] }), { now }), 'CAPABILITY');
  assert.equal(R.reject(cand('A', { contextTokens: 1000 }), req(), { now }), 'CONTEXT');
  assert.equal(R.reject(cand('A', { maxOutputTokens: 100 }), req(), { now }), 'OUTPUT_LIMIT');
  assert.equal(R.reject(cand('A', { hasKey: false }), req(), { now }), 'NO_KEY');
  assert.equal(R.reject(cand('A', { expiresAt: now - 1 }), req(), { now }), 'EXPIRED');
  assert.equal(R.reject(cand('A', { historyOk: false }), req({ hasHistory: true }), { now }), 'HISTORY');
});

await test('X4 include before default; urgent limited; local_first; hysteresis', () => {
  const now = 1_000_000;
  const def = cand('DEF', { q: 0.99 });
  const inc = cand('INC', { q: 0.3, userState: 'include' });
  assert.deepEqual(R.orderCandidates([def, inc], req(), { now }).map((x) => x.candidate.id), ['INC', 'DEF']);

  const limSoon = cand('SOON', { q: 0.4, limited: true, expiresAt: now + 3600e3 });
  const limLater = cand('LATER', { q: 0.99, limited: true, expiresAt: now + 200 * 3600e3 });
  const limUnstable = cand('UNST', { q: 0.99, limited: true, expiresAt: now + 3600e3, unstable: true });
  const order = R.orderCandidates([limLater, limUnstable, limSoon], req(), { now })
    .map((x) => x.candidate.id);
  assert.equal(order[0], 'SOON'); // urgent beats score; unstable is not urgent

  const loc = cand('LOC', { q: 0.3, local: true, hasKey: false });
  assert.equal(R.orderCandidates([def, loc], req({ localFirst: true }), { now })[0].candidate.id, 'LOC');
  assert.equal(R.orderCandidates([def, loc], req(), { now })[0].candidate.id, 'DEF');

  // Active route holds unless challenger beats it by >0.05.
  const active = cand('ACT', { q: 0.80, ok: 40, fail: 2, ttftMs: 900, headroom: 0.6, fit: 0.9 });
  const nearCh = cand('NEAR', { q: 0.83, ok: 40, fail: 2, ttftMs: 900, headroom: 0.6, fit: 0.9 });
  const farCh = cand('FAR', { q: 0.99, ok: 40, fail: 2, ttftMs: 100, headroom: 0.99, fit: 0.99 });
  const r = req({ profile: 'coding', activeRouteId: 'ACT' });
  assert.equal(R.orderCandidates([nearCh, active], r, { now })[0].candidate.id, 'ACT');
  assert.equal(R.orderCandidates([farCh, active], r, { now })[0].candidate.id, 'FAR');
});

await test('X5 max 6 attempts; 402/403/404/refusal/context-lowering', async () => {
  let n = 0;
  const many = Array.from({ length: 10 }, (_, i) => cand(`R${i}`, { q: 0.9 - i * 0.01 }));
  const res = await R.route(req(), many, {
    send: async () => { n++; throw { status: 500, message: 'down' }; },
  });
  assert.equal(res.ok, false); assert.equal(n, 6); assert.equal(res.code, 'MAX_ATTEMPTS');

  const st = R.createState();
  assert.equal(R.applyFailure(st, cand('A'), { status: 402 }, {}).code, 'BUDGET_EXHAUSTED');
  assert.equal(R.reject(cand('A'), req(), { state: st }), 'EXHAUSTED');
  assert.equal(R.applyFailure(st, cand('B'), { status: 403 }, {}).code, 'PAIR_BLOCKED');
  assert.equal(R.reject(cand('B'), req(), { state: st }), 'BLOCKED_PAIR');
  assert.equal(R.applyFailure(st, cand('C'), { status: 404 }, {}).code, 'ROUTE_DEAD');
  assert.equal(R.reject(cand('C'), req(), { state: st }), 'ROUTE_DEAD');
  assert.equal(R.applyFailure(st, cand('D'), { status: 400, code: 'content_filter' }, {}).action, 'RETURN');
  const ctx = R.applyFailure(st, cand('E', { contextTokens: 128000 }),
    { status: 400, message: 'maximum context length exceeded' }, { request: req() });
  assert.equal(ctx.code, 'CONTEXT_LOWERED');
  assert.ok(st.contextCaps.get('E') < 128000);
  const uns = R.applyFailure(st, cand('F'), { status: 422, message: 'unsupported parameter: tools' }, {});
  assert.equal(uns.code, 'UNSUPPORTED_SUSPECT');
});

await test('X6 score components: Q prior/no-prior, V unknown/fast, H/F defaults, empty penalty', () => {
  const now = 1_000_000;
  near(R._internals.quality({ quality: { prior: 0.8, pass: 10, total: 20 } }), (16 + 10) / 40, 1e-9);
  near(R._internals.quality({ quality: { pass: 10, total: 20 } }), 15 / 30, 1e-9);
  assert.equal(R._internals.velocity({}, req()), 0.5);
  near(R._internals.velocity({ ttftMs: 1500 }, req({ profile: 'fast' })), Math.exp(-1), 1e-9);
  assert.equal(R._internals.headroom({}), 0.5);
  near(R._internals.headroom({ buckets: [{ limit: 100, used: 80 }, { limit: 100, used: 10 }] }), 0.2, 1e-9);
  assert.equal(R._internals.fit({}, req()), 0);
  const s = R.score(cand('A', { q: 0.8, lastEmptyAt: now - 1000 }), req(), { now });
  assert.equal(s.penalties, 0.05);
  const s2 = R.score(cand('A', { q: 0.8, lastEmptyAt: now - 601000 }), req(), { now });
  assert.equal(s2.penalties, 0);
});

console.log(`\n${pass} PASS, ${fail} FAIL${failures.length ? ' — failed: ' + failures.join(', ') : ''}`);
process.exit(fail ? 1 : 0);
