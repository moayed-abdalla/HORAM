const loginEl = document.getElementById("login");
const sessionEl = document.getElementById("session");
const peopleEl = document.getElementById("people");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const challengesEl = document.getElementById("challenges");
const weekTimerEl = document.getElementById("weekTimer");
const overallEl = document.getElementById("overall");
const dialog = document.getElementById("subtractDialog");
const subtractForm = document.getElementById("subtractForm");
const subtractError = document.getElementById("subtractError");
const categoriesEl = document.getElementById("categories");
const leaderboardEl = document.getElementById("leaderboard");
const stageEl = document.getElementById("stage");
const trackEl = document.getElementById("track");

const CATEGORY_MARKS = {
  run: "km",
  books: "books",
  pushups: "reps",
  plank: "min"
};

let state = null;
let picked = null;
let activeChallenge = null;
let session = JSON.parse(localStorage.getItem("horamUser") || "null");
let scoreCategory = "run";
let panelIndex = 0;
let drag = null;
let suppressClick = false;
let wheelLock = 0;
let weekEndIso = null;

function photoTag(user) {
  return `<img src="${user.photo}" alt="${user.name}" onerror="this.replaceWith(letterFallback('${user.name}'))">`;
}

function letterFallback(name) {
  const span = document.createElement("span");
  span.className = "letter";
  span.textContent = name.slice(0, 1);
  return span;
}

window.letterFallback = letterFallback;

function deadlineDate(deadline) {
  if (deadline && deadline.date && deadline.time) {
    return new Date(deadline.date + "T" + deadline.time + ":00");
  }
  if (weekEndIso) return new Date(weekEndIso);
  return null;
}

function formatDeadline(deadline) {
  const end = deadlineDate(deadline);
  if (!end || Number.isNaN(end.getTime())) return "Deadline not set yet";
  const ms = end - new Date();
  if (ms <= 0) return "Challenge over";
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return days + "d " + pad(hours) + ":" + pad(minutes) + ":" + pad(seconds);
}

function overallLeft(data) {
  let sum = 0;
  for (const challenge of data.challenges) {
    const left = Number(data.remaining[challenge.id]);
    sum += challenge.total ? left / challenge.total : 0;
  }
  return Math.round((sum / data.challenges.length) * 100);
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function peekSize() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--peek")) || 92;
}

function panelTravel() {
  return Math.max(0, window.innerHeight - peekSize());
}

function panelOffset(index) {
  if (index <= 0) return 0;
  return -(panelTravel() - peekSize());
}

function rubberband(overshoot, dimension) {
  return (overshoot * dimension * 0.55) / (dimension + 0.55 * Math.abs(overshoot));
}

function setTrackY(y, instant) {
  stageEl.classList.toggle("instant", Boolean(instant) || prefersReducedMotion());
  trackEl.style.transform = "translate3d(0," + y + "px,0)";
}

function snapTo(index, instant) {
  panelIndex = Math.max(0, Math.min(1, index));
  setTrackY(panelOffset(panelIndex), instant);
  stageEl.dataset.panel = String(panelIndex);
  document.body.classList.toggle("scores-open", panelIndex === 1);
}

function renderPeople(users) {
  peopleEl.innerHTML = users.map((user) => (
    `<button type="button" class="person" data-name="${user.name}">
      ${photoTag(user)}
      <span>${user.name}</span>
    </button>`
  )).join("");
}

function renderChallenges(data) {
  challengesEl.innerHTML = data.challenges.map((challenge) => {
    const left = Number(data.remaining[challenge.id]);
    const done = Math.max(0, Math.min(100, ((challenge.total - left) / challenge.total) * 100));
    return `<button type="button" class="challenge ${session ? "ready" : ""}" data-id="${challenge.id}" aria-label="${challenge.name}, ${left} ${challenge.unit} left">
      <span class="figure">${left}</span>
      <span class="unit">${challenge.unit}</span>
      <span class="drain" aria-hidden="true"><span style="width:${done}%"></span></span>
    </button>`;
  }).join("");
}

function categoryMark(challenge) {
  return CATEGORY_MARKS[challenge.id] || challenge.unit;
}

function renderLeaderboard(data) {
  if (!data.challenges.some((challenge) => challenge.id === scoreCategory)) {
    scoreCategory = data.challenges[0] ? data.challenges[0].id : "run";
  }

  categoriesEl.innerHTML = data.challenges.map((challenge) => {
    const selected = challenge.id === scoreCategory;
    return `<button type="button" role="tab" aria-selected="${selected}" data-id="${challenge.id}">${categoryMark(challenge)}</button>`;
  }).join("");

  const ranked = data.users.map((user) => {
    const mine = (data.contributions && data.contributions[user.name]) || {};
    return {
      name: user.name,
      photo: user.photo,
      amount: Number(mine[scoreCategory] || 0)
    };
  }).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

  const top = ranked[0] ? ranked[0].amount : 0;
  leaderboardEl.innerHTML = ranked.map((row, index) => (
    `<li class="rank ${row.amount === top && top > 0 ? "lead" : ""}">
      <span class="place">${index + 1}</span>
      ${photoTag(row)}
      <span class="who-name">${row.name}</span>
      <span class="score">${row.amount}</span>
    </li>`
  )).join("");
}

function renderSession() {
  if (!session) {
    loginEl.hidden = false;
    sessionEl.hidden = true;
    return;
  }
  loginEl.hidden = true;
  sessionEl.hidden = false;
  document.getElementById("sessionName").textContent = session.name;
  const face = document.getElementById("sessionFace");
  face.innerHTML = photoTag(session);
}

