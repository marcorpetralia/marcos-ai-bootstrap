"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { materialize, CORE_FILES } = require("../src/lib/materialize");

const mkTmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "aib-test-"));

test("CORE_FILES maps the two shipped source-of-truth files", () => {
  const dests = CORE_FILES.map((f) => f.dest);
  assert.deepEqual(dests, [
    "MARCOS-AI-BOOTSTRAP.md",
    "HUMAN.md",
  ]);
});

test("dry-run reports expected files and writes nothing", () => {
  const dest = mkTmp();
  const { results } = materialize(["claude"], { destRoot: dest, dryRun: true });
  const rels = results.map((r) => r.relPath);
  for (const expected of [
    "MARCOS-AI-BOOTSTRAP.md",
    "HUMAN.md",
    ".claude/skills/planner/plan-template.md",
    "AGENTS.md",
    ".claude/skills/watch-ci/SKILL.md",
  ]) {
    assert.ok(rels.includes(expected), `missing ${expected}`);
  }
  assert.equal(fs.readdirSync(dest).length, 0, "dry-run must not write");
});

test("real run creates, re-run skips, --force overwrites", () => {
  const dest = mkTmp();
  const first = materialize(["claude"], { destRoot: dest });
  assert.ok(first.results.some((r) => r.status === "created"));
  const second = materialize(["claude"], { destRoot: dest });
  assert.ok(second.results.some((r) => r.status === "skipped-exists"));
  const forced = materialize(["claude"], { destRoot: dest, force: true });
  assert.ok(forced.results.some((r) => r.status === "overwritten"));
});

test("entry-point wiring is idempotent (AGENTS.md already-wired on re-run)", () => {
  const dest = mkTmp();
  materialize(["codex"], { destRoot: dest });
  const again = materialize(["codex"], { destRoot: dest });
  assert.ok(
    again.results.some(
      (r) => r.relPath === "AGENTS.md" && r.status === "already-wired"
    )
  );
});

test("--gitignore skips entry-point wiring and writes ignore patterns instead", () => {
  const dest = mkTmp();
  const { results } = materialize(["claude"], { destRoot: dest, gitignore: true });

  assert.ok(
    !results.some((r) => r.relPath === "AGENTS.md"),
    "AGENTS.md must not be created or amended"
  );
  assert.ok(!fs.existsSync(path.join(dest, "AGENTS.md")));
  assert.ok(!fs.existsSync(path.join(dest, "CLAUDE.md")));

  const gitignoreResult = results.find((r) => r.relPath === ".gitignore");
  assert.ok(gitignoreResult, ".gitignore result missing");
  assert.equal(gitignoreResult.status, "created");

  const contents = fs.readFileSync(path.join(dest, ".gitignore"), "utf8");
  for (const expected of [
    "MARCOS-AI-BOOTSTRAP.md",
    "HUMAN.md",
    ".claude/agents/",
    ".claude/skills/",
  ]) {
    assert.ok(contents.includes(expected), `.gitignore missing ${expected}`);
  }
});

test("--gitignore is idempotent and extends existing .gitignore on re-run with more tools", () => {
  const dest = mkTmp();
  materialize(["claude"], { destRoot: dest, gitignore: true });
  const second = materialize(["claude"], { destRoot: dest, gitignore: true });
  assert.ok(
    second.results.some(
      (r) => r.relPath === ".gitignore" && r.status === "already-wired"
    )
  );

  const third = materialize(["codex"], { destRoot: dest, gitignore: true });
  assert.ok(
    third.results.some((r) => r.relPath === ".gitignore" && r.status === "appended")
  );
  const contents = fs.readFileSync(path.join(dest, ".gitignore"), "utf8");
  assert.ok(contents.includes(".codex/agents/"));
  assert.equal(
    contents.split("# Marcos AI-Bootstrap (materialised files)").length - 1,
    1,
    "marker heading must not be duplicated"
  );
});

test("plan template ships inside each tool's planner skill folder, not a top-level documents/ dir", () => {
  const dest = mkTmp();
  materialize(["claude", "codex", "copilot"], { destRoot: dest });
  for (const rel of [
    ".claude/skills/planner/plan-template.md",
    ".agents/skills/planner/plan-template.md",
    ".github/skills/planner/plan-template.md",
  ]) {
    assert.ok(fs.existsSync(path.join(dest, rel)), `missing ${rel}`);
  }
  assert.ok(!fs.existsSync(path.join(dest, "documents")), "must not create documents/");
});

