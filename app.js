const loginEl = document.getElementById("login");
const sessionEl = document.getElementById("session");
const peopleEl = document.getElementById("people");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const challengesEl = document.getElementById("challenges");
const weekTimerEl = document.getElementById("weekTimer");
const overallEl = document.getElementById("overall");
const dialog = document.getElementById("subtractDialog");
const migrateDialog = document.getElementById("migrateDialog");
const subtractForm = document.getElementById("subtractForm");
const subtractError = document.getElementById("subtractError");
const migrateError = document.getElementById("migrateError");
const migrateOk = document.getElementById("migrateOk");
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
let weekEndIso = HORAM_DATA.weekEnd || null;
const hitJobs = new Map();

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function publicUsers() {
  return HORAM_DATA.users.map((user) => ({ name: user.name, photo: user.photo }));
}

function seedState() {
  return {
    deadline: { date: "", time: "", timeZone: "" },
    challenges: clone(HORAM_DATA.challenges),
    remaining: clone(HORAM_DATA.remaining),
    contributions: clone(HORAM_DATA.contributions),
    users: publicUsers()
  };
}

function leftoverProgress() {
  const saved = JSON.parse(localStorage.getItem("horamProgress") || "null");
  if (saved && saved.remaining && saved.contributions) return saved;
  return {
    remaining: clone(HORAM_DATA.remaining),
    contributions: clone(HORAM_DATA.contributions)
  };
}

function deviceId() {
  let id = localStorage.getItem("horamDeviceId");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("horamDeviceId", id);
  }
  return id;
}

function buildExport() {
  return {
    kind: "horam-progress-export",
    version: 1,
    exportId: crypto.randomUUID(),
    deviceId: deviceId(),
    exportedAt: new Date().toISOString(),
    loggedInAs: session ? session.name : null,
    progress: leftoverProgress()
  };
}

function applyState(next) {
  state = {
    ...seedState(),
    ...next,
    challenges: next.challenges || clone(HORAM_DATA.challenges),
    users: next.users || publicUsers()
  };
  if (next.weekEnd) weekEndIso = next.weekEnd;
}

function boardChanged(next) {
  if (!state) return true;
  return JSON.stringify(state.remaining) !== JSON.stringify(next.remaining)
    || JSON.stringify(state.contributions) !== JSON.stringify(next.contributions)
    || Boolean(state.migrationOpen) !== Boolean(next.migrationOpen);
}

function anyDialogOpen() {
  return dialog.open || migrateDialog.open;
}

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

function doneRatio(left, total) {
  return Math.max(0, Math.min(1, total ? (total - left) / total : 0));
}

function formatFigure(value) {
  const rounded = Math.round(Number(value) * 100) / 100;
  return String(rounded);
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
    const done = doneRatio(left, challenge.total);
    const cleared = left <= 0;
    return `<button type="button" class="challenge ${session ? "ready" : ""} ${cleared ? "clear" : ""}" data-id="${challenge.id}" aria-label="${challenge.name}, ${left} ${challenge.unit} left">
      <span class="figure">${left}</span>
      <span class="unit">${challenge.unit}</span>
      <span class="drain" aria-hidden="true"><span style="transform:scaleX(${done})"></span></span>
      ${cleared ? `<span class="stamp" aria-hidden="true">CLEAR</span>` : ""}
    </button>`;
  }).join("");
}

function categoryMark(challenge) {
  return CATEGORY_MARKS[challenge.id] || challenge.unit;
}

function rankedRows(data) {
  if (!data.challenges.some((challenge) => challenge.id === scoreCategory)) {
    scoreCategory = data.challenges[0] ? data.challenges[0].id : "run";
  }

  const ranked = data.users.map((user, index) => {
    const mine = (data.contributions && data.contributions[user.name]) || {};
    return {
      name: user.name,
      photo: user.photo,
      amount: Number(mine[scoreCategory] || 0),
      order: index
    };
  });
  const hasScores = ranked.some((row) => row.amount > 0);
  ranked.sort((a, b) => hasScores ? (b.amount - a.amount || a.order - b.order) : (a.order - b.order));
  return { ranked, hasScores };
}

