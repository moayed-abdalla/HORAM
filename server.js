const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const usersPath = path.join(root, "data", "users.json");
const challengesPath = path.join(root, "data", "challenges.json");
const statePath = path.join(root, "data", "state.json");
const port = 3000;

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg"
};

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

function ensureState() {
  const challenges = loadChallenges();
  const users = loadUsers();
  if (!fs.existsSync(statePath)) {
    const remaining = {};
    for (const challenge of challenges.challenges) remaining[challenge.id] = challenge.total;
    writeJson(statePath, { remaining, contributions: emptyContributions(challenges.challenges, users) });
  }
  const state = readJson(statePath);
  if (!state.contributions) {
    state.contributions = emptyContributions(challenges.challenges, users);
    writeJson(statePath, state);
  }
  return state;
}

function publicState() {
  const challenges = loadChallenges();
  const state = ensureState();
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

function send(res, status, body, type) {
  res.writeHead(status, { "Content-Type": type || "application/json; charset=utf-8" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const relative = decoded === "/" ? "/index.html" : decoded;
  const file = path.normalize(path.join(root, relative));
  if (!file.startsWith(root)) return null;
  return file;
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url.startsWith("/api/state")) {
      return send(res, 200, publicState());
    }

    if (req.method === "POST" && req.url.startsWith("/api/login")) {
      const body = await readBody(req);
      const user = findUser(body.name, body.code);
      if (!user) return send(res, 401, { ok: false });
      return send(res, 200, { ok: true, name: user.name, photo: user.photo });
    }

    if (req.method === "POST" && req.url.startsWith("/api/subtract")) {
      const body = await readBody(req);
      const user = findUser(body.name, body.code);
      if (!user) return send(res, 401, { ok: false, error: "Log in again." });
      const amount = Number(body.amount);
      const challenges = loadChallenges();
      const challenge = challenges.challenges.find((item) => item.id === body.challengeId);
      if (!challenge) return send(res, 400, { ok: false, error: "Unknown challenge." });
      if (!Number.isFinite(amount) || amount <= 0) {
        return send(res, 400, { ok: false, error: "Enter how many you did." });
      }
      const state = ensureState();
      const left = Number(state.remaining[challenge.id]);
      if (amount > left) {
        return send(res, 400, { ok: false, error: "That is more than what is left." });
      }
      state.remaining[challenge.id] = Math.round((left - amount) * 100) / 100;
      if (!state.contributions[user.name]) state.contributions[user.name] = {};
      const previous = Number(state.contributions[user.name][challenge.id] || 0);
      state.contributions[user.name][challenge.id] = Math.round((previous + amount) * 100) / 100;
      writeJson(statePath, state);
      return send(res, 200, { ok: true, ...publicState() });
    }

    if (req.method !== "GET") return send(res, 405, { ok: false });

    const file = safeFile(req.url);
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      return send(res, 404, "Not found", "text/plain; charset=utf-8");
    }
    const ext = path.extname(file).toLowerCase();
    send(res, 200, fs.readFileSync(file), mime[ext] || "application/octet-stream");
  } catch (error) {
    send(res, 500, { ok: false, error: "Server error." });
  }
});

ensureState();
server.listen(port, () => {
  console.log("H.O.R.A.M. running at http://localhost:" + port);
});
