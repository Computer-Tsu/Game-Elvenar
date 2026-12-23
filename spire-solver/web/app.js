/* Spire solver page: state, rendering and events. Engine lives in engine.js (Spire). */
(function () {
  'use strict';
  var NAMES = ['Gold', 'Tools', 'Planks', 'Marble', 'Scrolls', 'Silk', 'Elixir'];
  var ALIAS = { gold: 'Gold', gp: 'Gold', coin: 'Gold', coins: 'Gold', g: 'Gold', tool: 'Tools', tools: 'Tools', plank: 'Planks', planks: 'Planks', wood: 'Planks', marb: 'Marble', marble: 'Marble', steel: 'Steel',
    scroll: 'Scrolls', scrolls: 'Scrolls', crys: 'Crystal', crystal: 'Crystal', crystals: 'Crystal', cryst: 'Crystal', gem: 'Gems', gems: 'Gems', silk: 'Silk', pot: 'Elixir', potn: 'Elixir', potion: 'Elixir', potions: 'Elixir', elix: 'Elixir', elixir: 'Elixir', dust: 'Dust', 'magic dust': 'Dust' };
  function canon(t) { var k = String(t || '').trim().toLowerCase(); return ALIAS[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : ''); }
  function parseGuess(text, lens) {
    var raw = String(text).trim(), compact = raw.replace(/[\s,;-]+/g, '');
    if (/^[a-g]+$/i.test(compact) && lens.indexOf(compact.length) >= 0 && !/\s/.test(raw) || (/^[a-g]+$/i.test(compact) && /^[a-g](\s*[,;-]?\s*[a-g])*$/i.test(raw) && lens.indexOf(compact.length) >= 0 && raw.split(/[\s,;-]+/).every(function (x) { return x.length === 1; }))) {
      var m = compact.toUpperCase().split('').map(function (c) { return c.charCodeAt(0) - 65; });
      if (m.every(function (x) { return x < st.K; })) return m;
      return null;
    }
    var toks = raw.split(/[\s,;]+/).filter(Boolean), mapped = toks.map(matchOpt);
    if (lens.indexOf(toks.length) >= 0 && mapped.every(function (x) { return x >= 0; })) return mapped;
    return null;
  }
  function matchOpt(tok) {
    tok = String(tok).trim().toLowerCase(); if (!tok) return -1;
    if (/^[1-7]$/.test(tok)) return +tok - 1 < st.K ? +tok - 1 : -1;
    var c = canon(tok).toLowerCase(), i;
    for (i = 0; i < st.K; i++) if (nm(i).toLowerCase() === c) return i;
    for (i = 0; i < st.K; i++) if (nm(i).toLowerCase().indexOf(tok) === 0) return i;
    return -1;
  }
  var W_LEVEL = [1, 6, 25], LEVEL_LABEL = ['Plenty', 'Low', 'Very low'];
  var KEY = 'spire-solver-settings-v1';
  var busy = false, progress = 0, st = fresh();

  function fresh() {
    return { K: 5, names: NAMES.slice(), low: [0, 0, 0, 0, 0, 0, 0], auto: true, pct: 70,
      restarts: 0, turns: [], ana: null, final: null, chkSel: [], chk: null, note: '',
      have: ['', '', '', '', '', '', ''], cost: ['', '', '', '', '', '', ''] };
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pc(x) { return (x * 100).toFixed(1) + '%'; }
  function num(n) { return n.toLocaleString('en-US'); }
  /* Per-encounter stock: optional "I have" and "cost per slot" per resource. Never saved between visits. */
  function parseAmt(v) {
    var t = String(v == null ? '' : v).replace(/[,\s]/g, '').toLowerCase(), m = /^(\d*\.?\d+)([kmb]?)$/.exec(t);
    if (!m) return null;
    return parseFloat(m[1]) * ({ '': 1, k: 1e3, m: 1e6, b: 1e9 })[m[2]];
  }
  function fmtAmt(n) { return Math.round(n).toString(); }
  function placements(i) {
    var h = parseAmt(st.have[i]), c = parseAmt(st.cost[i]);
    return h != null && c != null && c > 0 ? h / c : null;
  }
  /* Weight used to break ties between equally good guesses: higher = spend it less.
     The fewer placements you can still afford, the heavier it is (20 / placements, from 1 to 60).
     A Low / Very low pill can raise it further. Blank stock means the pill alone decides. */
  function weightOf(i) {
    var pw = W_LEVEL[st.low[i]], L = placements(i);
    if (L == null) return pw;
    return Math.max(pw, Math.min(60, Math.max(1, 20 / Math.max(L, 0.34))));
  }
  function weights() { var w = []; for (var i = 0; i < st.K; i++) w.push(weightOf(i)); return w; }
  function haveAnyStock() { for (var i = 0; i < st.K; i++) if (placements(i) != null) return true; return false; }
  function chargeTurn(t) {
    var turn = st.turns[t]; if (turn.charged) return;
    Spire.unsolvedBefore(st.turns, t).forEach(function (s) {
      var o = turn.guess[s], h = parseAmt(st.have[o]), c = parseAmt(st.cost[o]);
      if (h != null && c != null) st.have[o] = fmtAmt(Math.max(0, h - c));
    });
    turn.charged = true;
  }
  function spendHtml(guessU, U) {
    if (!haveAnyStock()) return '';
    var cnt = {}, i, h = '', warn = [], after = [];
    U.forEach(function (s, k) { cnt[guessU[k]] = (cnt[guessU[k]] || 0) + 1; });
    for (i = 0; i < st.K; i++) {
      var L = placements(i); if (L == null) continue;
      var n = cnt[i] || 0, left = L - n;
      after.push(nm(i) + ' ' + (left < 10 ? left.toFixed(1) : Math.round(left)));
      if (n > L + 1e-9) warn.push('<b>' + esc(nm(i)) + '</b>: this guess needs ' + n + ' placement' + (n > 1 ? 's' : '') + ' but you can afford about ' + L.toFixed(1) + '.');
      else if (n > 0 && n >= 0.5 * L) warn.push('<b>' + esc(nm(i)) + '</b>: uses ' + n + ' of your ~' + L.toFixed(1) + ' placements, over half of what is left.');
    }
    h = '<p class="hint">Placements left after this guess: ' + after.join(', ') + '.</p>';
    warn.forEach(function (x) { h += '<p class="warn">' + x + '</p>'; });
    return h;
  }
  function nm(i) { return st.names[i] && st.names[i].trim() ? st.names[i].trim() : 'Option ' + (i + 1); }

  function saveSettings() {
    try { localStorage.setItem(KEY, JSON.stringify({ K: st.K, names: st.names, low: st.low, auto: st.auto, pct: st.pct })); } catch (e) {}
  }
  function loadSettings() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.K >= 3 && s.K <= 7) { st.K = s.K; st.names = s.names || st.names; st.low = s.low || st.low; st.auto = s.auto !== false; st.pct = s.pct || 70; }
    } catch (e) {}
  }


  function within(p, q) { return p >= 1 ? 1 : Math.max(1, Math.ceil(Math.log(1 - q) / Math.log(1 - p))); }
  function pctTxt(p) { if (p < 0.001) return '<0.1%'; return (p * 100).toFixed(p < 0.1 ? 1 : 0) + '%'; }
  function openersTxt(x) { return x < 10 ? x.toFixed(1) : String(Math.round(x)); }
  function goldPerOpener() {
    var g = Spire.opener(st.K, weights()).guess, n = 0, i;
    for (i = 0; i < 5; i++) if (g[i] === 0 && /^(gold|coins?|gp)$/i.test(nm(0))) n++;
    return n * 14000 * (st.K - 2);
  }
  function reopenHtml(cur) {
    var ks = Spire.keeperStats(st.K, cur + 1e-6), h;
    if (!(ks.p > 0)) return '<div class="reopen"><b>Reopener odds</b><p>No fresh opener does better than ' + pc(cur) + ' at ' + st.K + ' options. Continuing is the best you can do.</p></div>';
    var g = goldPerOpener(), p = ks.p, n50 = within(p, 0.5), n90 = within(p, 0.9);
    h = '<div class="reopen"><b>If you reopen</b><p>' + pctTxt(p) + ' of fresh openers beat this ' + pc(cur) + '. Expect about ' + openersTxt(ks.openers) + ' opener' + (ks.openers > 1.05 ? 's' : '') + ' to get one (' + n50 + ' or fewer half the time, ' + n90 + ' or fewer 90% of the time). Those better openers average ' + pc(ks.avg) + ' to win.</p>';
    if (g) h += '<p>Gold at risk: about ' + num(Math.round(ks.openers * g)) + ' for the expected ' + openersTxt(ks.openers) + ' openers (' + num(g) + ' each, up to ' + num(n90 * g) + ' in a 90% case).</p>';
    return h + '</div>';
  }


  function thrNow() { return st.auto ? Spire.TABLES[st.K].fresh : st.pct / 100; }
  function renderChart() {
    var el = $('chartbody'); if (!el || !window.CLASSES) return;
    var rows = window.CLASSES[st.K] || [], thr = thrNow(), cur = null, t0 = st.turns[0];
    if (t0 && t0.fb.every(function (x) { return x; })) cur = { c: t0.fb.filter(function (x) { return x === 'C'; }).length, w: t0.fb.filter(function (x) { return x === 'W'; }).length, n: t0.fb.filter(function (x) { return x === 'N'; }).length };
    var h = '<p class="hint">Opener results for ' + st.K + ' options, counted by letters (order does not matter). Green = continue at your bar of ' + pc(thr) + (st.auto ? ' (a fresh game)' : '') + '; red = restart. Odds assume the suggested opener and a plentiful supply of every resource.</p><table class="ctab"><thead><tr><th>Result</th><th>Seen</th><th>Win if you continue</th><th></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var keep = r.lo >= thr - 1e-9, mixed = r.lo < thr - 1e-9 && r.hi >= thr - 1e-9;
      var lab = (r.c ? r.c + 'C ' : '') + (r.w ? r.w + 'W ' : '') + (r.n ? r.n + 'N' : '');
      var win = r.lo === r.hi ? pc(r.lo) : pc(r.lo) + ' to ' + pc(r.hi);
      var me = cur && cur.c === r.c && cur.w === r.w && cur.n === r.n;
      h += '<tr class="' + (keep ? 'keep' : mixed ? 'mix' : 'rest') + (me ? ' me' : '') + '"><td><b>' + lab.trim() + '</b>' + (me ? ' <small>yours</small>' : '') + '</td><td>' + pctTxt(r.p) + '</td><td>' + win + '</td><td>' + (keep ? 'Continue' : mixed ? 'Depends' : 'Restart') + '</td></tr>';
    });
    el.innerHTML = h + '</tbody></table><p class="hint">Depends means the same letter counts can win at different odds by which slots they fall in. The game screen gives the exact answer for your result.</p>';
  }

  function blankFb() { return [null, null, null, null, null]; }
  function newGame(keepRestarts, clearStock) {
    var o;
    if (clearStock) { st.have = ['', '', '', '', '', '', '']; st.cost = ['', '', '', '', '', '', '']; }
    o = Spire.opener(st.K, weights());
    st.turns = [{ guess: o.guess, fb: blankFb(), leftOut: o.leftOut }];
    st.ana = null; st.final = null; st.chk = null; st.chkSel = []; st.note = '';
    if (!keepRestarts) st.restarts = 0;
  }
  function refreshOpener() {
    var fresh1 = st.turns.length === 1 && lastTurn().fb.every(function (x) { return !x; });
    if (fresh1) { var o = Spire.opener(st.K, weights()); st.turns = [{ guess: o.guess, fb: blankFb(), leftOut: o.leftOut }]; }
  }
  function unsolvedNow() { return Spire.unsolvedBefore(st.turns, st.turns.length - 1); }
  function lastTurn() { return st.turns[st.turns.length - 1]; }
  function turnResolved(t) {
    var U = Spire.unsolvedBefore(st.turns, t);
    for (var i = 0; i < U.length; i++) if (!st.turns[t].fb[U[i]]) return false;
    return true;
  }
  function stage() { return st.turns.length === 1 ? 'Opener' : 'Turn ' + st.turns.length; }

  /* ---------- analysis ---------- */
  async function analyze() {
    var t = st.turns.length - 1, U = unsolvedNow(), turn = lastTurn(), s;
    for (s = 0; s < 5; s++) if (U.indexOf(s) < 0) turn.fb[s] = 'C';
    if (!turnResolved(t)) { st.note = 'Enter a result for every open slot first.'; render(); return; }
    st.note = '';
    chargeTurn(t); renderSetup();
    var all = Spire.allAnswers(st.K), S = Spire.filterAnswers(st.K, st.turns, all);
    var total = Math.pow(st.K, 5), Uafter = Spire.unsolvedBefore(st.turns, st.turns.length);
    var prev = t === 0 ? total : st.ana && st.ana.remaining ? st.ana.remaining : total;
    var ana = { t: t, total: total, prev: prev, remaining: S.length, kind: '' };
    if (!S.length) { ana.kind = 'error'; st.ana = ana; render(); return; }
    if (!Uafter.length) {
      ana.kind = 'won'; st.final = 'won'; st.ana = ana; render(); return;
    }
    if (t >= 2) { ana.kind = 'lost'; st.final = 'lost'; st.ana = ana; render(); return; }
    var w = weights();
    if (t === 0) {
      busy = true; progress = 0; render();
      var best = await Spire.bestGuess(S, Uafter, st.K, w, function (f) { progress = f; updateProgress(); });
      busy = false;
      var fresh = Spire.TABLES[st.K].fresh, thr = st.auto ? fresh : st.pct / 100;
      var ks = Spire.keeperStats(st.K, thr);
      ana.kind = 'turn2'; ana.best = best; ana.fresh = fresh; ana.thr = thr; ana.keeper = ks;
      ana.decision = best.win >= thr - 1e-9 ? 'continue' : 'restart';
      ana.near = Math.abs(best.win - thr) <= 0.012;
      ana.U = Uafter;
    } else {
      var cands = Spire.candidates(S, Uafter, w);
      ana.kind = 'turn3'; ana.U = Uafter; ana.cands = cands.slice(0, 8); ana.nCands = cands.length;
      ana.win = 1 / cands.length;
      ana.stoneSlot = -1;
      for (var j = 0; j < Uafter.length; j++) {
        var seen = {}, cnt = 0;
        cands.forEach(function (c) { var v = c.guess[j]; if (!seen[v]) { seen[v] = 1; cnt++; } });
        if (cnt === cands.length && cands.length > 1) { ana.stoneSlot = Uafter[j]; break; }
      }
    }
    st.ana = ana; st.chk = null; st.chkSel = [];
    saveSettings(); render();
  }

  function playNext(guessU) {
    var t = st.turns.length - 1, U = Spire.unsolvedBefore(st.turns, t + 1), g = [], fb = blankFb();
    var prev = lastTurn().guess;
    for (var s = 0; s < 5; s++) {
      var idx = U.indexOf(s);
      if (idx >= 0) g.push(guessU[idx]); else { g.push(prev[s]); fb[s] = 'C'; }
    }
    st.turns.push({ guess: g, fb: fb });
    st.ana = null; st.chk = null; st.chkSel = [];
    saveSettings(); render();
  }

  function parseTyped(text) {
    var L = text.toUpperCase().replace(/[^CWN]/g, '').split(''), U = unsolvedNow(), turn = lastTurn();
    if (L.length === 5) { U.forEach(function (s) { turn.fb[s] = L[s]; }); return true; }
    if (L.length === U.length) { U.forEach(function (s, i) { turn.fb[s] = L[i]; }); return true; }
    return false;
  }

  function logText() {
    var out = ['Spire game, ' + st.K + ' options: ' + st.names.slice(0, st.K).map(function (n, i) { return nm(i); }).join(', ')];
    if (st.restarts) out.push('Restarts before this game: ' + st.restarts);
    st.turns.forEach(function (t, i) {
      var fb = t.fb.map(function (x) { return x || '?'; }).join('');
      out.push((i === 0 ? 'Opener' : 'Turn ' + (i + 1)) + ': ' + t.guess.map(nm).join(', ') + ' -> ' + fb);
    });
    if (st.ana && st.ana.remaining) out.push('Answers still possible: ' + st.ana.remaining + ' of ' + num(st.ana.total));
    if (st.final) out.push('Result: ' + st.final);
    return out.join('\n');
  }

  /* ---------- rendering ---------- */
  function chip(slot, name, fb, solved) {
    return '<span class="chip ' + (fb ? 'fb-' + fb : '') + '"><b>' + (slot + 1) + '</b>' + esc(name) + (fb ? '<i>' + fb + '</i>' : '') + '</span>';
  }

  function plcText(i) { var L = placements(i); return L == null ? '' : '\u2248 ' + (L < 10 ? L.toFixed(1) : Math.round(L)) + ' placements'; }
  function renderSetup() {
    var h = '<div class="seg" role="group" aria-label="Number of options">';
    for (var k = 3; k <= 7; k++) h += '<button class="segbtn' + (k === st.K ? ' on' : '') + '" data-act="setK" data-k="' + k + '">' + k + '</button>';
    h += '</div><p class="hint">Options this encounter offers per slot. Tap the pill to mark a resource you are low on. Optional: type what you have and the cost per slot for this encounter (e.g. 5.5k, 990). The solver then spends the resources you can best afford when guesses are equally good, leaves the scarcest out of 6 and 7 option openers, and warns if a guess would drain one. Stock is for this encounter only and is not saved.</p><div class="opts">';
    for (var i = 0; i < st.K; i++) {
      h += '<div class="optrow"><span class="optn">' + (i + 1) + '</span><input class="optin" list="goods" id="opt' + i + '" data-i="' + i + '" value="' + esc(st.names[i]) + '" autocomplete="off" aria-label="Resource ' + (i + 1) + '">' +
        '<button class="pill lvl' + st.low[i] + '" data-act="cycleLow" data-i="' + i + '">' + LEVEL_LABEL[st.low[i]] + '</button></div>' +
        '<div class="stockrow"><input class="num" inputmode="decimal" data-i="' + i + '" data-f="have" placeholder="I have" value="' + esc(st.have[i]) + '" autocomplete="off" aria-label="' + esc(nm(i)) + ' you have">' +
        '<input class="num" inputmode="decimal" data-i="' + i + '" data-f="cost" placeholder="Cost per slot" value="' + esc(st.cost[i]) + '" autocomplete="off" aria-label="' + esc(nm(i)) + ' cost per slot"><span class="plc" id="plc' + i + '">' + plcText(i) + '</span></div>';
    }
    h += '</div>';
    var fr = Spire.TABLES[st.K].fresh;
    h += '<div class="risk"><label class="chk"><input type="checkbox" id="auto" ' + (st.auto ? 'checked' : '') + '> <span>Auto: restart when a fresh game is better (' + pc(fr) + ' at ' + st.K + ' options)</span></label>';
    h += '<div class="slider ' + (st.auto ? 'off' : '') + '"><div class="sl-top"><span>Continue only if win chance is at least</span><b id="pctv">' + st.pct + '%</b></div>' +
      '<input type="range" id="pct" min="20" max="100" step="1" value="' + st.pct + '" ' + (st.auto ? 'disabled' : '') + ' aria-label="Minimum win chance to continue">' +
      '<div class="sl-ends"><span>Play most openers</span><span>Only near-certain</span></div></div>';
    if (!st.auto) {
      var ks = Spire.keeperStats(st.K, st.pct / 100);
      h += '<p class="hint" id="riskhint">' + (ks.p > 0 ? 'About ' + (ks.p * 100).toFixed(ks.p < 0.1 ? 1 : 0) + '% of fresh openers reach this bar, so expect about ' + (ks.openers < 10 ? ks.openers.toFixed(1) : Math.round(ks.openers)) + ' openers per keeper. Keepers average ' + pc(ks.avg) + '.' : 'No opener reaches this bar at ' + st.K + ' options. Lower it.') + '</p>';
    }
    h += '</div>';
    $('setupbody').innerHTML = h;
  }

  function riskHintUpdate() {
    var el = $('riskhint'); if (!el) return;
    var ks = Spire.keeperStats(st.K, st.pct / 100);
    el.textContent = ks.p > 0 ? 'About ' + (ks.p * 100).toFixed(ks.p < 0.1 ? 1 : 0) + '% of fresh openers reach this bar, so expect about ' + (ks.openers < 10 ? ks.openers.toFixed(1) : Math.round(ks.openers)) + ' openers per keeper. Keepers average ' + pc(ks.avg) + '.' : 'No opener reaches this bar at ' + st.K + ' options. Lower it.';
  }

  function entryHtml() {
    var t = st.turns.length - 1, turn = lastTurn(), U = unsolvedNow(), h = '';
    if (st.final) return '';
    if (t === 0) h += spendHtml(turn.guess, [0, 1, 2, 3, 4]);
    h += '<div class="entry">';
    for (var s = 0; s < 5; s++) {
      var solved = U.indexOf(s) < 0;
      h += '<div class="slotrow' + (solved ? ' done' : '') + '"><div class="sl"><b>Slot ' + (s + 1) + '</b><span>' + esc(nm(turn.guess[s])) + '</span></div>';
      if (solved) h += '<div class="solvedtag">Solved</div>';
      else {
        h += '<div class="cwn">';
        ['C', 'W', 'N'].forEach(function (L) {
          h += '<button class="cw ' + L + (turn.fb[s] === L ? ' on' : '') + '" data-act="fb" data-s="' + s + '" data-v="' + L + '" aria-pressed="' + (turn.fb[s] === L) + '" aria-label="' + L + ' for slot ' + (s + 1) + '">' + L + '</button>';
        });
        h += '</div>';
      }
      h += '</div>';
    }
    h += '</div><div class="legend"><b class="lc">C</b> correct <b class="lw">W</b> wrong person <b class="ln">N</b> nobody needs it</div>';
    h += '<div class="typed"><input id="typed" placeholder="or type results, e.g. ' + (U.length === 5 ? 'NWWWN' : 'CWN') + '" autocomplete="off" autocapitalize="characters" aria-label="Type results"><button class="btn ghost" data-act="typed">Apply</button></div>';
    if (t === 0) h += '<div class="typed"><input id="typedo" placeholder="played a different opener? ABCDB" autocomplete="off" aria-label="Type the opener you played"><button class="btn ghost" data-act="typedopen">Set</button></div>';
    h += '<button class="btn primary" data-act="analyze"' + (busy ? ' disabled' : '') + '>' + (t === 0 ? 'Check opener result' : 'Check turn ' + (t + 1) + ' result') + '</button>';
    if (st.note) h += '<p class="warn">' + esc(st.note) + '</p>';
    return h;
  }

  function turnsHtml() {
    var h = '';
    st.turns.forEach(function (t, i) {
      var cur = i === st.turns.length - 1 && !st.final && !(st.ana && st.ana.t === i && st.ana.kind !== 'error' && i === st.turns.length - 1 && false);
      h += '<div class="turn"><div class="th"><b>' + (i === 0 ? 'Opener' : 'Turn ' + (i + 1)) + '</b>';
      if (i === 0 && t.leftOut && t.leftOut.length) h += '<span class="left">left out: ' + t.leftOut.map(function (x) { return esc(nm(x)); }).join(', ') + '</span>';
      h += '</div><div class="chips">';
      var Ui = Spire.unsolvedBefore(st.turns, i);
      t.guess.forEach(function (g, s) {
        var solvedBefore = Ui.indexOf(s) < 0;
        h += chip(s, nm(g), solvedBefore ? '' : t.fb[s], solvedBefore);
      });
      h += '</div></div>';
    });
    return h;
  }

  function anaHtml() {
    var a = st.ana; if (!a) return '';
    var h = '<div class="ana">';
    var elim = a.prev - a.remaining;
    if (a.kind === 'error') return h + '<p class="warn">No possible answer fits those results. Check each slot against the game. A common slip: a slot solved this turn counts as solved, and W means a slot that is still open wants it.</p></div>';
    h += '<div class="counts"><div><span>possible before</span><b>' + num(a.prev) + '</b></div><div class="arr">to</div><div><span>possible now</span><b>' + num(a.remaining) + '</b></div><div><span>eliminated</span><b>' + num(elim) + '</b></div></div>';
    if (a.kind === 'won') h += '<p class="verdict win">Solved. Nothing left to guess.</p>';
    else if (a.kind === 'lost') h += '<p class="verdict lose">Out of turns. Logged as a loss.</p>';
    else if (a.kind === 'turn2') {
      var b = a.best, isC = a.decision === 'continue';
      h += '<div class="verdict ' + (isC ? 'win' : 'lose') + '"><div class="vbig">' + (isC ? 'Continue' : 'Restart') + (a.near ? ' <small>close call</small>' : '') + '</div>' +
        '<div class="vnums"><div><span>Win chance if you continue</span><b>' + pc(b.win) + '</b></div><div><span>Your bar' + (st.auto ? ' (fresh game)' : '') + '</span><b>' + pc(a.thr) + '</b></div></div></div>';
      h += '<p class="expl">The best turn 2 splits the ' + num(a.remaining) + ' remaining answers into ' + b.k + ' different outcomes. The biggest group left after it has ' + b.maxGroup + ' answer' + (b.maxGroup === 1 ? '' : 's') + '. You win when turn 3 can single out the answer, which is ' + b.k + ' of ' + a.remaining + ' cases.</p>';
      if (isC) {
        h += '<div class="guess"><div class="gh">Turn 2 guess</div><div class="chips">';
        var Uu = a.U;
        for (var s = 0; s < 5; s++) {
          var idx = Uu.indexOf(s);
          h += idx >= 0 ? chip(s, nm(b.guess[idx]), '') : '<span class="chip solved"><b>' + (s + 1) + '</b>solved</span>';
        }
        h += '</div><p class="hint">' + (Uu.every(function (_, i) { return weightOf(b.guess[i]) <= 1.0001; }) ? 'Uses only plentiful resources.' : 'Spends ' + Uu.filter(function (_, i) { return weightOf(b.guess[i]) > 1.0001; }).length + ' placement(s) of a resource you marked low or are short of; no cheaper guess has the same odds.') + '</p>' + (b.wrong > 0 ? '<p class="hint">' + b.wrong + ' placement' + (b.wrong > 1 ? 's are' : ' is') + ' already known to be wrong for its slot; no guess without that does as well.</p>' : '') +
          spendHtml(b.guess, Uu) + '<button class="btn primary" data-act="play">Play this guess</button></div>';
      } else {
        h += '<p class="expl">Restarting before round 2 keeps your streak and costs only the opener goods. ';
        if (a.keeper && a.keeper.p > 0) h += 'About ' + (a.keeper.p * 100).toFixed(a.keeper.p < 0.1 ? 1 : 0) + '% of fresh openers reach your bar (' + pc(a.thr) + '), roughly ' + (a.keeper.openers < 10 ? a.keeper.openers.toFixed(1) : Math.round(a.keeper.openers)) + ' openers per keeper, and keepers average ' + pc(a.keeper.avg) + '.';
        else h += 'No opener reaches that bar at ' + st.K + ' options; lower it in Setup.';
        h += '</p><button class="btn primary" data-act="restart">Restart with a new opener</button>' +
          '<button class="btn ghost" data-act="forceplay">Continue anyway</button>';
      }
      h += reopenHtml(b.win);
      h += checkHtml(a);
    } else if (a.kind === 'turn3') {
      h += '<div class="verdict ' + (a.nCands === 1 ? 'win' : 'lose') + '"><div class="vbig">' + (a.nCands === 1 ? 'Certain win' : '1 in ' + a.nCands) + '</div><div class="vnums"><div><span>Win chance on turn 3</span><b>' + pc(a.win) + '</b></div></div></div>';
      h += '<div class="guess"><div class="gh">Turn 3 guess' + (a.nCands > 1 ? ' (cheapest of ' + a.nCands + ' possible answers)' : '') + '</div><div class="chips">';
      var c0 = a.cands[0].guess;
      for (var s2 = 0; s2 < 5; s2++) {
        var ix = a.U.indexOf(s2);
        h += ix >= 0 ? chip(s2, nm(c0[ix]), '') : '<span class="chip solved"><b>' + (s2 + 1) + '</b>solved</span>';
      }
      h += '</div>';
      if (a.nCands > 1) {
        h += '<p class="expl">' + a.nCands + ' answers still fit, so this turn is a guess. ' + (a.stoneSlot >= 0 ? 'A Spectral Stone on slot ' + (a.stoneSlot + 1) + ' separates every one of them, so the stone would make it certain if the game shows you what the slot needed.' : 'Every slot has at least two possible answers here.') + '</p>';
        h += '<details class="alts"><summary>See the possible answers</summary>';
        a.cands.forEach(function (c) {
          h += '<div class="chips alt">';
          a.U.forEach(function (s, i) { h += chip(s, nm(c.guess[i]), ''); });
          h += '</div>';
        });
        h += '</details>';
      }
      h += spendHtml(c0.slice ? c0 : c0, a.U) + '<p class="hint">Enter the result below after you play it.</p></div>';
      h += checkHtml(a);
    }
    return h + '</div>';
  }

  function checkHtml(a) {
    var U = a.U, h = '<details class="check"><summary>Check any guess (compare the wizard or your own)</summary>';
    h += '<p class="hint">Pick what you would play in each open slot. I score it against the ' + num(a.remaining) + ' answers that still fit.</p><div class="chk">';
    U.forEach(function (s, i) {
      var cur = st.chkSel[s] !== undefined ? st.chkSel[s] : (a.best ? a.best.guess[i] : 0);
      h += '<label class="sel"><span>Slot ' + (s + 1) + '</span><select data-act="chksel" data-s="' + s + '">';
      for (var o = 0; o < st.K; o++) h += '<option value="' + o + '"' + (o === cur ? ' selected' : '') + '>' + esc(nm(o)) + '</option>';
      h += '</select></label>';
    });
    h += '</div><div class="typed"><input id="typedg" placeholder="or type: ' + 'ABCDA'.slice(0, U.length) + ' or names" autocomplete="off" aria-label="Type a guess"><button class="btn ghost" data-act="typedg">Use</button></div><button class="btn ghost" data-act="evalchk">Score this guess</button>';
    if (st.chk) {
      var c = st.chk;
      h += '<div class="chkres"><b>' + pc(c.win) + '</b> win chance. It splits the ' + num(c.total) + ' answers into ' + c.k + ' outcomes' +
        (a.kind === 'turn2' ? '; the best guess gets ' + a.best.k + ' (' + pc(a.best.win) + ').' : '.') +
        (a.kind === 'turn2' ? (c.k >= a.best.k ? ' That matches the best possible.' : ' That gives up ' + ((a.best.win - c.win) * 100).toFixed(1) + ' points.') : '') + '</div>' +
        '<button class="btn ghost" data-act="usechk">I will play this one</button>';
    }
    return h + '</details>';
  }

  function render() {
    var g = $('gamebody');
    if (!st.turns.length) newGame(true);
    var h = '<div class="gbar"><div><b>' + st.K + ' options</b>' + (st.restarts ? ' · ' + st.restarts + ' restart' + (st.restarts > 1 ? 's' : '') + ' this encounter' : '') + '</div><button class="btn ghost small" data-act="newgame">New encounter</button></div>';
    h += turnsHtml();
    if (busy) h += '<div class="busy" role="status"><div class="bar"><i id="barfill" style="width:' + Math.round(progress * 100) + '%"></i></div><span>Checking every possible guess…</span></div>';
    var showEntry = !st.final && !(st.ana && st.ana.t === st.turns.length - 1 && st.ana.kind !== 'error');
    if (showEntry && !busy) h += '<div class="entrywrap">' + entryHtml() + '</div>';
    h += anaHtml();
    if (st.final || (st.ana && (st.ana.kind === 'won' || st.ana.kind === 'lost'))) {
      h += '<div class="final"><button class="btn primary" data-act="newgame">Next encounter</button></div>';
    }
    h += '<details class="log"><summary>Game log (copy to paste into your notes)</summary><textarea id="logbox" readonly rows="7">' + esc(logText()) + '</textarea><button class="btn ghost" data-act="copylog">Copy log</button></details>';
    g.innerHTML = h;
    renderChart();
    saveSettings();
  }
  function updateProgress() { var f = $('barfill'); if (f) f.style.width = Math.round(progress * 100) + '%'; }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
    var act = b.getAttribute('data-act');
    if (act === 'setK') { st.K = +b.getAttribute('data-k'); newGame(false); renderSetup(); render(); }
    else if (act === 'cycleLow') { var i = +b.getAttribute('data-i'); st.low[i] = (st.low[i] + 1) % 3; var fresh1 = st.turns.length === 1 && lastTurn().fb.every(function (x) { return !x; }); if (fresh1) newGame(true); renderSetup(); render(); }
    else if (act === 'fb') { var s = +b.getAttribute('data-s'); lastTurn().fb[s] = b.getAttribute('data-v'); st.note = ''; render(); }
    else if (act === 'typed') { var ok = parseTyped($('typed').value); st.note = ok ? '' : 'Type one letter (C, W or N) for each open slot.'; render(); }
    else if (act === 'analyze') analyze();
    else if (act === 'play') playNext(st.ana.best.guess);
    else if (act === 'forceplay') playNext(st.ana.best.guess);
    else if (act === 'restart') { st.restarts++; newGame(true); render(); }
    else if (act === 'newgame') { newGame(false, true); renderSetup(); render(); }
    else if (act === 'typedg') {
      var Ux = st.ana.U, pg = parseGuess($('typedg').value, [Ux.length, 5]);
      if (pg) {
        Ux.forEach(function (s, i) { st.chkSel[s] = pg.length === 5 ? pg[s] : pg[i]; }); st.note = '';
        var Sx = Spire.filterAnswers(st.K, st.turns), gx = Ux.map(function (s) { return st.chkSel[s]; });
        var rx = Spire.evalGuess(Sx, Ux, gx, st.K); rx.guess = gx; st.chk = rx;
      } else st.note = 'Type letters like ABCDA, or names (' + st.names.slice(0, st.K).map(function (_, i) { return nm(i); }).join(', ') + '; aliases gp, wood, marb, pot work).';
      render(); var dd = document.querySelector('details.check'); if (dd) dd.open = true;
    }
    else if (act === 'typedopen') {
      var po = parseGuess($('typedo').value, [5]);
      if (po) { st.turns = [{ guess: po, fb: blankFb(), leftOut: [] }]; st.ana = null; st.note = ''; }
      else st.note = 'Type the 5 opener slots as letters (ABCDB) or names (gp tools marb gems tools).';
      render();
    }
    else if (act === 'evalchk') {
      var U = st.ana.U, g = U.map(function (s, i) { return st.chkSel[s] !== undefined ? st.chkSel[s] : st.ana.best ? st.ana.best.guess[i] : 0; });
      var S = Spire.filterAnswers(st.K, st.turns);
      var r = Spire.evalGuess(S, U, g, st.K); r.guess = g; st.chk = r; render();
      var d = document.querySelector('details.check'); if (d) d.open = true;
    }
    else if (act === 'usechk') { if (st.chk) playNext(st.chk.guess); }
    else if (act === 'copylog') {
      var txt = logText();
      try { navigator.clipboard.writeText(txt).then(function () { b.textContent = 'Copied'; }, function () { $('logbox').select(); b.textContent = 'Select and copy'; }); }
      catch (err) { $('logbox').select(); b.textContent = 'Select and copy'; }
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'auto') { st.auto = t.checked; saveSettings(); renderSetup(); renderChart(); }
    else if (t.classList && t.classList.contains('optin')) { t.value = canon(t.value) || t.value; st.names[+t.getAttribute('data-i')] = t.value; saveSettings(); setTimeout(render, 450); }
    else if (t.getAttribute && t.getAttribute('data-act') === 'chksel') { st.chkSel[+t.getAttribute('data-s')] = +t.value; }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'pct') { st.pct = +t.value; $('pctv').textContent = st.pct + '%'; riskHintUpdate(); renderChart(); saveSettings(); }
    else if (t.classList && t.classList.contains('optin')) { st.names[+t.getAttribute('data-i')] = t.value; saveSettings(); renderGameKeepFocus(); }
    else if (t.classList && t.classList.contains('num')) {
      var ni = +t.getAttribute('data-i'); (t.getAttribute('data-f') === 'have' ? st.have : st.cost)[ni] = t.value;
      var pe = $('plc' + ni); if (pe) pe.textContent = plcText(ni);
      refreshOpener(); saveSettings(); renderGameKeepFocus();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'typed') { var ok = parseTyped(e.target.value); st.note = ok ? '' : 'Type one letter (C, W or N) for each open slot.'; render(); }
  });
  function renderGameKeepFocus() { var g = $('gamebody'), y = g.scrollTop; render(); g.scrollTop = y; }

  function start(data) {
    loadSettings();
    if (data && data.st && data.st.turns) { st = data.st; if (st.turns.length === 0) newGame(true); }
    else newGame(false);
    var dl = $('goods'); if (dl) dl.innerHTML = ['Coins', 'Tools', 'Planks', 'Marble', 'Steel', 'Scrolls', 'Crystal', 'Gems', 'Silk', 'Elixir', 'Dust', 'Wood'].map(function (x) { return '<option value="' + x + '">'; }).join('');
    renderSetup(); render();
  }
  start({});
})();
