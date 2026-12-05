/* eslint-disable @typescript-eslint/no-require-imports -- Node's built-in test runner loads this CommonJS test directly. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const test = require("node:test");
const ts = require("typescript");

const sourcePath = path.resolve(__dirname, "../types/ProcessTimeline.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const timelineModule = new Module(sourcePath, module);
timelineModule.filename = sourcePath;
timelineModule.paths = Module._nodeModulePaths(path.dirname(sourcePath));
timelineModule._compile(compiled, sourcePath);
const { normalizeProcessTimeline, mergeProcessTimelineEvents, resolveProcessTimelinePage } = timelineModule.exports;

function event(id, occurredAt, extra = {}) {
  return { id, event_type: "future_event_code", occurred_at: occurredAt, context_data: null, ...extra };
}

function envelope(data, page = 1, totalItems = data.length) {
  return {
    data,
    pagination: { page, per_page: 20, total_items: totalItems, total_pages: Math.ceil(totalItems / 20), has_next: page < Math.ceil(totalItems / 20), has_prev: page > 1 },
    sort: { by: "occurred_at", order: "desc" },
  };
}

test("normalizes future event codes, dates, and only allowlisted context fields", () => {
  const result = normalizeProcessTimeline(envelope([event("event-1", "2026-11-24T14:00:00Z", {
    context_data: { run_number: 2, activity_key: "statistical_plan", email: "person@example.org", token: "secret", justification: "restricted" },
  })]), "process-1");
  assert.equal(result.process_id, "process-1");
  assert.equal(result.data[0].event_type, "future_event_code");
  assert.equal(result.data[0].occurred_at, "2026-11-24T14:00:00Z");
  assert.deepEqual(result.data[0].context_data, { run_number: 2, activity_key: "statistical_plan" });
});

test("rejects malformed timestamps, event records, and pagination envelopes", () => {
  assert.equal(normalizeProcessTimeline(envelope([event("event-1", "not-a-date")]), "process-1"), null);
  assert.equal(normalizeProcessTimeline(envelope([{ event_type: "created", occurred_at: "2026-11-24T14:00:00Z" }]), "process-1"), null);
  const invalidPagination = envelope([]);
  invalidPagination.pagination.page = 0;
  assert.equal(normalizeProcessTimeline(invalidPagination, "process-1"), null);
});

test("normalizes a paginated history with more than twenty events", () => {
  const firstPage = Array.from({ length: 20 }, (_, index) => event(`event-${index + 5}`, `2026-11-24T14:${String(59 - index).padStart(2, "0")}:00Z`));
  const result = normalizeProcessTimeline(envelope(firstPage, 1, 25), "process-1");
  assert.equal(result.data.length, 20);
  assert.equal(result.pagination.total_items, 25);
  assert.equal(result.pagination.has_next, true);
});

test("merges concurrent pages by ID and keeps the requested stable order", () => {
  const existing = [event("event-new", "2026-11-24T14:03:00Z"), event("event-old", "2026-11-24T14:01:00Z")];
  const incoming = [event("event-old", "2026-11-24T14:00:00Z", { event_type: "corrected_event_code" }), event("event-middle", "2026-11-24T14:02:00Z")];
  const merged = mergeProcessTimelineEvents(existing, incoming, "desc");
  assert.deepEqual(merged.map((item) => item.id), ["event-new", "event-middle", "event-old"]);
  assert.equal(merged.at(-1).event_type, "corrected_event_code");
  assert.equal(merged.length, 3);
});

test("keeps confirmed events after a later-page network failure", () => {
  const loaded = normalizeProcessTimeline(envelope([event("confirmed", "2026-11-24T14:00:00Z")]), "process-1");
  const ready = { kind: "ready", events: loaded.data, pagination: loaded.pagination, sort: loaded.sort };
  const result = resolveProcessTimelinePage(ready, null, "process-1", 2, "append", 503);
  assert.equal(result.kind, "error");
  assert.equal(result.page, 2);
  assert.deepEqual(result.events.map((item) => item.id), ["confirmed"]);
  assert.equal(result.accessLost, false);
});

test("reports revoked access without discarding already confirmed events", () => {
  const loaded = normalizeProcessTimeline(envelope([event("confirmed", "2026-11-24T14:00:00Z")]), "process-1");
  const ready = { kind: "ready", events: loaded.data, pagination: loaded.pagination, sort: loaded.sort };
  const result = resolveProcessTimelinePage(ready, null, "process-1", 2, "append", 403);
  assert.equal(result.kind, "error");
  assert.equal(result.accessLost, true);
  assert.deepEqual(result.events, loaded.data);
});

test("keeps prior events after a malformed page and reports initial failures separately", () => {
  const loaded = normalizeProcessTimeline(envelope([event("confirmed", "2026-11-24T14:00:00Z")]), "process-1");
  const ready = { kind: "ready", events: loaded.data, pagination: loaded.pagination, sort: loaded.sort };
  const malformed = resolveProcessTimelinePage(ready, envelope([event("bad-date", "invalid")]), "process-1", 2, "append", 200);
  assert.equal(malformed.kind, "error");
  assert.deepEqual(malformed.events.map((item) => item.id), ["confirmed"]);
  const initial = resolveProcessTimelinePage({ kind: "closed", events: [], pagination: null, sort: null }, null, "process-1", 1, "replace");
  assert.equal(initial.kind, "error");
  assert.equal(initial.page, 1);
  assert.equal(initial.events.length, 0);
});
