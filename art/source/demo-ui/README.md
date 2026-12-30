# 1W Thủy Mặc: Vân Du portrait and menu sprite pack

The seven production sprites were generated in one built-in ImageGen pass and cropped from the source atlas. This is an asset pack, not a mock game screenshot. Native PNGs use RGBA and artwork-proportional nearest-neighbor downsampling. `python extract.py` deterministically regenerates sprites and checks transparent corners, opacity, dimensions, and hashes.

- Portrait: 96 × 112, aligned to bottom center, complete topknot and bust.
- Menu glyphs: six 32 × 32 sprites, aligned center. Bag, meditation, skills, crafting, map, and settings; the last is optional, not authorization to add a nonfunctional button.
- Contact sheet was visually inspected against a dark graphite surface at 2×.
- `manifest.json` records dimensions, original atlas crop, and SHA-256 for every sprite.

## ImageGen production brief

Make an original transparent atlas with one isolated bust and six isolated, text-free glyphs in a clear two-row, four-column layout. Use the project sword-cultivator spritesheet only for the identity of Vân Du: a young adult East Asian sword cultivator with dark chestnut topknot, jade tie, white robe and jade trim, and sword hilt visible behind the shoulder. Reference the approved Thủy Mặc concept only for crisp retro pixel art, muted ivory, graphite, antique bronze and desaturated jade. Left column: readable three-quarter bust, no full body. Right three columns: tied satchel, seated meditation figure, open skill book; bronze two-handle cauldron, folded map and pin, settings cog. Keep assets separate with transparent padding. No frames, type, glints, backdrop or grid lines.
