const assert = require("node:assert/strict");
const http = require("node:http");
const test = require("node:test");
const HORAM_DATA = require("../horam-data");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyContributions() {
  return {
    Hilal: { run: 0, books: 0, pushups: 0, plank: 0 },
    Omar: { run: 0, books: 0, pushups: 0, plank: 0 },
    Rami: { run: 0, books: 0, pushups: 0, plank: 0 },
    Ahmed: { run: 0, books: 0, pushups: 0, plank: 0 },
    Moayed: { run: 0, books: 0, pushups: 0, plank: 0 }
  };
}

function seedData() {
  const data = clone(HORAM_DATA);
  data.remaining = { run: 100, books: 5, pushups: 1000, plank: 60 };
  data.contributions = emptyContributions();
  data.migrationOpen = true;
  data.devices = {};
  data.imports = [];
  return data;
}

function encodeData(data) {
  const source = "const HORAM_DATA = " + JSON.stringify(data, null, 2) + ";\n\n"
    + "if (typeof window !== \"undefined\") window.HORAM_DATA = HORAM_DATA;\n"
    + "if (typeof module !== \"undefined\") module.exports = HORAM_DATA;\n";
  return Buffer.from(source, "utf8").toString("base64");
}

function decodeData(content) {
  const source = Buffer.from(content, "base64").toString("utf8");
  const module = { exports: {} };
  const load = new Function("module", source + "\nreturn module.exports;");
  return load(module);
}

function startGithubMock(options) {
  const state = {
    exists: options && options.exists === false ? false : true,
    sha: "sha-1",
    content: encodeData(seedData()),
    puts: []
  };

  const server = http.createServer((req, res) => {
    const url = req.url.split("?")[0];
    if (url !== "/repos/moayed-abdalla/HORAM/contents/horam-data.js") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "Not Found" }));
      return;
    }

    if (req.method === "GET") {
      if (!state.exists) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "Not Found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        sha: state.sha,
        content: state.content,
        encoding: "base64"
      }));
      return;
    }

    if (req.method === "PUT") {
      let body = "";
      req.on("data", (chunk) => { body += chunk; });
      req.on("end", () => {
        const payload = JSON.parse(body);
        state.puts.push(payload);
        if (state.exists && payload.sha !== state.sha) {
          res.writeHead(409, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: "sha mismatch" }));
          return;
        }
        if (!state.exists && payload.sha) {
          res.writeHead(422, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: "sha should be omitted" }));
          return;
        }
        state.exists = true;
        state.content = payload.content;
        state.sha = "sha-" + (state.puts.length + 1);
        res.writeHead(state.puts.length === 1 && !payload.sha ? 201 : 200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ content: { sha: state.sha } }));
      });
      return;
    }

    res.writeHead(405);
    res.end();
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        state,
        url: "http://127.0.0.1:" + port,
        close: () => new Promise((done) => server.close(done))
      });
    });
  });
}

async function withGithub(options, fn) {
  const mock = await startGithubMock(options);
  process.env.GITHUB_TOKEN = "test-token";
  process.env.GITHUB_REPOSITORY = "moayed-abdalla/HORAM";
  process.env.GITHUB_API_URL = mock.url;
  process.env.GITHUB_BRANCH = "main";
  try {
    await fn(mock);
  } finally {
    await mock.close();
  }
}

function loadLib() {
  const libPath = require.resolve("../lib/horam");
  delete require.cache[libPath];
  return require("../lib/horam");
}

function sampleExport(overrides) {
  return {
    kind: "horam-progress-export",
    version: 1,
    exportId: "export-1",
    deviceId: "device-a",
    exportedAt: "2026-12-23T09:40:00+03:00",
    loggedInAs: "Omar",
    progress: {
      remaining: { run: 95, books: 5, pushups: 1000, plank: 60 },
      contributions: {
        Hilal: { run: 0, books: 0, pushups: 0, plank: 0 },
        Omar: { run: 5, books: 0, pushups: 0, plank: 0 },
        Rami: { run: 0, books: 0, pushups: 0, plank: 0 },
        Ahmed: { run: 0, books: 0, pushups: 0, plank: 0 },
        Moayed: { run: 0, books: 0, pushups: 0, plank: 0 }
      }
    },
    ...overrides
  };
}

test("GET state starts with remaining 100, 5, 1000, and 60 and zero contributions", async () => {
  await withGithub({}, async () => {
    const { publicState } = loadLib();
    const state = await publicState();
    assert.deepEqual(state.remaining, { run: 100, books: 5, pushups: 1000, plank: 60 });
    assert.equal(state.contributions.Omar.run, 0);
    assert.deepEqual(state.users.map((user) => user.name), ["Hilal", "Omar", "Rami", "Ahmed", "Moayed"]);
    assert.equal(state.users[0].code, undefined);
  });
});

test("subtract of 1 from run leaves 99 and records Omar's contribution", async () => {
  await withGithub({}, async () => {
    const { subtractAmount, publicState } = loadLib();
    const result = await subtractAmount({ name: "Omar", code: "2222", challengeId: "run", amount: 1 });
    assert.equal(result.status, 200);
    assert.equal(result.body.ok, true);
    assert.equal(result.body.remaining.run, 99);
    assert.equal(result.body.contributions.Omar.run, 1);
    const state = await publicState();
    assert.equal(state.remaining.run, 99);
  });
});