test("planner agents and skills reference no hardcoded plans path", () => {
  const dest = mkTmp();
  materialize(["claude", "codex", "copilot"], { destRoot: dest });
  const walk = (d) =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]
    );
  for (const f of walk(dest)) {
    const txt = fs.readFileSync(f, "utf8");
    assert.ok(!txt.includes("documents/plans"), `${f} hardcodes documents/plans`);
    assert.ok(!txt.includes("documents/templates"), `${f} references documents/templates`);
  }
});

test("pull-request skill derives conventions at runtime; initialize only does MCP wiring and model selection", () => {
  const dest = mkTmp();
  materialize(["claude"], { destRoot: dest });
  const pr = fs.readFileSync(path.join(dest, ".claude/skills/pull-request/SKILL.md"), "utf8");
  assert.ok(!pr.includes("CONVENTIONS:START"));
  assert.ok(pr.includes("Discover the conventions"));
  const init = fs.readFileSync(path.join(dest, ".claude/skills/initialize/SKILL.md"), "utf8");
  for (const gone of ["Documentation location", "CONVENTIONS", "Rules-file include"]) {
    assert.ok(!init.includes(gone), `initialize still mentions ${gone}`);
  }
  assert.ok(init.includes("Model selection"));
  assert.ok(init.includes("MCP server discovery"));
});

test("pr-review skill, template and reviewer agent ship for every tool", () => {
  const dest = mkTmp();
  materialize(["claude", "codex", "copilot"], { destRoot: dest });
  const cases = [
    { skills: ".claude/skills", agent: ".claude/agents/reviewer-claude.md", name: "reviewer-claude" },
    { skills: ".agents/skills", agent: ".codex/agents/reviewer-codex.toml", name: "reviewer-codex" },
    { skills: ".github/skills", agent: ".github/agents/reviewer-copilot.agent.md", name: "reviewer-copilot" },
  ];
  for (const c of cases) {
    const skill = fs.readFileSync(path.join(dest, c.skills, "pr-review/SKILL.md"), "utf8");
    assert.ok(skill.includes("Mandatory delegation contract"), `${c.skills} missing delegation contract`);
    assert.ok(skill.includes(c.name), `${c.skills} skill must name ${c.name}`);
    assert.ok(skill.includes("gh pr review"), `${c.skills} skill must offer to post the review`);
    assert.ok(/only after the user explicitly chooses/.test(skill), `${c.skills} must gate posting on user choice`);
    const tpl = fs.readFileSync(path.join(dest, c.skills, "pr-review/review-template.md"), "utf8");
    assert.ok(tpl.includes("Problem:") && tpl.includes("Resolution:"));
    const agent = fs.readFileSync(path.join(dest, c.agent), "utf8");
    assert.ok(agent.includes(`${c.skills}/pr-review/review-template.md`));
    assert.ok(agent.includes("multiple-choice"));
  }
  const claudeAgent = fs.readFileSync(path.join(dest, cases[0].agent), "utf8");
  assert.ok(claudeAgent.includes("model: claude-opus-5-5"));
});

test("planner ships outline + plan templates and a final plan-reviewer stage for every tool", () => {
  const dest = mkTmp();
  materialize(["claude", "codex", "copilot"], { destRoot: dest });
  const cases = [
    { skills: ".claude/skills", reviewer: ".claude/agents/plan-reviewer-claude.md", s: "claude" },
    { skills: ".agents/skills", reviewer: ".codex/agents/plan-reviewer-codex.toml", s: "codex" },
    { skills: ".github/skills", reviewer: ".github/agents/plan-reviewer-copilot.agent.md", s: "copilot" },
  ];
  for (const c of cases) {
    const outline = fs.readFileSync(path.join(dest, c.skills, "planner/outline-template.md"), "utf8");
    for (const k of ["Inputs:", "Outputs:", "Constraints:"]) assert.ok(outline.includes(k), `${c.skills} outline missing ${k}`);
    const skill = fs.readFileSync(path.join(dest, c.skills, "planner/SKILL.md"), "utf8");
    assert.ok(skill.includes(`plan-reviewer-${c.s}`), `${c.skills} planner skill must use plan-reviewer`);
    for (const v of ["CLEAN", "CRITICAL", "MINOR"]) assert.ok(skill.includes(v), `${c.skills} skill missing ${v}`);
    const reviewer = fs.readFileSync(path.join(dest, c.reviewer), "utf8");
    assert.ok(reviewer.includes("Read-only"));
    const discovery = fs.readdirSync(path.join(dest, path.dirname(c.reviewer))).find((f) => f.startsWith("planner-discovery"));
    const d = fs.readFileSync(path.join(dest, path.dirname(c.reviewer), discovery), "utf8");
    assert.ok(d.includes(`${c.skills}/planner/outline-template.md`));
  }
  assert.ok(fs.readFileSync(path.join(dest, cases[0].reviewer), "utf8").includes("model: claude-opus-5-5"));
});
