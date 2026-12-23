const { publicState, json } = require("../lib/horam");

module.exports = async function handler() {
  try {
    return json(200, await publicState());
  } catch (error) {
    return json(500, { ok: false, error: "Server error." });
  }
};