test("subtract rejects a blank, zero, or larger-than-remaining amount", async () => {
  await withGithub({}, async () => {
    const { subtractAmount, publicState } = loadLib();
    const tooBig = await subtractAmount({ name: "Omar", code: "2222", challengeId: "run", amount: 101 });
    assert.equal(tooBig.status, 400);
    const zero = await subtractAmount({ name: "Omar", code: "2222", challengeId: "run", amount: 0 });
    assert.equal(zero.status, 400);
    const state = await publicState();
    assert.equal(state.remaining.run, 100);
  });
});

test("import merges two devices by summing each person's contributions and recomputes remaining", async () => {
  await withGithub({}, async () => {
    const { importExport, publicState } = loadLib();
    const phone = await importExport({
      name: "Omar",
      code: "2222",
      export: sampleExport()
    });
    assert.equal(phone.status, 200);
    const laptop = await importExport({
      name: "Omar",
      code: "2222",
      export: sampleExport({
        exportId: "export-2",
        deviceId: "device-b",
        progress: {
          remaining: { run: 97, books: 5, pushups: 1000, plank: 60 },
          contributions: {
            Hilal: { run: 0, books: 0, pushups: 0, plank: 0 },
            Omar: { run: 3, books: 0, pushups: 0, plank: 0 },
            Rami: { run: 0, books: 0, pushups: 0, plank: 0 },
            Ahmed: { run: 0, books: 0, pushups: 0, plank: 0 },
            Moayed: { run: 0, books: 0, pushups: 0, plank: 0 }
          }
        }
      })
    });
    assert.equal(laptop.status, 200);
    const state = await publicState();
    assert.equal(state.contributions.Omar.run, 8);
    assert.equal(state.remaining.run, 92);
  });
});

test("re-importing the same exportId does not double-count", async () => {
  await withGithub({}, async () => {
    const { importExport, publicState } = loadLib();
    await importExport({ name: "Omar", code: "2222", export: sampleExport() });
    const again = await importExport({ name: "Omar", code: "2222", export: sampleExport() });
    assert.equal(again.status, 200);
    const state = await publicState();
    assert.equal(state.contributions.Omar.run, 5);
    assert.equal(state.remaining.run, 95);
  });
});

test("the same device exported twice keeps the higher contribution", async () => {
  await withGithub({}, async () => {
    const { importExport, publicState } = loadLib();
    await importExport({ name: "Omar", code: "2222", export: sampleExport() });
    await importExport({
      name: "Omar",
      code: "2222",
      export: sampleExport({
        exportId: "export-later",
        progress: {
          remaining: { run: 90, books: 5, pushups: 1000, plank: 60 },
          contributions: {
            Hilal: { run: 0, books: 0, pushups: 0, plank: 0 },
            Omar: { run: 10, books: 0, pushups: 0, plank: 0 },
            Rami: { run: 0, books: 0, pushups: 0, plank: 0 },
            Ahmed: { run: 0, books: 0, pushups: 0, plank: 0 },
            Moayed: { run: 0, books: 0, pushups: 0, plank: 0 }
          }
        }
      })
    });
    const state = await publicState();
    assert.equal(state.contributions.Omar.run, 10);
    assert.equal(state.remaining.run, 90);
  });
});

test("import is rejected after migration is closed", async () => {
  await withGithub({}, async () => {
    const { closeMigration, importExport } = loadLib();
    const closed = await closeMigration({ name: "Moayed", code: "5555" });
    assert.equal(closed.status, 200);
    const result = await importExport({ name: "Omar", code: "2222", export: sampleExport() });
    assert.equal(result.status, 403);
  });
});

test("subtract commits updated remaining totals and contributions to horam-data.js with the current SHA", async () => {
  await withGithub({}, async (mock) => {
    const { subtractAmount } = loadLib();
    const result = await subtractAmount({ name: "Hilal", code: "1111", challengeId: "books", amount: 1 });
    assert.equal(result.status, 200);
    assert.equal(mock.state.puts.length, 1);
    assert.equal(mock.state.puts[0].sha, "sha-1");
    const saved = decodeData(mock.state.content);
    assert.equal(saved.remaining.books, 4);
    assert.equal(saved.contributions.Hilal.books, 1);
  });
});

test("first save creates horam-data.js when the GitHub file is missing", async () => {
  await withGithub({ exists: false }, async (mock) => {
    const { subtractAmount } = loadLib();
    const result = await subtractAmount({ name: "Hilal", code: "1111", challengeId: "books", amount: 1 });
    assert.equal(result.status, 200);
    assert.equal(mock.state.puts.length, 1);
    assert.equal(mock.state.puts[0].sha, undefined);
    const saved = decodeData(mock.state.content);
    assert.equal(saved.remaining.books, 4);
    assert.equal(saved.contributions.Hilal.books, 1);
  });
});
