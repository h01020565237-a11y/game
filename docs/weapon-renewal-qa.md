# Weapon renewal QA — r15 baseline
- 62 existing IDs preserved; 63rd earthAxe catalog row is pending actual GLB conversion. No axe grant/equip yet.
- Gear tier names, UI icon filters, stat profiles, weapon crit/crit damage use existing Wear27 caps. Crit is shared by basic and skills via existing hooks.
- Family crafting: grade/cost unchanged, uniform per family, full family list. Existing equipment remains owned even when actor can no longer equip it.
- Pending: GLB integration, new variant assets, unique proc effects (burn/bleed/chain/knockback/poison etc), true worn textures, full game playtest and migration QA. Some role names are explicitly marked 후속. Current stat values are QA proposals, not final.
- Checks: JS parse including inline scripts, 62 ID coverage, 3 crit calculations. No browser runtime tested.
