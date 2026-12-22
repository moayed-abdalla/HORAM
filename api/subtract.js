const { subtractAmount, json } = require("../lib/horam");

async function POST(request) {
  try {
    const body = await request.json();
    const result = await subtractAmount(body);
    return json(result.status, result.body);
  } catch (error) {
    console.error(error);
    return json(500, { ok: false, error: "Server error." });
  }
}

module.exports = { POST };