function render() {
  if (!state) return;
  weekTimerEl.textContent = formatDeadline(state.deadline);
  overallEl.textContent = overallLeft(state) + "% remaining";
  if (!peopleEl.dataset.ready) {
    renderPeople(state.users);
    peopleEl.dataset.ready = "1";
  }
  renderChallenges(state);
  renderSession();
  renderLeaderboard(state);
}

async function loadWeekEnd() {
  try {
    const response = await fetch("/data/challenges.json");
    const meta = await response.json();
    weekEndIso = meta.weekEnd || null;
  } catch (error) {
    weekEndIso = null;
  }
}

async function loadState() {
  const response = await fetch("/api/state");
  state = await response.json();
  if (session) {
    const match = state.users.find((user) => user.name === session.name);
    if (match) session.photo = match.photo;
  }
  render();
}

peopleEl.addEventListener("click", (event) => {
  const button = event.target.closest(".person");
  if (!button) return;
  picked = button.dataset.name;
  document.querySelectorAll(".person").forEach((el) => el.classList.toggle("selected", el === button));
  loginForm.hidden = false;
  document.getElementById("pickedName").textContent = picked;
  document.getElementById("code").focus();
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  const code = document.getElementById("code").value.trim();
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: picked, code })
  });
  const result = await response.json();
  if (!result.ok) {
    loginError.hidden = false;
    loginError.textContent = "Wrong code. Try again.";
    return;
  }
  session = { name: result.name, code, photo: result.photo };
  localStorage.setItem("horamUser", JSON.stringify(session));
  render();
});

document.getElementById("logout").addEventListener("click", () => {
  session = null;
  localStorage.removeItem("horamUser");
  render();
});

challengesEl.addEventListener("click", (event) => {
  if (suppressClick) return;
  const card = event.target.closest(".challenge");
  if (!card || !session) return;
  activeChallenge = state.challenges.find((item) => item.id === card.dataset.id);
  document.getElementById("subtractTitle").textContent = Number(state.remaining[activeChallenge.id]) + " " + activeChallenge.unit;
  document.getElementById("subtractPrompt").textContent = activeChallenge.prompt;
  document.getElementById("amount").value = "";
  subtractError.hidden = true;
  dialog.showModal();
  document.getElementById("amount").focus();
});

categoriesEl.addEventListener("click", (event) => {
  if (suppressClick) return;
  const button = event.target.closest("button");
  if (!button) return;
  scoreCategory = button.dataset.id;
  renderLeaderboard(state);
});

document.getElementById("cancelSubtract").addEventListener("click", () => dialog.close());

subtractForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  subtractError.hidden = true;
  const amount = document.getElementById("amount").value;
  const response = await fetch("/api/subtract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: session.name,
      code: session.code,
      challengeId: activeChallenge.id,
      amount
    })
  });
  const result = await response.json();
  if (!result.ok) {
    subtractError.hidden = false;
    subtractError.textContent = result.error || "Could not subtract that.";
    return;
  }
  state = result;
  dialog.close();
  render();
  const card = document.querySelector('.challenge[data-id="' + activeChallenge.id + '"]');
  if (card && !prefersReducedMotion()) {
    card.classList.add("pop");
    setTimeout(() => card.classList.remove("pop"), 300);
  }
});

stageEl.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  if (dialog.open) return;
  drag = {
    id: event.pointerId,
    startY: event.clientY,
    lastY: event.clientY,
    lastT: performance.now(),
    velocity: 0,
    origin: panelOffset(panelIndex),
    moved: false
  };
});

stageEl.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.abs(dy) < 10) return;
  if (!drag.moved) {
    drag.moved = true;
    stageEl.classList.add("dragging");
    stageEl.setPointerCapture(event.pointerId);
  }
  const now = performance.now();
  const dt = Math.max(1, now - drag.lastT);
  drag.velocity = (event.clientY - drag.lastY) / dt;
  drag.lastY = event.clientY;
  drag.lastT = now;

  let next = drag.origin + dy;
  const min = panelOffset(1);
  const max = 0;
  if (next > max) next = max + rubberband(next - max, window.innerHeight);
  if (next < min) next = min + rubberband(next - min, window.innerHeight);
  setTrackY(next, true);
});

function endDrag(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const moved = drag.moved;
  const dy = event.clientY - drag.startY;
  const velocity = drag.velocity;
  drag = null;
  stageEl.classList.remove("dragging");
  if (!moved) return;

  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 80);

  const projected = dy + velocity * 180;
  let next = panelIndex;
  if (projected < -48 || velocity < -0.45) next = 1;
  else if (projected > 48 || velocity > 0.45) next = 0;
  snapTo(next, prefersReducedMotion());
}

stageEl.addEventListener("pointerup", endDrag);
stageEl.addEventListener("pointercancel", endDrag);

stageEl.addEventListener("wheel", (event) => {
  if (dialog.open) return;
  event.preventDefault();
  const now = performance.now();
  if (now < wheelLock) return;
  if (Math.abs(event.deltaY) < 18) return;
  wheelLock = now + 480;
  snapTo(event.deltaY > 0 ? 1 : 0, prefersReducedMotion());
}, { passive: false });

window.addEventListener("keydown", (event) => {
  if (dialog.open) return;
  if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA")) return;
  if (event.key === "ArrowDown" || event.key === "PageDown") {
    event.preventDefault();
    snapTo(1, prefersReducedMotion());
  }
  if (event.key === "ArrowUp" || event.key === "PageUp") {
    event.preventDefault();
    snapTo(0, prefersReducedMotion());
  }
});

window.addEventListener("resize", () => snapTo(panelIndex, true));

loadWeekEnd().then(loadState);
snapTo(0, true);
setInterval(() => {
  if (state) weekTimerEl.textContent = formatDeadline(state.deadline);
}, 1000);
setInterval(loadState, 4000);
