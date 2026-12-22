const { publicState, json } = require("../lib/horam");

async function GET() {
  try {
    return json(200, await publicState());
  } catch (error) {
    console.error(error);
    return json(500, { ok: false, error: "Server error." });
  }
}

module.exports = { GET };
