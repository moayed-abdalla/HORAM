const assert = require("node:assert/strict");
const test = require("node:test");
const data = require("../horam-data");

test("challenge data lives in the app and includes the five people and four challenges", () => {
  assert.deepEqual(data.users.map((user) => user.name), ["Hilal", "Omar", "Rami", "Ahmed", "Moayed"]);
  assert.deepEqual(data.challenges.map((challenge) => challenge.id), ["run", "books", "pushups", "plank"]);
  assert.deepEqual(data.remaining, { run: 100, books: 5, pushups: 1000, plank: 60 });
  assert.equal(data.weekEnd, "2026-12-29T00:00:00+03:00");
});
