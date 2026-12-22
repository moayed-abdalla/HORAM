# H.O.R.A.M. Countdown Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a one-week, single-page countdown site for Hilal, Omar, Rami, Ahmed, and Moayed, where shared challenge totals count down as each person logs a contribution.

**Architecture:** Keep the site tiny. One HTML page, one CSS file, one JS file, two JSON files, and a very small Node server that stores the live remaining totals in `data/state.json`. No framework, no component library, no reusable abstractions. The site is discarded one week after the challenge ends.

**Tech Stack:** Plain HTML, CSS, and JavaScript. Node's built-in `http` module only. JSON files for users, challenges, and live state.

**Hosting:** Vercel hosts the site: the small Node server and the static HTML, CSS, and JavaScript files.

**Spec:** This plan is the spec. Appearance and photo drop-in steps live in `APPEARANCE.md`.

## Infrastructure

Vercel will host the site. That includes the small Node server and the static HTML, CSS, and JavaScript files.

## Global Constraints

- Users, spelled exactly: Hilal, Omar, Rami, Ahmed, Moayed.
- Challenges, entered in JSON: `100km run`, `5 books`, `1000 push ups`, `1 hour plank`.
- Dark theme only.
- Lots of rounded corners and poppy buttons. Fun and gamified, not a boring dashboard.
- Front page shows the total of everything, the remaining time until the single project deadline, each challenge remaining-amount countdown, and a login area only when the visitor is not logged in.
- There is one deadline for the whole project, not a separate deadline per challenge. The user enters the end date, time, and time zone. The challenge is over at that deadline.
- Login is permanent on that browser after a correct name + code. No real security.
- Logged-in contribution flow: pick a challenge, enter how many they did, subtract that amount from the remaining total.
- Anyone who opens the site sees the current shared totals.
- Challenge definitions are edited by hand in JSON.
- Minimal code. No React, no bundler, no CSS framework, no shared UI kit.
- Challenge lasts one week. The main timer counts down to the single project deadline. Each challenge also has its own remaining-amount countdown.
- Profile pictures are added later. Leave placeholder slots and the file names in `APPEARANCE.md`.
- The bottom of the page has a statistics section. Hilal, Omar, Rami, Ahmed, and Moayed appear side by side, each with that person's challenge contributions next to their name.
- Strict mobile-first responsive design. The site must work really well on phone screen sizes. Layouts, buttons, the side-by-side stats section, avatars, and the challenge amount input must all be usable on small screens. Use flexible layouts, media queries, and touch-friendly tap targets of at least 44px. Keep the dark theme and the one-tap challenge pick flow.

## Review Focus

- Wrong login code: stay logged out and show a short "wrong code" message.
- Subtract more than remaining, or a blank / zero / negative amount: do not change the total.
- Two people subtract at nearly the same time: both amounts still come off the shared total.
- Challenge JSON edited before the site has live state: remaining totals start from the JSON amounts.
- Missing profile photo: show the letter circle, do not show a broken image.

## Attached skills

These skills are in the repo so later build and polish work can use them.

| Skill | Path | What it contributes |
| --- | --- | --- |
| frontend-design | `.cursor/skills/frontend-design/` and `.agents/skills/frontend-design/` | Distinctive visual direction so the page does not look like a generic template. |
| ui-ux-pro-max | `.cursor/skills/ui-ux-pro-max/` and `.agents/skills/ui-ux-pro-max/` | Dark palettes, rounded playful styles, type, spacing, and tap-target rules. |
| web-design-guidelines | `.cursor/skills/web-design-guidelines/` and `.agents/skills/web-design-guidelines/` | Accessibility and interface review after the page exists. |
| ui-animation | `.cursor/skills/ui-animation/` and `.agents/skills/ui-animation/` | Short pops, button press motion, and countdown number changes. |
| gamification-loops | `.cursor/skills/gamification-loops/` and `.agents/skills/gamification-loops/` | Progress bars, remaining totals, and celebration when a challenge hits zero. |
| horam-countdown-ui | `.cursor/skills/horam-countdown-ui/` and `.agents/skills/horam-countdown-ui/` | Project rules: dark theme, rounded corners, poppy buttons, names, and the subtract-by-quantity flow. |

