# spire-solver

Exact solver for the Elvenar Spire of Eternity negotiation encounters (5 slots, 3 to 7 options, 3 turns).

- `solver/spire_solver.py`: command-line exact solver. Example:
  `python3 -I solver/spire_solver.py "coins:100,tools:10,steel:1" "01234=WWNCW"`
- `web/`: phone-friendly single-page solver (`index.html`, `engine.js`, `app.js`, `classes.js`). Open `index.html` in a browser; no server or network needed. The website build copies this folder to `/spire/` unchanged (see the repo's top-level README).
- `tools/`: scripts that produced the opener-odds tables and the opener-result chart, plus `test_engine.js` (checks the JS engine against known solver results).

## Web solver features
Tap or typed C/W/N entry; resource aliases (gp, coins, wood, marb, crys, pot, elix); letter patterns (ABCDA); possible/eliminated counts; continue/restart verdict with a risk slider; reopener statistics; opener-result chart; check-any-guess panel; optional per-encounter stock and cost per slot so the solver spends what you can best afford. See `docs/CHANGELOG.md`.

## Game model
Each turn one option is offered to every unsolved slot. Feedback per slot: C (correct), W (wrong slot, but another unsolved slot wants it), N (nobody needs it). Solved slots are locked; slots solved on the same turn do not count as wanting it.

## History note
The web files' first three commits were rebuilt from the published revisions of the page by reversing the later edits, so they are faithful in behaviour but not byte-for-byte the originals. Earlier revisions of the Python and table scripts were not kept; each is committed in its current form.
