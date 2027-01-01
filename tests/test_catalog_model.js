const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const hubJs = fs.readFileSync(path.join(root, "assets/hub.js"), "utf8");
const sources = JSON.parse(fs.readFileSync(path.join(root, "data/sources.json"), "utf8"));
const byId = new Map(sources.map((s) => [s.id, s]));

assert.ok(hubJs.includes("SCENARIO_PRESETS"), "hub.js must define scenario presets");
assert.ok(hubJs.includes("buildExportText"), "hub.js must define multi-format config exporter");
assert.ok(hubJs.includes("MIRRORS"), "hub.js must support mirror switching");
assert.ok(hubJs.includes("FORMAT_COMPAT"), "hub.js must restrict export to compatible formats");
assert.ok(hubJs.includes("Array.isArray(s.notes)"), "hub.js must handle string and list notes");
assert.ok(hubJs.includes('s.status === "listed"'), "hub.js must gate entries by listed status");
assert.ok(hubJs.includes('data-act="download"'), "hub.js must expose module download actions");
assert.ok(hubJs.includes("refs\\/heads"), "hub.js jsDelivr transform must handle refs/heads URLs");
assert.ok(hubJs.includes('method: "HEAD"'), "hub.js latency test must use HEAD instead of downloading rule files");
assert.ok(sources.length >= 140, "expanded catalog must contain at least 140 entries");

const presetBlock = hubJs.match(/const SCENARIO_PRESETS = \[([\s\S]*?)\n  \];/);
assert.ok(presetBlock, "SCENARIO_PRESETS block must be parseable");
const presetIds = [...presetBlock[1].matchAll(/ids: \[([^\]]+)\]/g)].flatMap((m) =>
  [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1])
);
assert.ok(presetIds.length >= 12, "presets must reference curated entries");
for (const id of presetIds) {
  const source = byId.get(id);
  assert.ok(source, `preset references missing source ${id}`);
  assert.equal(source.status, "listed", `preset source ${id} must be listed`);
}

for (const source of sources) {
  if (source.resource_type === "module") {
    assert.ok(source.download_urls.length > 0 || source.status !== "listed", `${source.id} listed module needs a download`);
  }
  if (source.status === "listed" && source.resource_type === "subscription") {
    assert.ok(source.subscription_urls.length > 0, `${source.id} listed subscription needs URLs`);
  }
}

console.log(`AdBlock-Hub JS model checks passed (${sources.length} sources, ${presetIds.length} preset references).`);
