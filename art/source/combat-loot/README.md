# 1W — Original unarmed combat, loot and storage art pack

Standalone generated asset candidate. Copy needed runtime PNGs from assets/ to web/assets/ preserving ui/ relative paths. The original project's sword/blade/fan/seal icons and sword strike effects remain unchanged. The standalone manifest is a provenance/geometry inventory; merge intended entries into the canonical manifest, do not overwrite existing asset catalog. Actual gameplay keys, drop authority, combat timing, collision, storage effects and network state are implemented by domain/runtime agents. An art asset does not authorize a creature drop or create functionality.

## Body sprites and impact
- swordsman-punch.png, swordsman-kick.png, swordsman-dash.png: each 256×256 RGBA, exact 4 rows x 4 columns of 64×64 native frame cells; rows down, left, right, up. Each row 4 actual unique poses. Anchor [32,46], matches existing Vân Du strike rendering. Approximate upright body height 33 px. Stable planted-foot x registration relative to own body, not arm/leg bbox, so extended fists/kicks do not translate the player's world pivot. No sword visible. Four phases punch/kick windup, contact, follow-through, recovery; dash load, launch, stride, recovery. Timing metadata 10fps hits and 12fps dash author default; real runtime authoritative duration may retime. No animation looping for one-shot actions. Front/back unarmed motion naturally foreshortened; profile contact poses clearly extended. No generated trail.
- fx-unarmed-impact.png: 192×64 RGBA, 3 frames horizontally, 64×64 center anchor [32,32], contact dust puff, expansion, fade, 14fps nonlooping. Render only for actual allowed unarmed contact; no blade, blood, or gameplay damage logic embedded.

## Inventory/skill icons
All genuine transparent 40×40 centered [20,20].
- ui/item-boar_meat.png — stylized edible ingredient, no gore
- ui/item-boar_bone.png — clean long bone
- ui/item-boar_tusk.png — single curved ivory tusk
- ui/item-spirit_stone.png — muted jade crystal
- ui/item-demon_core.png — restrained dark core/mineral motif (art only; only if supported actual creature taxonomy)
- ui/icon-storage-pouch.png, ui/icon-storage-ring.png, ui/icon-storage-space.png — tied storage pouch, jade ring, folded jade spiritual storage motif
- ui/icon-punch.png, ui/icon-kick.png — distinct stylized fist and cloth boot

## World sprites
- ground-loot.png 24×20 pivot [12,19]
- ground-spirit-stone.png 20×18 pivot [10,17]
- ground-equipment.png 40×22 pivot [20,21], neutral wrapped equipment bundle with sheathed hilt
- corpse-boar.png 44×28 pivot [22,27], peaceful closed-eye fallen boar, no blood/cuts/wounds/graphic detail. Do not treat as alive movement or fake interaction; game data controls state and access.

## Sources and briefs
Generated via built-in ImageGen using actual prior 1W sprite art as style/identity reference. Six original accepted source images under source/.
1. punch, kick, dash sheets generated separately with actual Vân Du and strike sprite references. Same ivory/jade clothing and dark topknot, four direction rows and four authored phase columns, transparent full-body sprite poses with no weapon, background, labels or fake FX. Each phase actual manual action silhouette; all body sheets fixed original feet scale.
2. icons.png generated 2×5 atlas matching old generated icon-bag, icon-stone and weapon-sword references. Exact order: boar meat, bone, tusk, jade spirit stone, demon core / tied storage pouch, ring, space, fist, kicking shoe. No blood or text.
3. ground.png generated 2×2 atlas matching existing boar/item references: closed loot pouch, jade stone, wrapped equipment, non-graphic lying boar. Separate compact game props, transparent background, no ground art.
4. impact.png generated actual 1×3 tiny neutral dust impact strip matching old FX pixel scale, no reproduced sword slash/big flare. First generation had alpha matte; rejected and re-sent through ImageGen background extraction preserving actual 3 phases. Accepted true transparent source is in source/; rejected first attempt only in internal qa/ and not in runtime manifest.

## Build and verification

    python extract.py
    python verify.py

PASS: 18 runtime PNGs, 6 genuine ImageGen sheets, 48 unique directional body poses, 3 impact phases, 10 inventory/skill icons, 4 ground props. Verification reproduces every output sprite pixel from exact authored source crop, checks SHA-256, native dimensions, anchor, non-clipped transparent edges, distinct four frame phases per direction (and 3 effect frames). All generated/source contact sheets visually inspected; internal QA only, no standalone previews to player. Code does not draw new art, only deterministic alpha hygiene/cropping/uniform nearest-neighbor. Canonical repo and published build untouched by asset agent.
