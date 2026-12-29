# Custom Boss Art

Drop your own boss drawings in this folder to replace the built-in ones.
Refresh the app and they show up everywhere: the battle arena, the slay and
flee scenes, the popups, the Hall of Bosses and the Trophy Room.

## File names

Name each file `<boss>-<stage>.<ext>`:

| Boss | Healthy | Damaged (50% HP or less) | Nearly beaten (25% HP or less) |
|---|---|---|---|
| The Procrastination Wyrm | `wyrm-0.png` | `wyrm-1.png` | `wyrm-2.png` |
| The Inbox Hydra | `hydra-0.png` | `hydra-1.png` | `hydra-2.png` |
| The Couch Golem | `golem-0.png` | `golem-1.png` | `golem-2.png` |
| The Doomscroll Lich | `lich-0.png` | `lich-1.png` | `lich-2.png` |
| Lord Clutterbeast | `clutter-0.png` | `clutter-1.png` | `clutter-2.png` |
| Baron Von Deadline | `baron-0.png` | `baron-1.png` | `baron-2.png` |
| The Gelatinous Backlog | `blob-0.png` | `blob-1.png` | `blob-2.png` |
| The All-Seeing To-Do | `eye-0.png` | `eye-1.png` | `eye-2.png` |

- **Formats:** `.png`, `.webp`, `.gif` or `.svg`. Animated GIF and WebP files move on their own.
- **Lowercase names only.** `Wyrm-0.PNG` may work on your PC but won't be found
  on most web hosts, which treat capital letters as different names.
- **You only need the `-0` file.** Missing damage stages reuse the closest healthier
  image, and the app adds its own cracks, smoke and sparks on top.
- **If you draw a damage stage yourself** (`-1` or `-2`), the app does NOT add its
  effects on top of that one, so your damage is shown exactly as drawn.
- **Remove a file** to bring back the built-in boss.

## How to draw them

Start from `_template.png` in this folder. Put it on a layer under your drawing,
and hide or delete that layer before exporting.

1. **Square canvas, about 480 × 480 px.** Bigger is fine, as long as it stays square.
2. **Transparent background.** Export as PNG with transparency on.
3. **Face LEFT,** toward the hero. The flee scene flips the boss to run right.
4. **Feet or base on the red ground line** near the bottom edge.
5. **Keep the body roughly centered** (inside the gold oval), so the built-in
   cracks and smoke land on your boss.

**Free apps:** ibis Paint X or Sketchbook (phone or tablet), Krita (computer),
Aseprite (pixel art, paid) or Procreate (iPad, paid).

## Changing names and taunts

Boss names, titles, taunts, last words and glow colors are in `bosses.js`, in the
`BOSSES` list near the top. You can change them freely.