function paintRank(li, row, index, top) {
  li.className = "rank " + (row.amount === top && top > 0 ? "lead" : "");
  li.dataset.name = row.name;
  const place = li.querySelector(".place");
  const score = li.querySelector(".score");
  if (place) place.textContent = String(index + 1);
  if (score) score.textContent = String(row.amount);
}

function renderLeaderboard(data) {
  const { ranked, hasScores } = rankedRows(data);

  categoriesEl.innerHTML = data.challenges.map((challenge) => {
    const selected = challenge.id === scoreCategory;
    return `<button type="button" role="tab" aria-selected="${selected}" data-id="${challenge.id}">${categoryMark(challenge)}</button>`;
  }).join("");
  const top = ranked[0] ? ranked[0].amount : 0;
  const previousTops = {};
  leaderboardEl.querySelectorAll(".rank").forEach((row) => {
    previousTops[row.dataset.name] = row.offsetTop;
    row.style.transition = "none";
    row.style.transform = "";
  });

  const existing = {};
  leaderboardEl.querySelectorAll(".rank").forEach((row) => {
    existing[row.dataset.name] = row;
  });

  ranked.forEach((row, index) => {
    let li = existing[row.name];
    if (!li) {
      li = document.createElement("li");
      li.innerHTML = `<span class="place"></span>${photoTag(row)}<span class="who-name">${row.name}</span><span class="score"></span>`;
    }
    paintRank(li, row, index, top);
    leaderboardEl.appendChild(li);
  });

  if (!hasScores || prefersReducedMotion()) return;

  ranked.forEach((row) => {
    const li = leaderboardEl.querySelector('.rank[data-name="' + row.name + '"]');
    if (!li || previousTops[row.name] == null) return;
    const delta = previousTops[row.name] - li.offsetTop;
    if (!delta) return;
    li.style.transition = "none";
    li.style.transform = "translateY(" + delta + "px)";
    li.getBoundingClientRect();
    li.style.transition = "transform 260ms var(--ease)";
    li.style.transform = "";
  });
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
  if (face.dataset.name !== session.name) {
    face.innerHTML = photoTag(session);
    face.dataset.name = session.name;
  }
}

function render() {
  if (!state) return;
  weekTimerEl.textContent = formatDeadline(state.deadline);
  overallEl.textContent = overallLeft(state) + "% remaining";
  if (!peopleEl.dataset.ready) {
    renderPeople(state.users);
    peopleEl.dataset.ready = "1";
  }
  cancelAllHits();
  renderChallenges(state);
  renderSession();
  renderLeaderboard(state);
}

async function loadState() {
  const response = await fetch("/api/state");
  const next = await response.json();
  const changed = boardChanged(next);
  applyState(next);
  if (session) {
    const match = state.users.find((user) => user.name === session.name);
    if (match) session.photo = match.photo;
  }
  if (changed) render();
}

function shake(input) {
  if (!input || prefersReducedMotion()) return;
  input.classList.remove("shake");
  void input.offsetWidth;
  input.classList.add("shake");
}

function cancelHit(id) {
  const job = hitJobs.get(id);
  if (!job) return;
  job.timers.forEach((timer) => clearTimeout(timer));
  if (job.frame) cancelAnimationFrame(job.frame);
  if (job.delta) job.delta.remove();
  hitJobs.delete(id);
}

function cancelAllHits() {
  [...hitJobs.keys()].forEach(cancelHit);
}

