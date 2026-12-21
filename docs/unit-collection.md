# Recruitment and XP merging — state 11

All classes are recruited at the Recruitment Hall. Build it for 5 Essence + 5 Astral Dust; each three-copy pack costs 8 Food. Construction gives no units. The starter pack guarantees a Militia, Slinger and Hatchling; subsequent copies choose uniformly among five classes.

| Class | Tier 1 → 2 → 3 → 4 → 5 | Progressive Per-Tier Identity |
| --- | --- | --- |
| Melee | Militia → Spearman → Swordsman → Royal Guard → Champion | Armor scales 4% → 8% → 12% → 16% → 20% |
| Ranged | Slinger → Archer → Ranger → Crossbowman → Marksman | Range scales 18 → 19 → 20 → 21 → 23; T4–T5 pierce armor every 3rd shot |
| Swarm | Hatchling → Forager → Hive Guard → Stinger → Ravager | Speed scales 8 → 8.5 → 9 → 9.5 → 10; T4–T5 deal +35% execute damage below 50% HP |
| Healer | Herbalist → Field Medic → Acolyte → Priest → Luminary | Healing range scales 14 → 15 → 16 → 17 → 19 |
| Siege | Mangonel → Catapult → Trebuchet → Bombard → Siege Mortar | Range scales 25 → 26 → 28 → 30 → 32; splash scales r=4 (35%) → r=6 (45%) |

## Tier odds

Shared `game-balance.json` is consumed by Edge, Demo, previews and measurement scripts. Successful packs advance Hall level: `min(100, 1 + floor(recruitCount / 10))`. Resolve the pack using its pre-action level. Packs 1–10 use level 1; pack 11 uses level 2. There are no campaign gates on tier odds.

Level 1 always rolls tier 1. Other levels discretize a normal distribution with sigma .45 at boundaries 1.5/2.5/3.5/4.5, with smoother mean anchors so Tier 2 drops at ~9% starting at Hall Level 2 and Tier 3 appears meaningfully by Hall Level 10–20. The UI displays the current tier odds and class probability; paid packs never automatically consume copies.

## XP and effective stats

Every instance stores stable ID, unit type, investedXP and lock state. Tier comes from its type; training level comes from XP. For tier power `p = 3^(tier-1)`, innate XP is `10p`, cumulative threshold for level L is `5p(L-1)(L+2)`, and the next increment is `10p(L+1)`. An inverse square root corrected against BigInt integer thresholds derives the level without iteration over previous levels. Safe-integer guards bound storage; there is no gameplay level cap.

A donor transfers **innate XP plus all invested XP**, and is consumed atomically. The recipient's own innate XP never enters its training bar. Total innate plus invested XP across the living roster is conserved regardless of merge order. Tier/type never changes through training.

Rules 16 use tier power 1/3/9/27/81 and +20% per training level. Hall level affects recruitment odds only. Swarm stats apply to each of five creatures; all five share one deployment point. Both sides have 32 deployment points. See [battle balance](battle-balance.md).