When building, read `horam-countdown-ui` first, then `frontend-design` and `ui-ux-pro-max`. Use `ui-animation` and `gamification-loops` for motion and progress. Use `web-design-guidelines` as a final check.

## Page layout

Dark page. Big deadline timer at the top, showing remaining time until the single project deadline. Under it, one overall remaining figure: the average percent still left across the four challenges, shown as a single "still to go" number so the front page has a total of everything. When the deadline is reached, the project is over.

Then four rounded challenge cards:

- `100km run` — remaining kilometers, starts at 100
- `5 books` — remaining books, starts at 5
- `1000 push ups` — remaining push-ups, starts at 1000
- `1 hour plank` — remaining minutes, starts at 60

If nobody is logged in, show five name buttons with photo slots, then a code field.

If someone is logged in, hide login. Show their name and photo, a logout button, and the same challenge cards. Tapping a card opens one small panel: "How many did you do?" with the unit, a number field, and a poppy Subtract button.

At the bottom of the page, a statistics section shows all five people side by side: Hilal, Omar, Rami, Ahmed, Moayed. Next to each name, show what that person has contributed to each challenge. Everyone who opens the site can see these stats. If someone has not contributed yet, show zero.

## Data files

`data/users.json`

```json
[
  { "name": "Hilal", "code": "1111", "photo": "images/avatars/hilal.jpg" },
  { "name": "Omar", "code": "2222", "photo": "images/avatars/omar.jpg" },
  { "name": "Rami", "code": "3333", "photo": "images/avatars/rami.jpg" },
  { "name": "Ahmed", "code": "4444", "photo": "images/avatars/ahmed.jpg" },
  { "name": "Moayed", "code": "5555", "photo": "images/avatars/moayed.jpg" }
]
```

The codes above are placeholders. Replace them before sharing the site.

`data/challenges.json`

```json
{
  "deadline": {
    "date": "",
    "time": "",
    "timeZone": ""
  },
  "challenges": [
    { "id": "run", "name": "100km run", "unit": "km", "prompt": "How many kilometers did you run?", "total": 100 },
    { "id": "books", "name": "5 books", "unit": "books", "prompt": "How many books did you finish?", "total": 5 },
    { "id": "pushups", "name": "1000 push ups", "unit": "push ups", "prompt": "How many push-ups did you do?", "total": 1000 },
    { "id": "plank", "name": "1 hour plank", "unit": "minutes", "prompt": "How many minutes did you plank?", "total": 60 }
  ]
}
```

The user fills in `deadline.date`, `deadline.time`, and `deadline.timeZone`. Do not invent those values. This one deadline applies to every challenge together. There is no deadline field on an individual challenge. The UI shows remaining time until this deadline. When that moment is reached, the challenge project is over. Live remaining amounts live in `data/state.json`, created from the challenge totals the first time the server starts. `data/state.json` also stores each person's contributions per challenge, used by the statistics section.

## File map

- Create: `index.html` — one page
- Create: `style.css` — dark theme, rounded corners, poppy buttons
- Create: `app.js` — login, timers, fetch totals, subtract
- Create: `server.js` — serve files, read/write `data/state.json`
- Create: `data/users.json`
- Create: `data/challenges.json`
- Create: `data/state.json` — written by the server
- Create: `images/avatars/` — photo drop folder
- Already present: `APPEARANCE.md`, skills, this plan

## Subtract flow

Same for every challenge:

1. Logged-in user taps `100km run`.
2. Panel asks `How many kilometers did you run?`
3. User types `1` and taps Subtract.
4. Remaining run total goes from `100` to `99`.
5. Any other open page shows `99` on the next refresh or poll.

Books, push-ups, and plank minutes use the same panel with their own unit and prompt. Plank is stored as 60 minutes so "1 hour" can count down in small contributions.

## Appearance instructions for later

Full steps are in `APPEARANCE.md`. Short version:

- Photos: `images/avatars/hilal.jpg`, `omar.jpg`, `rami.jpg`, `ahmed.jpg`, `moayed.jpg`. Square JPG, at least 256×256.
- Fonts: add `fonts/display.woff2` and `fonts/body.woff2`, then point `style.css` at them.
- Optional: `images/background.jpg`, `images/logo.png`, `sounds/pop.mp3`.
- Colors, rounding, and button size: edit `style.css` only.
- Challenge totals, units, and the single project deadline (`date`, `time`, `timeZone`): edit `data/challenges.json`.
- Login codes: edit `data/users.json`.

