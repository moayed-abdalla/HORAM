const { publicState, sendNode } = require("../lib/horam");

module.exports = async function handler(req, res) {
  try {
    sendNode(res, 200, await publicState());
  } catch (error) {
    sendNode(res, 500, { ok: false, error: "Server error." });
  }
};
