const { importExport, json } = require("../lib/horam");

module.exports = async function handler(request) {
  try {
    const body = await request.json();
    const result = await importExport(body);
    return json(result.status, result.body);
  } catch (error) {
    return json(500, { ok: false, error: "Server error." });
  }
};
