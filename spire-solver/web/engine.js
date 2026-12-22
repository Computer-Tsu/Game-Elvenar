/* Spire of Eternity negotiation solver: exact engine.
   Rules (checked against Mark's games): 5 slots, K options (3 to 7), 3 turns.
   Each turn one option is offered to every UNSOLVED slot. Feedback per slot:
   C correct (locked), W wrong person (some slot still unsolved after this turn wants it),
   N nobody needs it. Slots solved on the same turn do not count as wanting it. */
(function (root) {
  'use strict';
  var SLOTS = 5;

  // Exact fresh-game win chance for the best known opener, and the distribution of
  // opener results (win chance if you continue, probability), precomputed offline.
  var TABLES = {
    3: { fresh: 1.0, dist: [[1.0, 1.0]] },
    4: { fresh: 0.9512, dist: [[0.6508, 0.061523], [0.6667, 0.014648], [0.7778, 0.008789], [0.8542, 0.046875], [0.8889, 0.017578], [0.9, 0.029297], [0.9048, 0.061523], [0.9375, 0.046875], [1.0, 0.712891]] },
    5: { fresh: 0.8314, dist: [[0.5, 0.02048], [0.5238, 0.1344], [0.7778, 0.0288], [0.8261, 0.1472], [0.8542, 0.1536], [0.875, 0.0768], [0.8889, 0.0144], [0.9, 0.096], [0.9048, 0.2016], [1.0, 0.12672]] },
    6: { fresh: 0.6004, dist: [[0.3212, 0.088092], [0.4, 0.003215], [0.4375, 0.020576], [0.4581, 0.199331], [0.5, 0.005658], [0.5588, 0.087449], [0.6154, 0.200617], [0.6667, 0.081019], [0.7143, 0.099023], [0.7273, 0.042438], [0.7407, 0.034722], [0.75, 0.010288], [0.7895, 0.097737], [0.8889, 0.005787], [1.0, 0.024048]] },
    7: { fresh: 0.3597, dist: [[0.2316, 0.056524], [0.2393, 0.193967], [0.28, 0.014875], [0.3169, 0.168977], [0.3333, 0.001785], [0.3608, 0.173142], [0.375, 0.038079], [0.3964, 0.132088], [0.4222, 0.053549], [0.4444, 0.064259], [0.5, 0.002618], [0.5679, 0.024097], [0.5714, 0.02499], [0.5846, 0.038674], [0.6, 0.00595], [0.8889, 0.002677], [1.0, 0.003748]] }
  };

  function allAnswers(K) {
    var n = Math.pow(K, SLOTS), out = new Array(n);
    for (var i = 0; i < n; i++) {
      var a = new Array(SLOTS), x = i;
      for (var s = SLOTS - 1; s >= 0; s--) { a[s] = x % K; x = (x - a[s]) / K; }
      out[i] = a;
    }
    return out;
  }

  // Letters for the slots in U (array of slot indexes) given a guess and an answer.
  function feedbackLetters(guess, ans, U) {
    var rem = 0, solved = [], i, s;
    for (i = 0; i < U.length; i++) {
      s = U[i];
      if (guess[s] === ans[s]) solved.push(true); else { solved.push(false); rem |= (1 << ans[s]); }
    }
    var out = [];
    for (i = 0; i < U.length; i++) {
      s = U[i];
      out.push(solved[i] ? 'C' : (((rem >> guess[s]) & 1) ? 'W' : 'N'));
    }
    return out;
  }

  // turns: [{guess:[5 option idx], fb:[5 letters]}]; solved slots carry 'C' from earlier turns.
  function unsolvedBefore(turns, t) {
    var U = [];
    for (var s = 0; s < SLOTS; s++) {
      var done = false;
      for (var j = 0; j < t; j++) if (turns[j].fb[s] === 'C') done = true;
      if (!done) U.push(s);
    }
    return U;
  }

  function filterAnswers(K, turns, all) {
    var A = all || allAnswers(K), out = [];
    var Us = turns.map(function (_, t) { return unsolvedBefore(turns, t); });
    for (var n = 0; n < A.length; n++) {
      var a = A[n], ok = true;
      for (var t = 0; t < turns.length && ok; t++) {
        var U = Us[t], L = feedbackLetters(turns[t].guess, a, U);
        for (var i = 0; i < U.length; i++) if (L[i] !== turns[t].fb[U[i]]) { ok = false; break; }
      }
      if (ok) out.push(a);
    }
    return out;
  }

  // Score one guess (array of option idx for slots in U) against candidate answers S.
  function evalGuess(S, U, g, K) {
    var u = U.length, groups = {}, k = 0, maxGroup = 0, n, i, sm, rem, code, key;
    for (n = 0; n < S.length; n++) {
      var a = S[n]; sm = 0; rem = 0;
      for (i = 0; i < u; i++) { if (g[i] === a[U[i]]) sm |= (1 << i); else rem |= (1 << a[U[i]]); }
      code = 0;
      for (i = 0; i < u; i++) code = code * 3 + (((sm >> i) & 1) ? 0 : (((rem >> g[i]) & 1) ? 1 : 2));
      if (groups[code] === undefined) { groups[code] = 0; k++; }
      groups[code]++;
    }
    for (key in groups) if (groups[key] > maxGroup) maxGroup = groups[key];
    var isAns = false;
    for (n = 0; n < S.length && !isAns; n++) {
      var same = true;
      for (i = 0; i < u; i++) if (S[n][U[i]] !== g[i]) { same = false; break; }
      isAns = same;
    }
    return { k: k, total: S.length, win: S.length ? k / S.length : 0, maxGroup: maxGroup, canBeAnswer: isAns };
  }

  function guessCost(g, w) { var c = 0; for (var i = 0; i < g.length; i++) c += w[g[i]]; return c; }

  // Exhaustive search for the best guess on the unsolved slots U. Order: most distinct outcomes,
  // then fewest placements already known to be wrong, then lowest weighted cost (conserve), then a guess that could itself be the answer.
  // async so a phone UI stays responsive; onProgress(fraction) optional.
  function bestGuess(S, U, K, w, onProgress) {
    var u = U.length, total = Math.pow(K, u), m = S.length;
    var flat = new Uint8Array(m * u), n, i;
    for (n = 0; n < m; n++) for (i = 0; i < u; i++) flat[n * u + i] = S[n][U[i]];
    var ansSet = {};
    for (n = 0; n < m; n++) { var key = 0; for (i = 0; i < u; i++) key = key * K + flat[n * u + i]; ansSet[key] = 1; }
    // possible[i*K+o] = 1 when some remaining answer puts option o in unsolved slot i
    var possible = new Uint8Array(u * K);
    for (n = 0; n < m; n++) for (i = 0; i < u; i++) possible[i * K + flat[n * u + i]] = 1;
    var stamp = new Int32Array(Math.pow(3, u)), mark = 0;
    var best = null, g = new Array(u), idx = 0;
    var CHUNK = Math.max(50, Math.floor(4e6 / Math.max(1, m * u)));
    return new Promise(function (resolve) {
      function step() {
        var end = Math.min(total, idx + CHUNK);
        for (; idx < end; idx++) {
          var x = idx, gk = 0;
          for (i = u - 1; i >= 0; i--) { g[i] = x % K; x = (x - g[i]) / K; }
          for (i = 0; i < u; i++) gk = gk * K + g[i];
          var k = 0; mark++;
          for (n = 0; n < m; n++) {
            var sm = 0, rem = 0, base = n * u;
            for (i = 0; i < u; i++) { if (g[i] === flat[base + i]) sm |= (1 << i); else rem |= (1 << flat[base + i]); }
            var code = 0;
            for (i = 0; i < u; i++) code = code * 3 + (((sm >> i) & 1) ? 0 : (((rem >> g[i]) & 1) ? 1 : 2));
            if (stamp[code] !== mark) { stamp[code] = mark; k++; }
          }
          var cost = guessCost(g, w), can = ansSet[gk] ? 1 : 0, wrong = 0;
          for (i = 0; i < u; i++) if (!possible[i * K + g[i]]) wrong++;
          if (!best || k > best.k || (k === best.k && (wrong < best.wrong || (wrong === best.wrong && (cost < best.cost - 1e-9 || (Math.abs(cost - best.cost) < 1e-9 && can > best.can)))))) {
            best = { k: k, cost: cost, can: can, wrong: wrong, guess: g.slice() };
          }
        }
        if (onProgress) onProgress(idx / total);
        if (idx < total) setTimeout(step, 0);
        else {
          var ev = evalGuess(S, U, best.guess, K);
          resolve({ guess: best.guess, k: best.k, total: m, win: m ? best.k / m : 0, maxGroup: ev.maxGroup, canBeAnswer: !!best.can, cost: best.cost, wrong: best.wrong });
        }
      }
      step();
    });
  }

  // Candidate answers restricted to unsolved slots, cheapest first (for the last turn).
  function candidates(S, U, w) {
    var seen = {}, list = [];
    S.forEach(function (a) {
      var t = U.map(function (s) { return a[s]; }), key = t.join(',');
      if (!seen[key]) { seen[key] = 1; list.push({ guess: t, cost: guessCost(t, w) }); }
    });
    list.sort(function (p, q) { return p.cost - q.cost; });
    return list;
  }

  // Opener for K options. opts: weights w (higher = scarcer). Returns {guess[5], leftOut[]}.
  function opener(K, w) {
    var order = []; for (var i = 0; i < K; i++) order.push(i);
    order.sort(function (a, b) { return (w[b] - w[a]) || (a - b); }); // scarcest first
    var guess, left = [];
    if (K === 3) guess = [order[0], order[1], order[2], order[2], order[1]];
    else if (K === 4) guess = [order[0], order[1], order[2], order[3], order[3]];
    else if (K === 5) guess = order.slice(0, 5);
    else { left = order.slice(0, K - 5); guess = order.slice(K - 5); }
    return { guess: guess, leftOut: left };
  }

  // Chance that a fresh opener reaches a win chance of at least t, and the average among those.
  function keeperStats(K, t) {
    var d = TABLES[K].dist, p = 0, wp = 0;
    d.forEach(function (r) { if (r[0] >= t - 1e-9) { p += r[1]; wp += r[0] * r[1]; } });
    return { p: p, avg: p ? wp / p : 0, openers: p ? 1 / p : Infinity };
  }

  var api = { SLOTS: SLOTS, TABLES: TABLES, allAnswers: allAnswers, feedbackLetters: feedbackLetters,
    unsolvedBefore: unsolvedBefore, filterAnswers: filterAnswers, evalGuess: evalGuess,
    bestGuess: bestGuess, candidates: candidates, opener: opener, keeperStats: keeperStats, guessCost: guessCost };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Spire = api;
})(typeof self !== 'undefined' ? self : this);
