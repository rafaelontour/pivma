/* eslint-disable @typescript-eslint/no-require-imports -- Node's built-in test runner loads this CommonJS test directly. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const test = require("node:test");
const ts = require("typescript");

const sourcePath = path.resolve(__dirname, "../types/ParticipacaoProcesso.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const compositionModule = new Module(sourcePath, module);
compositionModule.filename = sourcePath;
compositionModule.paths = Module._nodeModulePaths(path.dirname(sourcePath));
compositionModule._compile(compiled, sourcePath);

const {
  canMaintainCompletedProcessRole,
  isProcessAssignmentStageComplete,
} = compositionModule.exports;

const technicalRoles = [
  "sample_selection_group",
  "statistician",
  "collaborator",
  "adhoc_evaluator",
  "lead_laboratory",
  "participating_laboratory",
];

test("keeps completed technical roles editable for an authorized BraCVAM session", () => {
  for (const role of technicalRoles) {
    assert.equal(canMaintainCompletedProcessRole(role, "COMPLETED", true, false), true, role);
  }
});

test("does not reopen cancelled roles or completed technical roles without BraCVAM authorization", () => {
  assert.equal(canMaintainCompletedProcessRole("statistician", "CANCELLED", true, false), false);
  assert.equal(canMaintainCompletedProcessRole("statistician", "COMPLETED", false, true), false);
});

test("allows authorized maintenance of a completed group manager definition", () => {
  assert.equal(canMaintainCompletedProcessRole("group_manager", "COMPLETED", false, true), true);
});

test("shows a completed group manager role as pending when the last active participant is revoked", () => {
  assert.equal(isProcessAssignmentStageComplete("group_manager", "COMPLETED", true, false), true);
  assert.equal(isProcessAssignmentStageComplete("group_manager", "COMPLETED", false, false), false);
  assert.equal(isProcessAssignmentStageComplete("group_manager", "READY", true, false), false);
});

test("shows a revoked single technical role as needing definition while keeping maintenance available", () => {
  assert.equal(isProcessAssignmentStageComplete("statistician", "COMPLETED", false, false), false);
  assert.equal(canMaintainCompletedProcessRole("statistician", "COMPLETED", true, false), true);
});

test("requires an active participant and no pending invite for completed single-role stages", () => {
  assert.equal(isProcessAssignmentStageComplete("collaborator", "COMPLETED", true, false), true);
  assert.equal(isProcessAssignmentStageComplete("collaborator", "COMPLETED", true, true), false);
  assert.equal(isProcessAssignmentStageComplete("adhoc_evaluator", "COMPLETED", false, false), false);
});
