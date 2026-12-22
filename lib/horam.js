const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const usersPath = path.join(root, "data", "users.json");
const challengesPath = path.join(root, "data", "challenges.json");

function statePath() {
  return process.env.HORAM_STATE_PATH || path.join(root, "data", "state.json");
}

function useBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function loadUsers() {
  return readJson(usersPath);
}

function loadChallenges() {
  return readJson(challengesPath);
}

function emptyContributions(challenges, users) {
  const contributions = {};
  for (const user of users) {
    contributions[user.name] = {};
    for (const challenge of challenges) contributions[user.name][challenge.id] = 0;
  }
  return contributions;
}

function seedState() {
  const challenges = loadChallenges();
  const users = loadUsers();
  const remaining = {};
  for (const challenge of challenges.challenges) remaining[challenge.id] = challenge.total;
  return { remaining, contributions: emptyContributions(challenges.challenges, users) };
}

function normalizeState(state) {
  const challenges = loadChallenges();
  const users = loadUsers();
  if (!state || !state.remaining) return seedState();
  if (!state.contributions) state.contributions = emptyContributions(challenges.challenges, users);
  return state;
}

function ensureFileState() {
  const file = statePath();
  if (fs.existsSync(file)) return normalizeState(readJson(file));
  const seeded = seedState();
  if (!process.env.VERCEL) writeJson(file, seeded);
  return seeded;
}

async function blobClient() {
  return import("@vercel/blob");
}

async function readBlobState() {
  const { get } = await blobClient();
  const result = await get("horam-state.json", { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return seedState();
  const text = await new Response(result.stream).text();
  return normalizeState(JSON.parse(text));
}

async function writeBlobState(state) {
  const { put } = await blobClient();
  await put("horam-state.json", JSON.stringify(state, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json"
  });
}

async function loadState() {
  if (useBlob()) return readBlobState();
  return ensureFileState();
}

async function saveState(state) {
  if (useBlob()) return writeBlobState(state);
  if (process.env.VERCEL) {
    throw new Error("Challenge storage is not configured.");
  }
  writeJson(statePath(), state);
}

async function publicState() {
  const challenges = loadChallenges();
  const state = await loadState();
  return {
    deadline: challenges.deadline || { date: "", time: "", timeZone: "" },
    challenges: challenges.challenges,
    remaining: state.remaining,
    contributions: state.contributions,
    users: loadUsers().map((user) => ({ name: user.name, photo: user.photo }))
  };
}

function findUser(name, code) {
  return loadUsers().find((user) => user.name === name && String(user.code) === String(code));
}

async function loginUser(name, code) {
  const user = findUser(name, code);
  if (!user) return null;
  return { ok: true, name: user.name, photo: user.photo };
}

async function subtractAmount(body) {
  const user = findUser(body.name, body.code);
  if (!user) return { status: 401, body: { ok: false, error: "Log in again." } };
  const amount = Number(body.amount);
  const challenges = loadChallenges();
  const challenge = challenges.challenges.find((item) => item.id === body.challengeId);
  if (!challenge) return { status: 400, body: { ok: false, error: "Unknown challenge." } };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { status: 400, body: { ok: false, error: "Enter how many you did." } };
  }
  const state = await loadState();
  const left = Number(state.remaining[challenge.id]);
  if (amount > left) {
    return { status: 400, body: { ok: false, error: "That is more than what is left." } };
  }
  state.remaining[challenge.id] = Math.round((left - amount) * 100) / 100;
  if (!state.contributions[user.name]) state.contributions[user.name] = {};
  const previous = Number(state.contributions[user.name][challenge.id] || 0);
  state.contributions[user.name][challenge.id] = Math.round((previous + amount) * 100) / 100;
  await saveState(state);
  return { status: 200, body: { ok: true, ...(await publicState()) } };
}

function json(status, body) {
  return Response.json(body, { status });
}

module.exports = {
  publicState,
  loginUser,
  subtractAmount,
  json,
  ensureFileState
};
