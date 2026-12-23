const LOCAL_DATA = require("../horam-data");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function githubConfig() {
  const token = process.env.GITHUB_TOKEN || process.env.HORAM_GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY || "moayed-abdalla/HORAM";
  const api = (process.env.GITHUB_API_URL || "https://api.github.com").replace(/\/$/, "");
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!token) throw new Error("GITHUB_TOKEN is not set.");
  return { token, repo, api, branch };
}

function contentsUrl() {
  const { api, repo, branch } = githubConfig();
  return api + "/repos/" + repo + "/contents/horam-data.js?ref=" + encodeURIComponent(branch);
}

function githubHeaders() {
  const { token } = githubConfig();
  return {
    Accept: "application/vnd.github+json",
    Authorization: "Bearer " + token,
    "User-Agent": "horam-challenge",
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

function encodeData(data) {
  const source = "const HORAM_DATA = " + JSON.stringify(data, null, 2) + ";\n\n"
    + "if (typeof window !== \"undefined\") window.HORAM_DATA = HORAM_DATA;\n"
    + "if (typeof module !== \"undefined\") module.exports = HORAM_DATA;\n";
  return Buffer.from(source, "utf8").toString("base64");
}

function decodeData(content) {
  const source = Buffer.from(String(content).replace(/\n/g, ""), "base64").toString("utf8");
  const module = { exports: {} };
  const load = new Function("module", source + "\nreturn module.exports;");
  return load(module);
}

function namesOf(data) {
  return data.users.map((user) => user.name);
}

function challengeIdsOf(data) {
  return data.challenges.map((challenge) => challenge.id);
}

function emptyContributions(data) {
  const contributions = {};
  for (const name of namesOf(data)) {
    contributions[name] = {};
    for (const id of challengeIdsOf(data)) contributions[name][id] = 0;
  }
  return contributions;
}

function normalizeData(data) {
  const next = clone(data);
  if (!next.remaining) {
    next.remaining = {};
    for (const challenge of next.challenges) next.remaining[challenge.id] = challenge.total;
  }
  const blanks = emptyContributions(next);
  next.contributions = next.contributions || {};
  for (const name of namesOf(next)) {
    next.contributions[name] = { ...blanks[name], ...(next.contributions[name] || {}) };
  }
  if (typeof next.migrationOpen !== "boolean") next.migrationOpen = true;
  if (!next.devices || typeof next.devices !== "object") next.devices = {};
  if (!Array.isArray(next.imports)) next.imports = [];
  if (!next.version) next.version = 1;
  return next;
}

function publicUsers(data) {
  return data.users.map((user) => ({ name: user.name, photo: user.photo }));
}

function publicStateFrom(data) {
  return {
    deadline: { date: "", time: "", timeZone: "" },
    weekEnd: data.weekEnd,
    challenges: clone(data.challenges),
    remaining: clone(data.remaining),
    contributions: clone(data.contributions),
    users: publicUsers(data),
    migrationOpen: Boolean(data.migrationOpen)
  };
}

function findUser(data, name, code) {
  return data.users.find((user) => user.name === name && String(user.code) === String(code));
}

function roundAmount(value) {
  return Math.round(Number(value) * 100) / 100;
}

function remainingFrom(data) {
  const remaining = {};
  for (const challenge of data.challenges) {
    let done = 0;
    for (const name of namesOf(data)) done += Number(data.contributions[name][challenge.id] || 0);
    remaining[challenge.id] = Math.max(0, roundAmount(challenge.total - done));
  }
  return remaining;
}

function maxDeviceContributions(data, current, incoming) {
  const next = emptyContributions(data);
  for (const name of namesOf(data)) {
    for (const id of challengeIdsOf(data)) {
      const left = Number((current && current[name] && current[name][id]) || 0);
      const right = Number((incoming && incoming[name] && incoming[name][id]) || 0);
      next[name][id] = Math.max(left, right);
    }
  }
  return next;
}

function sumDevices(data) {
  const contributions = emptyContributions(data);
  for (const device of Object.values(data.devices || {})) {
    for (const name of namesOf(data)) {
      for (const id of challengeIdsOf(data)) {
        contributions[name][id] = roundAmount(
          Number(contributions[name][id] || 0) + Number((device[name] && device[name][id]) || 0)
        );
      }
    }
  }
  return contributions;
}

function validExport(data, payload) {
  if (!payload || payload.kind !== "horam-progress-export" || Number(payload.version) !== 1) {
    return "That export code is not valid.";
  }
  if (!payload.exportId || !payload.deviceId) return "That export code is not valid.";
  const progress = payload.progress;
  if (!progress || !progress.contributions) return "That export code is not valid.";
  const names = namesOf(data);
  const ids = challengeIdsOf(data);
  for (const name of Object.keys(progress.contributions)) {
    if (!names.includes(name)) return "That export code is not valid.";
    for (const id of Object.keys(progress.contributions[name] || {})) {
      if (!ids.includes(id)) return "That export code is not valid.";
    }
  }
  return null;
}

async function readGithubFile() {
  const response = await fetch(contentsUrl(), { headers: githubHeaders() });
  if (response.status === 404) {
    return { sha: null, data: normalizeData(LOCAL_DATA) };
  }
  if (!response.ok) {
    throw new Error("Could not read horam-data.js from GitHub.");
  }
  const body = await response.json();
  return { sha: body.sha, data: normalizeData(decodeData(body.content)) };
}

async function writeGithubFile(data, sha) {
  const { branch } = githubConfig();
  const payload = {
    message: "Update shared challenge progress",
    content: encodeData(data),
    branch
  };
  if (sha) payload.sha = sha;
  const response = await fetch(contentsUrl().split("?")[0], {
    method: "PUT",
    headers: { ...githubHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (response.status === 409) return false;
  if (!response.ok) {
    throw new Error("Could not update horam-data.js on GitHub.");
  }
  return true;
}

let queue = Promise.resolve();

function withLock(fn) {
  const run = queue.then(fn, fn);
  queue = run.then(() => {}, () => {});
  return run;
}

async function mutate(update) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const current = await readGithubFile();
    const next = update(clone(current.data));
    if (next && next.error) return next;
    next.version = Number(current.data.version || 1) + 1;
    const saved = await writeGithubFile(next, current.sha);
    if (saved) return next;
  }
  return { error: { status: 409, body: { ok: false, error: "Try again." } } };
}

async function publicState() {
  const current = await readGithubFile();
  return publicStateFrom(current.data);
}

async function loginUser(name, code) {
  const current = await readGithubFile();
  const user = findUser(current.data, name, code);
  if (!user) return null;
  return { ok: true, name: user.name, photo: user.photo };
}

async function subtractAmount(body) {
  return withLock(async () => {
    const result = await mutate((data) => {
      const user = findUser(data, body && body.name, body && body.code);
      if (!user) return { error: { status: 401, body: { ok: false, error: "Log in again." } } };
      const amount = Number(body.amount);
      const challenge = data.challenges.find((item) => item.id === body.challengeId);
      if (!challenge) return { error: { status: 400, body: { ok: false, error: "Unknown challenge." } } };
      if (!Number.isFinite(amount) || amount <= 0) {
        return { error: { status: 400, body: { ok: false, error: "Enter how many you did." } } };
      }
      const left = Number(data.remaining[challenge.id]);
      if (amount > left) {
        return { error: { status: 400, body: { ok: false, error: "That is more than what is left." } } };
      }
      data.remaining[challenge.id] = roundAmount(left - amount);
      const previous = Number(data.contributions[user.name][challenge.id] || 0);
      data.contributions[user.name][challenge.id] = roundAmount(previous + amount);
      return data;
    });
    if (result.error) return result.error;
    return { status: 200, body: { ok: true, ...publicStateFrom(result) } };
  });
}

async function importExport(body) {
  return withLock(async () => {
    const result = await mutate((data) => {
      const user = findUser(data, body && body.name, body && body.code);
      if (!user) return { error: { status: 401, body: { ok: false, error: "Log in again." } } };
      const payload = body && body.export;
      const invalid = validExport(data, payload);
      if (invalid) return { error: { status: 400, body: { ok: false, error: invalid } } };
      if (!data.migrationOpen) {
        return { error: { status: 403, body: { ok: false, error: "Import is closed." } } };
      }
      if (!data.imports.some((item) => item.exportId === payload.exportId)) {
        data.devices[payload.deviceId] = maxDeviceContributions(
          data,
          data.devices[payload.deviceId],
          payload.progress.contributions
        );
        data.contributions = sumDevices(data);
        data.remaining = remainingFrom(data);
        data.imports.push({
          exportId: payload.exportId,
          deviceId: payload.deviceId,
          importedAt: new Date().toISOString(),
          importedBy: user.name
        });
      }
      return data;
    });
    if (result.error) return result.error;
    return { status: 200, body: { ok: true, ...publicStateFrom(result) } };
  });
}

async function closeMigration(body) {
  return withLock(async () => {
    const result = await mutate((data) => {
      const user = findUser(data, body && body.name, body && body.code);
      if (!user) return { error: { status: 401, body: { ok: false, error: "Log in again." } } };
      data.migrationOpen = false;
      return data;
    });
    if (result.error) return result.error;
    return { status: 200, body: { ok: true, ...publicStateFrom(result) } };
  });
}

function json(status, body) {
  return Response.json(body, { status });
}

function sendNode(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

async function readBody(req) {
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

async function readJson(req) {
  if (req.body != null && req.body !== "") {
    if (typeof req.body === "object") return req.body;
    if (typeof req.body === "string") return req.body ? JSON.parse(req.body) : {};
  }
  return readBody(req);
}

module.exports = {
  publicState,
  loginUser,
  subtractAmount,
  importExport,
  closeMigration,
  json,
  sendNode,
  readBody,
  readJson
};
