const { closeMigration, sendNode, readJson } = require("../../lib/horam");

module.exports = async function handler(req, res) {
  try {
    const body = await readJson(req);
    const result = await closeMigration(body);
    sendNode(res, result.status, result.body);
  } catch (error) {
    sendNode(res, 500, { ok: false, error: "Server error." });
  }
};
