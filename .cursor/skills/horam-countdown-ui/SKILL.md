---
name: horam-countdown-ui
description: Builds and restyles the H.O.R.A.M. five-user countdown site with a dark theme, lots of rounded corners, poppy buttons, and a simple subtract-by-quantity flow. Use when designing, building, or polishing this challenge site, its login, countdowns, or contribution UI.
---

# H.O.R.A.M. countdown UI

Use this skill for the one-week group challenge site used by Hilal, Omar, Rami, Ahmed, and Moayed.

## Look

- Dark theme only. Near-black background, slightly lighter cards, bright accent colors.
- Lots of rounded corners: cards, inputs, name buttons, and the subtract panel. Prefer 20px to 28px radius.
- Poppy buttons: large, high-contrast, chunky, with a clear pressed state. Minimum tap size 44px.
- Fun and gamified, not a spreadsheet. Big remaining numbers, progress bars, and a short bounce or pop when a total drops.
- Keep CSS in one file. No component library.

## People

Show these names exactly:

- Hilal
- Omar
- Rami
- Ahmed
- Moayed

Each person has a circular profile-picture slot. Until a photo is dropped in, show the first letter of the name on a colored circle.

## Login

- Front page always shows the week countdown, the overall remaining total, and each challenge remaining.
- Login area is visible only when nobody is logged in on that browser.
- Login is: tap a name, type that person's simple code, stay logged in permanently in `localStorage`.
- No real security. Match the code from the JSON file.

## Subtract flow

When a logged-in user contributes:

1. They tap a challenge, for example `100km run`.
2. The UI asks how many they did, for example `1` kilometer.
3. They confirm. That amount is subtracted from the shared remaining total.
4. Everyone who opens the site sees the new remaining number.

Use the same pattern for every challenge:

- `100km run` asks for kilometers
- `5 books` asks for books
- `1000 push ups` asks for push-ups
- `1 hour plank` asks for minutes

Reject empty, zero, negative, or larger-than-remaining amounts with a short message. Do not add extra screens, history pages, or admin tools.

## Challenges

Challenge names, units, and starting totals live in the JSON file. Each challenge has its own remaining countdown. The main timer counts down the one challenge week.
