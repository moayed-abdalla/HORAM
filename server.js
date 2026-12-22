const http = require("http");
const fs = require("fs");
const path = require("path");
const { publicState, loginUser, subtractAmount, ensureFileState } = require("./lib/horam");

const root = __dirname;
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
      return send(res, 200, await publicState());
    }

    if (req.method === "POST" && req.url.startsWith("/api/login")) {
      const body = await readBody(req);
      const user = await loginUser(body.name, body.code);
      if (!user) return send(res, 401, { ok: false });
      return send(res, 200, user);
    }

    if (req.method === "POST" && req.url.startsWith("/api/subtract")) {
      const body = await readBody(req);
      const result = await subtractAmount(body);
      return send(res, result.status, result.body);
    }

    if (req.method !== "GET") return send(res, 405, { ok: false });

    const file = safeFile(req.url);
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      return send(res, 404, "Not found", "text/plain; charset=utf-8");
    }
    if (path.basename(file) === "users.json") {
      return send(res, 404, "Not found", "text/plain; charset=utf-8");
    }
    const ext = path.extname(file).toLowerCase();
    send(res, 200, fs.readFileSync(file), mime[ext] || "application/octet-stream");
  } catch (error) {
    send(res, 500, { ok: false, error: "Server error." });
  }
});

ensureFileState();
server.listen(port, () => {
  console.log("H.O.R.A.M. running at http://localhost:" + port);
});
