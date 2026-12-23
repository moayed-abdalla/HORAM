const { loginUser, sendNode, readJson } = require("../lib/horam");

module.exports = async function handler(req, res) {
  try {
    const body = await readJson(req);
    const user = await loginUser(body.name, body.code);
    if (!user) return sendNode(res, 401, { ok: false });
    sendNode(res, 200, user);
  } catch (error) {
    sendNode(res, 500, { ok: false, error: "Server error." });
  }
};
