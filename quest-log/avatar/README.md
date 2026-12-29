# Custom Avatar Art

Drop your own drawings in this folder to replace the built-in hero and gear.
Refresh the app and they show up everywhere: the Hero tab, the shop, the top bar,
boss battles and the slay and flee scenes.

## The one rule: every file is a full-size layer

Every image uses the **same canvas: 488 × 500 px** (or 976 × 1000 for extra
sharpness; any size with the same proportions works). Draw each piece **exactly
where it sits on the hero**, and leave the rest of the canvas transparent.

Think of paper dolls: the app stacks your layers on top of each other, so if every
layer uses the same canvas, everything lines up automatically.

Start from **`_template.png`** (or `_template.svg`). It marks the head, body,
both hands, the pet spot and the ground line. Hide or delete the guide layer
before exporting.

## File names

### Your hero
| File | What it is |
|---|---|
| `body.png` | Your whole hero: head, hair, face, body, legs. Replaces the built-in hero. |
| `hands.png` | *(optional)* Just the hands, drawn **on top of** weapons and shields so they look gripped. Leave the hands out of `body.png` if you use this. |

With `body.png` in place, **Hero → 🎨 Customize Look** gets a new switch:
**My drawing / Built-in hero**. The skin and hair options only affect the built-in hero.

### Gear (name the file after the item)
Each file replaces how that item looks **when worn**:

| Slot | Shop items | Boss Relic |
|---|---|---|
| Head | `party_hat` `leather_cap` `iron_helm` `wizard_hat` `horned_helm` `crown` `straw_hat` `bandana` `soup_pot` `beanie` `traffic_cone` `cat_ears` `chef_hat` `tricorn` `flower_crown` `ranger_hood` `great_helm` `plumed_helm` `antlers` `top_hat` `kabuto` `halo` `gold_laurels` `frost_crown` `flame_crown` `void_helm` | `lich_diadem` |
| Armor | `leather_armor` `chainmail` `wizard_robe` `plate_armor` `dragon_scale` `potato_sack` `padded_vest` `bathrobe` `smith_apron` `studded_leather` `bronze_scale` `monk_wrap` `ranger_coat` `brigandine` `paladin_tabard` `samurai_do` `necro_robe` `bone_armor` `crystal_cuirass` `gilded_plate` `frost_plate` `starlight_robe` `obsidian_plate` `phoenix_mail` `void_robe` | `golem_heart` |
| Weapon | `rusty_dagger` `iron_sword` `longbow` `battle_axe` `wizard_staff` `flame_sword` `stick` `battle_broom` `wooden_club` `short_sword` `spear` `flanged_mace` `crossbow` `warhammer` `scimitar` `trident` `katana` `scythe` `frost_wand` `morningstar` `halberd` `storm_spear` `holy_hammer` `crystal_staff` `starfall_blade` `rubber_chicken` | `wyrmfang` |
| Offhand | `frying_pan` `wooden_shield` `torch` `spellbook` `kite_shield` `coffee_mug` `pot_lid` `lantern` `buckler` `scroll` `parry_dagger` `potion` `tower_shield` `crystal_ball` `heater_shield` `skull_lantern` `grimoire` `spiked_shield` `reliquary` `mirror_shield` `ice_shield` `lute` `dragon_shield` `pocket_sun` `aegis` | `hydra_shield` |
| Back | `red_cape` `royal_cape` `phoenix_wings` `burlap_cape` `backpack` `blue_cape` `quiver` `beach_towel` `leaf_cloak` `bat_wings` `greatsword_back` `fairy_wings` `tattered_cloak` `feather_cape` `war_banner` `angel_wings` `butterfly_wings` `dragon_wings` `star_cloak` `goblin_jetpack` `frost_wings` `abyss_wings` `aurora_cape` | `baron_mantle` |
| Pet | `rat` `slime` `cat` `whelp` `pet_rock` `chicken` `frog_prince` `snail` `battle_duck` `bunny` `hedgehog` `owl` `tiny_mimic` `puppy` `fox` `ghost` `bat` `bonesy` `fairy` `pebble_golem` `floaty_eye` `unicorn` `phoenix_chick` `void_kitten` | `lil_backlog` |

Example: `iron_helm.png`, `red_cape.png`, `cat.png`.

- **Formats:** `.png`, `.webp`, `.gif` (animated works) or `.svg`.
- **Lowercase names only,** exactly as above. Most web hosts treat capitals as different names.
- **You can replace as few or as many as you like.** Anything without a file uses the built-in drawing.
- **Delete a file** to bring back the built-in version.

## Layer order (back to front)

```
cape/wings  →  body  →  armor  →  helmet  →  offhand  →  weapon  →  hands  →  pet
```

Draw each piece as if the layers below it are already there. For example, a helmet
only needs to cover the top of the head, because the body layer is underneath.

## The `_reference/` folder

It holds the built-in hero (`hero.svg`) and **every gear item** as separate files,
already on the 488 × 500 canvas in the right position. Open them in Inkscape
(free), Figma, or any app that imports SVG to:

- see exactly where each item sits, or
- trace over them, or
- recolor and edit them directly, then export as PNG with the item's name.

Files in `_reference/` are **not** used by the app; they are only examples.

## Free apps

ibis Paint X or Sketchbook (phone or tablet), Krita (computer), Inkscape (vector),
Procreate (iPad, paid), Aseprite (pixel art, paid).