function playStageClear(card) {
  if (!card) return;
  card.classList.add("clear");
  if (!card.querySelector(".stamp")) {
    const stamp = document.createElement("span");
    stamp.className = "stamp";
    stamp.setAttribute("aria-hidden", "true");
    stamp.textContent = "CLEAR";
    card.appendChild(stamp);
  }
  if (prefersReducedMotion()) return;
  card.classList.remove("clearing");
  void card.offsetWidth;
  card.classList.add("clearing");
  const timer = setTimeout(() => card.classList.remove("clearing"), 1200);
  const job = hitJobs.get(card.dataset.id) || { timers: [] };
  job.timers.push(timer);
  hitJobs.set(card.dataset.id, job);
}

function playScoreHit(card, from, to, amount) {
  if (!card) return;
  const id = card.dataset.id;
  cancelHit(id);
  const challenge = state.challenges.find((item) => item.id === id);
  const figure = card.querySelector(".figure");
  const fill = card.querySelector(".drain span");
  const fromFill = doneRatio(from, challenge.total);
  const toFill = doneRatio(to, challenge.total);

  const finish = () => {
    figure.textContent = formatFigure(to);
    fill.style.transform = "scaleX(" + toFill + ")";
    fill.classList.remove("filling");
    card.classList.remove("hitting");
    if (to <= 0) playStageClear(card);
  };

  if (prefersReducedMotion()) {
    finish();
    return;
  }

  card.classList.add("hitting");
  figure.textContent = formatFigure(from);
  fill.classList.remove("filling");
  fill.style.transform = "scaleX(" + fromFill + ")";

  const delta = document.createElement("span");
  delta.className = "delta";
  delta.setAttribute("aria-hidden", "true");
  delta.textContent = "-" + formatFigure(amount);
  card.appendChild(delta);

  const frame = requestAnimationFrame(() => {
    fill.classList.add("filling");
    fill.style.transform = "scaleX(" + toFill + ")";
  });

  const integerPath = Number.isInteger(from) && Number.isInteger(to);
  const steps = Math.min(8, Math.max(1, Math.ceil(Math.abs(from - to))));
  const duration = 450;
  const timers = [];
  for (let i = 1; i <= steps; i += 1) {
    timers.push(setTimeout(() => {
      if (i === steps) {
        figure.textContent = formatFigure(to);
        return;
      }
      const value = from + (to - from) * (i / steps);
      figure.textContent = formatFigure(integerPath ? Math.round(value) : value);
    }, Math.round((duration * i) / steps)));
  }
  timers.push(setTimeout(() => {
    delta.remove();
    finish();
  }, duration));

  hitJobs.set(id, { timers, frame, delta });
}

function playPlayerReady() {
  const face = document.getElementById("sessionFace");
  if (!face || prefersReducedMotion()) return;
  face.classList.remove("ready");
  void face.offsetWidth;
  face.classList.add("ready");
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

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loginError.hidden = true;
  const codeInput = document.getElementById("code");
  const code = codeInput.value.trim();
  const user = HORAM_DATA.users.find((item) => item.name === picked && String(item.code) === String(code));
  if (!user) {
    loginError.hidden = false;
    loginError.textContent = "Wrong code. Try again.";
    shake(codeInput);
    return;
  }
  session = { name: user.name, code, photo: user.photo };
  localStorage.setItem("horamUser", JSON.stringify(session));
  render();
  playPlayerReady();
});

