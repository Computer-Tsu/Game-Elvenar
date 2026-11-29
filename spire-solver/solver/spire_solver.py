#!/usr/bin/env python3
"""Exact solver for the Elvenar Spire of Eternity negotiation game.

Rules modelled (confirmed in Mark's games):
- 5 slots, K options (3 to 6), 3 turns. Each slot wants exactly one option; repeats allowed.
- Each turn you offer one option to every UNSOLVED slot. Solved slots are locked.
- Feedback per slot: C = correct, W = wrong person (another slot that is still
  unsolved AFTER this turn wants it), N = nobody needs it (no slot still unsolved
  after this turn wants it). Slots solved this same turn do not count.

Usage:
  python3 spire_solver.py "coins:28000,tools:2800,silk:270,dust:180" [history...]
  Each history item is GUESS=FEEDBACK, both 5 characters long, for example
    01231=WCNWC    (guess uses option indexes, 0-based; solved slots: repeat the
                    solved option, its feedback stays C)
  Options are numbered in the order given. Costs are per slot, used only to
  break ties (enter rough relative values if you like, e.g. coins counted low).
Prints: answers still possible, best next guess, win chance, and the fresh-game
value to compare for a restart.
"""
import itertools, sys

N = 5
FRESH = {3: 1.000, 4: 0.951, 5: 0.831, 6: 0.600}  # exact, locked slots, best opener
OPENER = {3: 'A B C C B (finishes by turn 2 42.8%, always wins by turn 3)',
          4: 'A B C D + repeat the cheapest (e.g. coins, tools, X, Y, tools)',
          5: 'all five different',
          6: 'five different, leave out the good you can least spare'}


def feedback(guess, ans, slots):
    solved = [guess[i] == ans[s] for i, s in enumerate(slots)]
    remaining = [ans[s] for i, s in enumerate(slots) if not solved[i]]
    return tuple('C' if solved[i] else ('W' if guess[i] in remaining else 'N')
                 for i, s in enumerate(slots))


def partition(S, guess, slots):
    d = {}
    for a in S:
        d.setdefault(feedback(guess, a, slots), []).append(a)
    return d


def best_guess(S, slots, K, cost):
    """Best guess on the unsolved slots: most distinct outcomes, then a guess that
    could itself be the answer, then cheapest."""
    possible = {tuple(a[s] for s in slots) for a in S}
    best = None
    for g in itertools.product(range(K), repeat=len(slots)):
        k = len(partition(S, g, slots))
        key = (k, g in possible, -sum(cost[x] for x in g))
        if best is None or key > best[0]:
            best = (key, g)
    return best[0][0], best[1]


def turns_left_value(S, slots, K, cost, turns):
    """Win chance with `turns` turns left, optimal play (exact)."""
    if len(S) == 1:
        return 1.0
    if turns == 1:
        return 1.0 / len(S)
    if turns == 2:
        k, _ = best_guess(S, slots, K, cost)
        return k / len(S)
    # turns == 3 (fresh position)
    best = 0
    for g in itertools.product(range(K), repeat=len(slots)):
        wins = 0
        for f, T in partition(S, g, slots).items():
            if all(x == 'C' for x in f):
                wins += 1
                continue
            sl = tuple(s for s, x in zip(slots, f) if x != 'C')
            wins += turns_left_value(T, sl, K, cost, 2) * len(T)
        best = max(best, wins / len(S))
    return best


def main():
    opts = [o.split(':') for o in sys.argv[1].split(',')]
    names = [o[0] for o in opts]
    cost = [float(o[1]) if len(o) > 1 else i for i, o in enumerate(opts)]
    K = len(names)
    S = list(itertools.product(range(K), repeat=N))
    slots = tuple(range(N))
    turn = 0
    for h in sys.argv[2:]:
        g, f = h.split('=')
        g = tuple(int(c) for c in g)
        S = [a for a in S if feedback(g, a, slots) == tuple(f)]
        turn += 1
    if not S:
        print('No answer fits these results. Recheck the reported feedback.')
        return
    # unsolved slots = those where all candidates do not agree on a value already confirmed C
    solved = set()
    for h in sys.argv[2:]:
        g, f = h.split('=')
        for i, x in enumerate(f):
            if x == 'C':
                solved.add(i)
    sl = tuple(i for i in slots if i not in solved)
    if turn == 0:
        print(f'{K} options. Best opener: {OPENER.get(K)}. Fresh win chance {FRESH.get(K, 0):.1%}.')
        return
    print(f'{len(S)} answers still possible after turn {turn}.')
    if len(S) <= 20:
        for a in S:
            print('  ', ', '.join(names[x] for x in a))
    left = 3 - turn
    if left <= 0:
        return
    if left == 1:
        print(f'Last turn: pick any listed answer; win chance {1/len(S):.1%}.')
        return
    k, g = best_guess(S, sl, K, cost)
    full = {s: None for s in slots}
    for i, s in enumerate(sl):
        full[s] = names[g[i]]
    for s in solved:
        full[s] = names[S[0][s]] + ' (solved)'
    print(f'Best turn {turn+1}: ' + ', '.join(full[s] for s in slots))
    print(f'Win chance continuing: {k}/{len(S)} = {k/len(S):.1%}')
    fr = FRESH.get(K)
    if fr is not None:
        print(f'Fresh game ({K} options): {fr:.1%}. Restart (before round 2) if that is higher.')


if __name__ == '__main__':
    main()
