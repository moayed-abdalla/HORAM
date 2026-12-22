const { loginUser, json } = require("../lib/horam");

async function POST(request) {
  try {
    const body = await request.json();
    const user = await loginUser(body.name, body.code);
    if (!user) return json(401, { ok: false });
    return json(200, user);
  } catch (error) {
    console.error(error);
    return json(500, { ok: false, error: "Server error." });
  }
}

module.exports = { POST };
