const assert = require("assert");

global.window = global;
require("../assets/catalog-model.js");

const sources = [
  {id: "module", status: "listed", verification_status: "verified", stars: 10, pushed_at: "2026-01-01T00:00:00Z", sort_weight: 1, subscription_urls: [], download_urls: [{url: "https://example.test/dl.zip"}]},
  {id: "older", status: "listed", verification_status: "verified", stars: 20, pushed_at: "2026-12-01T00:00:00Z", sort_weight: 1, subscription_urls: [{url: "https://example.test/older"}], download_urls: []},
  {id: "newer", status: "listed", verification_status: "verified", stars: 20, pushed_at: "2026-12-20T00:00:00Z", sort_weight: 1, subscription_urls: [{url: "https://example.test/newer"}], download_urls: []},
  {id: "pending", status: "needs_review", verification_status: "needs_review", stars: 99, pushed_at: "2026-12-20T00:00:00Z", sort_weight: 1, subscription_urls: [{url: "https://example.test/pending"}], download_urls: []}
];
const states = [
  {id: "module", checks: [{url: "https://example.test/dl.zip", ok: true}]},
  {id: "older", checks: [{url: "https://example.test/older", ok: true}]},
  {id: "newer", checks: [{url: "https://example.test/newer", ok: false}]},
  {id: "pending", repo_metadata: {ok: true, stars: 120, pushed_at: "2026-12-24T00:00:00Z"}, checks: [{url: "https://example.test/pending", ok: true}]}
];

const ranks = ABH.rankCatalog(sources, states);
assert.deepStrictEqual(
  [...ranks.entries()].sort((a, b) => a[1].rank - b[1].rank).map(item => item[0]),
  ["pending", "newer", "older", "module"]
);
assert.strictEqual(ranks.get("pending").stars, 120);
assert.strictEqual(ABH.isUsable(sources[3]), false);
assert.strictEqual(ABH.health(sources[0], states[0]).key, "ok");
assert.strictEqual(ABH.health(sources[2], states[2]).key, "bad");
assert.strictEqual(ABH.health(sources[1], null).key, "unknown");
console.log("catalog-model tests OK");
