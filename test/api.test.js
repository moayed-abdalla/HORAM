const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const state = require("../api/state");
const login = require("../api/login");
const subtract = require("../api/subtract");

function tempState() {
  const file = path.join(os.tmpdir(), "horam-state-" + Date.now() + ".json");
  fs.copyFileSync(path.join(__dirname, "..", "data", "state.json"), file);
  process.env.HORAM_STATE_PATH = file;
  return file;
}

test("GET /api/state returns the four starting totals and hides codes", async () => {
  tempState();
  const response = await state.GET();
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.remaining, { run: 100, books: 5, pushups: 1000, plank: 60 });
  assert.equal(body.challenges.length, 4);
  assert.deepEqual(body.users.map((user) => user.name), ["Hilal", "Omar", "Rami", "Ahmed", "Moayed"]);
  assert.equal("code" in body.users[0], false);
});

test("POST /api/login accepts a matching code and rejects a wrong one", async () => {
  const good = await login.POST(new Request("http://localhost/api/login", {
    method: "POST",
    body: JSON.stringify({ name: "Moayed", code: "5555" })
  }));
  assert.deepEqual(await good.json(), { ok: true, name: "Moayed", photo: "images/avatars/moayed.jpeg" });

  const bad = await login.POST(new Request("http://localhost/api/login", {
    method: "POST",
    body: JSON.stringify({ name: "Moayed", code: "0000" })
  }));
  assert.equal(bad.status, 401);
  assert.equal((await bad.json()).ok, false);
});

test("POST /api/subtract lowers the shared total and rejects too much", async () => {
  const file = tempState();
  const ok = await subtract.POST(new Request("http://localhost/api/subtract", {
    method: "POST",
    body: JSON.stringify({ name: "Moayed", code: "5555", challengeId: "run", amount: 1 })
  }));
  const saved = await ok.json();
  assert.equal(ok.status, 200);
  assert.equal(saved.remaining.run, 99);
  assert.equal(saved.contributions.Moayed.run, 1);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).remaining.run, 99);

  const tooMuch = await subtract.POST(new Request("http://localhost/api/subtract", {
    method: "POST",
    body: JSON.stringify({ name: "Moayed", code: "5555", challengeId: "run", amount: 101 })
  }));
  assert.equal(tooMuch.status, 400);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).remaining.run, 99);
});