---

### Task 1: JSON data and tiny server

**Files:**
- Create: `data/users.json`
- Create: `data/challenges.json`
- Create: `server.js`
- Create: `data/state.json`

**Interfaces:**
- Produces: `GET /api/state` returns `{ deadline, remaining, challenges, users, contributions }` with codes omitted from the public user list. `deadline` is the one project-wide `{ date, time, timeZone }`. `contributions` maps each person's name to the amounts they have logged per challenge.
- Produces: `POST /api/login` body `{ name, code }` returns `{ ok: true, name }` or `{ ok: false }`.
- Produces: `POST /api/subtract` body `{ name, code, challengeId, amount }` updates remaining, adds the amount to that person's contributions, and returns the new state.

- [ ] **Step 1: Write the two JSON files with the names, placeholder codes, and four challenges above.**
- [ ] **Step 2: Write `server.js` with Node `http` only. On first start, copy challenge totals into `data/state.json`.**
- [ ] **Step 3: Start the server with `node server.js` and confirm `GET /api/state` returns remaining 100, 5, 1000, and 60.**
- [ ] **Step 4: Confirm a subtract of 1 from `run` changes remaining run to 99, and a subtract of 101 is rejected.**

### Task 2: Dark page, timers, and login

**Files:**
- Create: `index.html`
- Create: `style.css`
- Create: `app.js`

**Interfaces:**
- Consumes: `/api/state` and `/api/login`
- Produces: `localStorage.horamUser` = `{ name, code }` after a successful login

- [ ] **Step 1: Build the dark front page with remaining time until the single project deadline, overall remaining total, four challenge remaining-amount countdowns, and photo slots.**
- [ ] **Step 2: Show the five names and code field only when `localStorage.horamUser` is missing.**
- [ ] **Step 3: On success, hide login and keep the session after refresh.**
- [ ] **Step 4: If a photo file is missing, show the first letter of the name in a circle.**

### Task 3: Subtract-by-quantity panel

**Files:**
- Modify: `index.html`
- Modify: `style.css`
- Modify: `app.js`

**Interfaces:**
- Consumes: `/api/subtract`
- Produces: updated remaining numbers on the page after a successful subtract

- [ ] **Step 1: When logged in, tapping a challenge opens one panel with that challenge's prompt.**
- [ ] **Step 2: Subtract the entered amount and refresh the remaining numbers.**
- [ ] **Step 3: Reject blank, zero, negative, and too-large amounts with a short message.**
- [ ] **Step 4: Open the page in a second browser and confirm the new remaining total is visible there too.**

### Task 4: Fun dark styling pass

**Files:**
- Modify: `style.css`
- Modify: `index.html`

- [ ] **Step 1: Apply dark background, large rounded corners, and chunky high-contrast buttons.**
- [ ] **Step 2: Add a progress bar on each challenge card and a short pop when a number drops.**
- [ ] **Step 3: Check the page on a phone-width window and a desktop window. Phone layout is the default: stacked challenge cards, wrapping login avatars, a side-by-side stats row that stays usable, and a full-width challenge amount field. Tap targets stay at least 44px.**
- [ ] **Step 4: Follow `APPEARANCE.md` and confirm the five photo paths are documented and reserved.**

### Task 5: Statistics section

**Files:**
- Modify: `index.html`
- Modify: `style.css`
- Modify: `app.js`
- Modify: `server.js`
- Modify: `data/state.json`

**Interfaces:**
- Consumes: `contributions` from `/api/state` and `/api/subtract`
- Produces: a bottom stats row with Hilal, Omar, Rami, Ahmed, and Moayed side by side, each showing that person's contributions

- [ ] **Step 1: Store per-person contribution totals in `data/state.json` and include them in `/api/state`.**
- [ ] **Step 2: When a logged-in user subtracts, add that amount to their contribution for that challenge.**
- [ ] **Step 3: Render the five names side by side at the bottom of the page, with each person's contributions next to their name.**
- [ ] **Step 4: Confirm a contribution by one person updates only that person's stats, and the other four stay visible.**
