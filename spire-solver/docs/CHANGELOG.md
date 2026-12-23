# Changelog

## 2.0 - resource balance
- Optional per-encounter "I have" and "cost per slot" for each resource (amounts like 5.5k or 990). Nothing is saved between visits and "New encounter" clears it.
- Ties between equally good guesses go to the resource you can best afford (weight = 20 / placements left, 1 to 60). The Low / Very low pills still work and the heavier of the two wins.
- Scarcest resources are left out of 6 and 7 option openers using the same weights.
- Placements left are shown after each suggested guess, with a warning when a guess would use over half of a resource or more than you can afford.
- Each result you enter deducts what that turn used, so a restart or the next turn sees the updated stock.

## 1.3 - known-wrong placements
- Among guesses with the same number of distinct outcomes, prefer ones that put no resource in a slot already ruled out for it, then compare cost.

## 1.2 - opener-result chart
- Chart of every C/W/N count class per option count with its win chance and a continue/restart tag tied to the risk bar.

## 1.1 - reopener statistics
- Share of fresh openers that beat the current game, expected openers to get one (50% and 90% cases), average win chance of those and gold at risk.

## 1.0 - first web solver
- Exact engine, tap or typed entry, resource aliases, letter patterns (ABCDA), conserve pills, risk slider, possible/eliminated counts, check-any-guess panel.
