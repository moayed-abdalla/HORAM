# Appearance and profile pictures

This site is meant to look dark, rounded, and playful. You can improve it later without rewriting the app. Change only the files named below.

## Profile pictures

Each person has a reserved photo slot. Until a file is present, the site shows a colored circle with the first letter of the name.

Put square photos here, using these exact file names:

| Person | File |
| --- | --- |
| Hilal | `images/avatars/hilal.jpeg` |
| Omar | `images/avatars/omar.jpeg` |
| Rami | `images/avatars/rami.jpeg` |
| Ahmed | `images/avatars/ahmed.jpeg` |
| Moayed | `images/avatars/moayed.jpeg` |

Rules:

- Format: `.jpg` or `.jpeg`. PNG also works if you keep the same base name and update the matching path in `data/users.json`.
- Shape: square crop, face centered.
- Size: at least 256×256 pixels. 512×512 is plenty.
- After dropping the files in, refresh the page. No code change is needed if the names match.

If a photo does not appear, check spelling of the file name. It must be lowercase, as in the table.

## How to improve the look

Edit `style.css` for colors, rounding, and button size. Keep the dark theme.

Useful files you can add:

| What you want | File to add | Where it is used |
| --- | --- | --- |
| Custom font | `fonts/display.woff2` and/or `fonts/body.woff2` | Load them at the top of `style.css` with `@font-face`, then set `font-family` |
| Page background image | `images/background.jpg` | `style.css`, on `body` |
| Logo or challenge badge | `images/logo.png` | Top of `index.html` |
| Button click or success sound | `sounds/pop.mp3` | Optional, played from `app.js` after a successful subtract |
| Extra accent art | `images/burst.png` | Optional celebration after a challenge hits zero |

Suggested dark palette, if you want to tweak colors in `style.css`:

- Background: `#0e1016`
- Cards: `#1a1d27`
- Text: `#f4f1ea`
- Accent / poppy buttons: `#ff5a3c` or `#7c5cff`
- Success: `#3ee0a0`

Keep corners large: `border-radius: 24px` on cards and buttons.

## Challenge numbers and login codes

Edit `data/challenges.json` to change challenge names, units, starting totals, or the week start and end.

Edit `data/users.json` to change a person's code or photo path.

Do not rename Hilal, Omar, Rami, Ahmed, or Moayed unless you also want the login buttons to change.