document.getElementById("logout").addEventListener("click", () => {
  session = null;
  localStorage.removeItem("horamUser");
  const face = document.getElementById("sessionFace");
  face.dataset.name = "";
  face.classList.remove("ready");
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
  setSubtractSaving(false);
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

let subtractSaving = false;

function setSubtractSaving(saving) {
  subtractSaving = saving;
  const dropButton = subtractForm.querySelector('button[type="submit"]');
  dropButton.disabled = saving;
  document.getElementById("amount").disabled = saving;
}

subtractForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (subtractSaving) return;
  subtractError.hidden = true;
  const amountInput = document.getElementById("amount");
  const amount = Number(amountInput.value);
  const left = Number(state.remaining[activeChallenge.id]);
  if (!Number.isFinite(amount) || amount <= 0) {
    subtractError.hidden = false;
    subtractError.textContent = "Enter how many you did.";
    shake(amountInput);
    return;
  }
  if (amount > left) {
    subtractError.hidden = false;
    subtractError.textContent = "That is more than what is left.";
    shake(amountInput);
    return;
  }
  const from = left;
  setSubtractSaving(true);
  try {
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
      shake(amountInput);
      return;
    }
    applyState(result);
    const to = Number(state.remaining[activeChallenge.id]);
    dialog.close();
    render();
    const card = document.querySelector('.challenge[data-id="' + activeChallenge.id + '"]');
    playScoreHit(card, from, to, amount);
  } catch (error) {
    subtractError.hidden = false;
    subtractError.textContent = "Could not subtract that.";
    shake(amountInput);
  } finally {
    setSubtractSaving(false);
  }
});

function showMigrateMessage(errorText, okText) {
  migrateError.hidden = !errorText;
  migrateError.textContent = errorText || "";
  migrateOk.hidden = !okText;
  migrateOk.textContent = okText || "";
}

document.getElementById("openMigrate").addEventListener("click", () => {
  showMigrateMessage("", "");
  document.getElementById("importCode").value = "";
  document.getElementById("closeMigration").hidden = !state.migrationOpen;
  document.getElementById("importExport").hidden = !state.migrationOpen;
  document.getElementById("importCode").hidden = !state.migrationOpen;
  migrateDialog.showModal();
});

document.getElementById("cancelMigrate").addEventListener("click", () => migrateDialog.close());

document.getElementById("downloadExport").addEventListener("click", () => {
  const payload = buildExport();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const stamp = payload.exportedAt.slice(0, 10);
  link.href = URL.createObjectURL(blob);
  link.download = "horam-progress-" + (session ? session.name : "browser") + "-" + stamp + ".json";
  link.click();
  URL.revokeObjectURL(link.href);
  showMigrateMessage("", "Exported. Anything not exported is lost.");
});

document.getElementById("copyExport").addEventListener("click", async () => {
  const payload = buildExport();
  await navigator.clipboard.writeText(JSON.stringify(payload));
  showMigrateMessage("", "Copied. Anything not exported is lost.");
});

document.getElementById("importExport").addEventListener("click", async () => {
  showMigrateMessage("", "");
  let payload;
  try {
    payload = JSON.parse(document.getElementById("importCode").value);
  } catch (error) {
    showMigrateMessage("Paste a valid export code.", "");
    return;
  }
  const response = await fetch("/api/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: session.name,
      code: session.code,
      export: payload
    })
  });
  const result = await response.json();
  if (!result.ok) {
    showMigrateMessage(result.error || "Could not import that.", "");
    return;
  }
  applyState(result);
  render();
  showMigrateMessage("", "Imported.");
});

document.getElementById("closeMigration").addEventListener("click", async () => {
  const response = await fetch("/api/migration/close", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: session.name, code: session.code })
  });
  const result = await response.json();
  if (!result.ok) {
    showMigrateMessage(result.error || "Could not finish import.", "");
    return;
  }
  applyState(result);
  render();
  showMigrateMessage("", "Import closed.");
});

stageEl.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  if (anyDialogOpen()) return;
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
  if (anyDialogOpen()) return;
  event.preventDefault();
  const now = performance.now();
  if (now < wheelLock) return;
  if (Math.abs(event.deltaY) < 18) return;
  wheelLock = now + 480;
  snapTo(event.deltaY > 0 ? 1 : 0, prefersReducedMotion());
}, { passive: false });

window.addEventListener("keydown", (event) => {
  if (anyDialogOpen()) return;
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

loadState();
snapTo(0, true);
setInterval(() => {
  if (state) weekTimerEl.textContent = formatDeadline(state.deadline);
}, 1000);
setInterval(() => {
  loadState().catch(() => {});
}, 4000);
