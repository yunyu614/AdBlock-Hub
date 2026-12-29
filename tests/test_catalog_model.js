const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const hubJs = fs.readFileSync(path.join(root, "assets/hub.js"), "utf8");
const sources = JSON.parse(fs.readFileSync(path.join(root, "data/sources.json"), "utf8"));

assert.ok(hubJs.includes("SCENARIO_PRESETS"), "hub.js must define scenario presets");
assert.ok(hubJs.includes("buildExportText"), "hub.js must define multi-format config exporter");
assert.ok(hubJs.includes("MIRRORS"), "hub.js must support mirror switching");
assert.ok(sources.length >= 50, "curated sources must be non-empty");
console.log(`AdBlock-Hub V2 JS model checks passed (${sources.length} curated sources).`);
