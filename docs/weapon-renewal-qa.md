# Weapon renewal QA — r15 baseline
- 62 existing IDs preserved; 63rd earthAxe catalog row is pending actual GLB conversion. No axe grant/equip yet.
- Gear tier names, UI icon filters, stat profiles, weapon crit/crit damage use existing Wear27 caps. Crit is shared by basic and skills via existing hooks.
- Family crafting: grade/cost unchanged, uniform per family, full family list. Existing equipment remains owned even when actor can no longer equip it.
- Pending: GLB integration, new variant assets, unique proc effects (burn/bleed/chain/knockback/poison etc), true worn textures, full game playtest and migration QA. Some role names are explicitly marked 후속. Current stat values are QA proposals, not final.
- Checks: JS parse including inline scripts, 62 ID coverage, 3 crit calculations. No browser runtime tested.

## QA stage 2
10 new variant IDs (dagger, pistol, rifle, sniper, glove) use existing geometry and distinct texture tint; grade-specific weapon texture color and common scratches are generated lazily. Basic-hit effects include damage over time, explosion, chain, extra strike, slow/freeze and drain. Global 1.25s proc cooldown; no proc recursion, boss hard CC immunity, shield absorption. Axe source is not yet integrated; no fake model. Full browser gameplay validation pending.

## QA stage 3
Earth axe from uploaded GLB: source silhouette, sampled base-color projection, simplified 136 triangle geometry. Hammer motion alias; source model's long axis mapped to existing grip. Added earth/fire/ice axe family to Giseop, with two color variants. Actual hand placement needs visual QA. Total catalog 75 IDs; 450 grade names. No live merge.
