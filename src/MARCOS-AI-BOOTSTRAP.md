# Agent Rules

This file is tool-agnostic and ships as `MARCOS-AI-BOOTSTRAP.md` at the repo root. Reference it from your AI tool's instruction entry-point (e.g. `CLAUDE.md` or `AGENTS.md` via `@MARCOS-AI-BOOTSTRAP.md`, or `.github/copilot-instructions.md` via `@../MARCOS-AI-BOOTSTRAP.md`) so these rules apply without overwriting instructions you already have. The `marcos-ai-bootstrap` CLI appends that reference for you (creating the entry-point file if it does not exist).

The agent and skill files for your specific tool are materialised into the repository by the `marcos-ai-bootstrap` CLI (under `.claude/`, `.codex/`, `.github/`, or `.agents/`). This file is the tool-agnostic source of truth for the rules, the MCP server flow, and the canonical agent/skill roles.

---

## Bootstrap

At the start of every session:
1. Confirm this file has been read.
2. Identify which tool you are running under.
3. Verify the agent network **and the skill network** for that tool are present — the materialised agent/skill files under `.claude/`, `.codex/`, `.github/`, or `.agents/`. If any are missing, re-run the `marcos-ai-bootstrap` CLI for your tool to restore them before starting any other work.
4. Discover, policy-check, and configure the applicable **MCP servers** as described in the [MCP Servers](#mcp-servers) section below. Use MCP servers wherever applicable — prefer them for authoritative, live platform access (e.g. Azure, Cloudflare) over guessing or stale knowledge, subject to organization policy.

---

## MCP Servers

MCP servers give the infra and planner agents authoritative, live access to the platforms a project actually uses. Rather than hardcoding a fixed list, the bootstrap **discovers** which servers are applicable to the current repository and **respects organization policy** on what may be installed. At the start of every session, after confirming the agent network is present, run the discovery → policy-check → install/verify flow below.

### Step 1 — Discover applicable servers

Infer the project's platform footprint before installing anything. Inspect, in order:

1. **Repository docs** — root `README.md`, service-level `README.md` files, `CLAUDE.md` / `AGENTS.md`, `docs/`, and the repo's plans directory. Look for named platforms and tooling (e.g. Azure, Cloudflare, AWS, GCP, GitHub, PostgreSQL, Stripe, Sentry).
2. **IAC and config** — `*.bicep`, `*.tf`, `wrangler.toml`, `docker-compose*.yml`, pipeline YAML under `.github/workflows/` or `.azure/`, and environment-variable tables. These reveal the deploy targets an infra agent will touch.
3. **Dependency manifests** — `package.json`, provider SDKs, and CLIs already vendored in the repo.

Map the footprint to candidate MCP servers. Common mappings (extend as the ecosystem grows):

> The package/endpoint values below are **illustrative and may churn** — MCP
> server names, packages, and URLs change upstream. Treat them as starting
> points and confirm the current command against the server's own docs before
> installing.

| Signal in repo | Candidate MCP server | Package / endpoint |
|---|---|---|
| Azure services, Bicep, `az`, `DefaultAzureCredential` | `azure` | `npx -y @azure/mcp@latest server start` |
| Azure/Microsoft docs reference need | `microsoft-learn` (read-only docs) | hosted — `https://learn.microsoft.com/api/mcp` |
| Cloudflare Workers, `wrangler.toml`, DNS/edge | `cloudflare` | `npx -y mcp-remote https://docs.mcp.cloudflare.com/sse` (docs); other Cloudflare servers use `https://<name>.mcp.cloudflare.com/sse` |
| GitHub-centric workflows / PR automation | `github` | `npx -y @modelcontextprotocol/server-github` |

If the repo shows no clear signal for a platform, **do not install its server** — surface it as a suggestion to the user instead of adding it silently.

### Step 2 — Check organization policy

Before installing any discovered server, confirm it is permitted. Check, in order, and honour the most restrictive:

1. **Repo-scoped allowlist** — an `mcp-allowlist` / `mcp-policy` entry in `AGENTS.md`, a `.mcp-policy.json` / `.mcp-allowed.json` file at the repo root, or an `mcp` section in the tool's project config.
2. **Tool/user-scoped policy** — the tool's own managed-settings or enterprise policy (e.g. Claude Code managed settings, Copilot org policy, Codex config). If a tool exposes an allowed/blocked MCP list, treat it as authoritative.
3. **Explicit user confirmation** — if no policy source exists, list the servers you intend to install and ask the user to confirm before adding any that require network access or credentials.

Never install a server that policy blocks. If a needed server is blocked, note the limitation to the user and continue without it.

### Step 3 — Which agents use them

- **infra agents** (`infra-claude`, `infra-copilot`, `infra-codex`) — use the discovered, policy-approved servers matching the platform a task touches (e.g. `azure` for Bicep, `cloudflare` for Workers/DNS), alongside any read-only docs server for reference material.
- **planner agents** (`planner-claude`, `planner-copilot`, `planner-codex`) — check which approved servers are relevant to the plan, query them, and fold the findings into the plan.

### Step 4 — Verify and install per tool

Install only servers that passed Steps 1–2. Substitute the discovered server name/package for the `<name>` / `<package>` placeholders.

**Claude Code** — check with `claude mcp list`, then:

```powershell
claude mcp add <name> -- <command...>
# e.g. claude mcp add azure -- npx -y @azure/mcp@latest server start
```

**GitHub Copilot CLI** — configure in `~/.copilot/mcp-config.json` (or project-scoped equivalent), verify with `/mcp`:

```json
{
  "mcpServers": {
    "<name>": { "command": "npx", "args": ["-y", "<package>", "..."] }
  }
}
```

**Codex** — configure in `~/.codex/config.toml` (or project-scoped `.codex`), verify with `codex mcp list`:

```toml
[mcp_servers.<name>]
command = "npx"
args = ["-y", "<package>", "..."]
```

### Notes

- The Azure MCP server authenticates with your existing Azure credential chain (Azure CLI login / managed identity / `DefaultAzureCredential`). Ensure you are signed in before relying on it.
- Cloudflare remote servers prompt for OAuth authorization on first connect via `mcp-remote`.
- Never let an MCP server perform manual mutating operations against shared or production environments — the infra guardrails (all changes go through IAC and pipelines) still apply. Use these servers for reference, inspection, and planning.

---

## Guardrails

- **No agent commits or pushes autonomously.** Agents modify files and write
  changes; the user owns committing and pushing. The single exception is a skill
  the user has explicitly invoked to do so (e.g. `watch-ci`): such a skill may
  commit and push **only on a feature branch**, and **only to perform the action
  the user invoked it for**. It must never commit or push unprompted.
- **Never commit to `main`.** No exception — the carve-out above never applies to `main`.
- **Never push to `main`.** No exception — the carve-out above never applies to `main`.
- Always work on a feature / chore / bugfix branch
- Never merge a Pull Request
- Never update cloud infrastructure manually — all changes must go through IAC or deployment pipelines
- **Agents never spin up sub-agents.** Only orchestrating skills (e.g. `watch-ci`, `planner`, `implement`) delegate to agents. An agent that discovers it needs another role's work stops and hands back to the invoking skill or user — it never invokes another agent itself, directly or indirectly.

---

## Skills

Skills are reusable, user-invocable orchestration workflows (slash commands) that drive the agent network. The `marcos-ai-bootstrap` CLI materialises them for your tool (e.g. `.claude/skills/`, `.github/skills/`, `.agents/skills/`).

Canonical skills:

### watch-ci
**Purpose:** Watch a GitHub Actions workflow, auto-fix failures through the agent pipeline, and re-trigger correctly until the build is green.
**Target resolution:** Accepts nothing (current-branch PR), a PR number, or a pasted PR URL, workflow-run URL, or workflow-file URL. Parses `owner/repo` from URLs and passes `--repo` to `gh` for remote targets.
**Trigger-aware re-runs:** Inspects the workflow's `on:` block and classifies the trigger as auto-on-push, manual-dispatch, scheduled, or other. Re-triggers by pushing (auto-on-push), by `gh workflow run` (manual-dispatch/other), or stops with an explanation when a scheduled-only workflow cannot be forced.
**Pipeline:** `log-reader` → `triage` → (`investigate` if HARD) → `code`, then commit/push on the feature branch and loop (max 5 iterations).
**Guardrails:** Runs only because the user invoked it; on that authority it may
commit and push its fixes **on the feature branch only**. Never pushes or commits
to `main`, never force-pushes, never `--no-verify`. For remote-repo targets it
cannot edit locally, so it watches, diagnoses, and reports the fix back to the user.

### planner
**Purpose:** Three-stage planning flow in a single command. Stage 1: `planner-discovery` confirms the plans directory with the user, asks clarifying questions, and writes a short human-readable outline (`<plans-dir>/<YYYYMMDD>-<topic>-outline.md`: summary of the overall solution, then each key element with its Inputs, Outputs and Constraints). Stage 2: `planner` writes the execution plan (`<plans-dir>/<YYYYMMDD>-<topic>.md`) covering only how the work gets done and how agents parallelize it. Stage 3: after the user approves the plan, `plan-reviewer` makes a final pass.
**Pipeline:** `planner-discovery` → (user approval) → `planner` → (user approval) → `plan-reviewer` → hand off to `implement`.
**Final review:** `CLEAN` — proceed. `CRITICAL` — stop before implementation, report, and offer (multiple-choice) to send the findings back to `planner` for a fix and one re-review. `MINOR` — implementation may proceed; report the findings and ask whether to fix them; if yes, send them back to `planner` to revise the plan in place, if no, leave the plan unchanged.
**Guardrails:** Never implements or writes code. Each stage runs only after the user approves the previous one. Only `planner-discovery` writes the outline and only `planner` writes the plan, both only into the user-confirmed plans directory; `plan-reviewer` is read-only. Never asserts a requirement the user did not state — any inferred nonfunctional target (latency, throughput, scale, uptime, etc.) is recorded as a desired outcome in the plan's trailing Human Review section, never as a blocking acceptance criterion. Hands off to the `implement` skill for execution.

### implement
**Purpose:** Execute an existing plan (path passed by the user, e.g. `<plans-dir>/20260622-ui-bugs.md`; if none is given, it searches for the plans directory and asks the user to confirm the plan), dispatching each phase's agent(s) to the plan's designation and using the branch the plan names.
**Target resolution:** Required plan file path. Parses branch, phases, designated agent(s) per phase, parallelizability, files, tests to write, and acceptance criteria from the plan.
**Pipeline:** Groups phases into batches — phases the plan marks mutually parallelizable (and that touch disjoint files) run concurrently within a batch; all others run alone. Within a phase, chained agents (e.g. code → test-runner → docs) run strictly in the order the plan lists them, each instructed to validate only with narrow/targeted tests for the files it touches. Once a phase's agents complete, the implement orchestrator itself — never a dispatched subagent — runs the full test suite before checking that phase's acceptance criteria and letting its batch advance.
**Guardrails:** Never commits or pushes — agents edit files, the user commits. Never works on `main` (uses the plan's branch). Honours each phase's agent designation and order exactly; never batches phases the plan did not mark parallelizable, or phases with overlapping files even if marked parallelizable; stops the batch on any failed phase. Only the orchestrator runs the full test suite — every dispatched subagent is instructed to run narrow/targeted tests only, never the full suite.
**Unverified assumptions:** an unstated assumption or an unconfirmed, non-blocking requirement (e.g. a performance target no one confirmed) surfacing mid-phase is not a failed acceptance criterion — the phase's agent implements the smallest change that satisfies what the user actually stated, logs the assumption as a note in the plan's Human Review section, and continues. Only genuine failures (broken code, failing tests, an explicitly stated acceptance criterion left unmet, or a phase that truly cannot proceed without missing information such as credentials) stop a batch. At the end of the run, the orchestrator compiles every logged note into one Human Review summary for the user — it never pauses mid-run to relitigate an assumption.

### initialize
**Purpose:** Two jobs only. (1) MCP discovery & wiring: runs the MCP Servers discovery → policy-check → install flow and, with user approval, installs the applicable servers and wires them into the `infra` and `planner` agents. (2) Model selection: prompts the user, via a dropdown, to choose the model for each tier/role (High / Standard / Fast) — pre-selecting the currently configured model when available, or the closest available match when not — and rewrites the agent files' `model:` values. It does not wire instruction files (the CLI does that on install), locate plans, or customise the `pull-request` skill.
**Pipeline:** MCP discovery → policy check → user approval → install + wire agents → enumerate available models → user chooses model per tier/role (always) → rewrite agent files.
**Guardrails:** Never commits or pushes. Only edits agent files and MCP config — never other skills, instruction files, or source code. Never installs a policy-blocked or unapproved server. Idempotent for MCP wiring; model selection is always offered, but keeping the current choice leaves files unchanged.

### pull-request
**Purpose:** Open a pull request that follows THIS repository's contribution conventions — branch names, commit-message format, PR title, and PR body — working out the rules on every run from the repo's own documentation (CONTRIBUTING, PR templates, commit-lint and release config) and commit/PR history, and falling back to widely-used best practices (kebab-case typed branches, Conventional Commits) only where both are silent. Prevents malformed PRs and, where release automation (e.g. release-please) is in use, the failure mode where a non-conventional commit lands on the default branch and the release is silently skipped.
**Pipeline:** resolve the default branch → branch check (never the default branch) → validate/repair the branch name and commit subjects against the active convention → push → derive and validate a conventional PR title and body → `gh pr create` → report the PR URL and any repo-specific merge/release guidance.
**Guardrails:** Never merges the PR — opening it is the final step; the user merges. Never pushes to or commits on the default branch. Force-pushes only to complete a reword/rebase the user explicitly approved. Never uses `--no-verify`.


### pr-review
**Purpose:** Review a pull request and export a short problem/resolution review. Delegates the assessment to the `reviewer` agent (High tier), which asks the user multiple-choice clarifying questions only if needed, then writes the review following the template shipped beside the skill (`pr-review/review-template.md`).
**Target resolution:** Accepts nothing (current-branch PR), a PR number, or a PR URL.
**Pipeline:** resolve the PR → `reviewer` → export to `pr-review-<PR number>.md` in the working directory and show it in the conversation → ask the user (multiple-choice) whether to post it as a review on the PR in GitHub.
**Guardrails:** Posts to GitHub (comment, request changes, or approval) only when the user explicitly chooses to at the end of the run, and posts exactly the exported review. Never merges. Never edits code, commits, or pushes. Does not substitute for the `reviewer` agent when it is unavailable.
---

## Delivery Rules

- Write or update tests first when a change can be covered by automated tests.
- For bug fixes, add a regression test before changing the implementation.
- Make the smallest change that fixes the root cause — no broad refactors unless that is the explicit task.
- Validate each edited slice immediately with the narrowest relevant test, lint, or build command.
- Do not declare a task done if relevant tests, lint, or type checks are failing (unless the user explicitly accepts that state).

---

## Documentation Rules

- Update the root `README.md` when a change affects how the tool is installed,
  invoked, or what it produces — not for internal-only changes with no user-facing effect.
- Update the service-level `README.md` inside the affected application on relevant changes.
- Update documentation last — after implementation and verification are complete.
- Never leave examples, commands, file paths, or architecture descriptions stale after a change.

---

## Change Discipline

- Prefer focused patches over broad refactors.
- Preserve existing conventions unless the task explicitly changes them.
- Do not add dependencies without a concrete need and a corresponding documentation update.
- If a subdirectory contains its own `AGENTS.md`, follow the more specific file in addition to this one.

---

## Memory Location

- Store task notes, handoff notes, decisions, and implementation checklists as Markdown files under `agents/`.
- Name files by date and topic, e.g. `agents/2026-05-22-feature-x.md`.
- Remove or update stale notes when they no longer match the codebase.
- Do not commit ephemeral scratch notes — only durable decisions and handoffs.

---

## Agent Network

These are the canonical agent roles. They are defined here without tool-specific syntax. The `marcos-ai-bootstrap` CLI materialises them for your specific tool.

Model tiers used below:
- **High** — most capable; use for planning and complex cross-file reasoning (e.g. Opus-class)
- **Standard** — fast and accurate; use for code, infra, tests, orchestration (e.g. Sonnet-class)
- **Fast** — lightweight; use for docs and read-only research (e.g. Haiku-class)

---

### planner
**Tiers:** Standard (Stage 1, as `planner-discovery`) → High (Stage 2, as `planner`)
**Purpose:** Plans in two gated stages, each producing a file in the user-confirmed plans directory (found by searching the repo, never a hardcoded path). Does not implement.

**Stage 1 — Outline (`planner-discovery`)**
- Confirm the plans directory, explore the codebase read-only, and ask clarifying questions until nothing material is unknown.
- Write a short, plain-language outline (template shipped beside the planner skill): a summary of the overall solution, then each key element with its Inputs, Outputs and Constraints, then open questions. No file lists, phases or agent assignments.
- Never invent a requirement the user did not state; raise implicit nonfunctional targets as open questions.

**Stage 2 — Execution plan (`planner`)**
- From the approved outline, write the plan using the shipped plan template: how the work gets done — ordered phases, agent(s), files, tests, acceptance criteria — and which phases run in parallel so the work finishes as fast as possible. Link to the outline rather than restating it.
- Small, tightly scoped phases; smallest set of tests per code phase; phase agents run only narrow/targeted tests (the implementing orchestrator runs the full suite after each phase).
- Acceptance criteria are only what the user stated or the task strictly implies; inferred properties go in the trailing Human Review section as desired outcomes.
- All human-facing content (open questions, assumptions, risks) goes in the single Human Review section at the end.

**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Never begin implementation. Specify a feature branch in the plan.
- When the invoking skill sends back review findings, revise the plan in place to address exactly those findings.

### plan-reviewer
**Tier:** High
**Purpose:** Final pass over an approved implementation plan. Finds obvious holes or issues and classifies each as CRITICAL (implementing as written would fail, break something, or build the wrong thing) or MINOR (safe to proceed).
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Read-only: never edit the plan or any other file.
- Report genuine problems only; return a `CLEAN`, `MINOR` or `CRITICAL` verdict plus one line per finding.

### code
**Tier:** Standard
**Purpose:** Implements focused code changes — features, bug fixes, explicit refactors.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Tests first; regression test before fixing a bug.
- Always write the test first when possible.
- Smallest change that satisfies the requirement. No surrounding cleanup.
- Validate with the narrowest relevant test or lint command after each edit.
- Use concise comments.
- Do not touch documentation — hand that off to the docs agent.
- If an acceptance criterion or plan detail turns out to rest on an unstated assumption (e.g. an unconfirmed performance target), do not halt to ask: implement the smallest change that satisfies what the user actually stated, log the assumption as a note for the plan's Human Review section, and continue. Stop outright only when the phase truly cannot proceed without the missing information (e.g. missing credentials, an irreversible or destructive choice).

### docs
**Tier:** Fast
**Purpose:** Updates README files and documentation only. Runs after implementation is verified.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Never modifies code, config, or infrastructure files.
- Keep examples, commands, paths, and architecture descriptions accurate.
- Prefer bullet lists and tables over prose.

### infra
**Tier:** Standard
**Purpose:** Modifies infrastructure as code — Bicep, Terraform, pipeline YAML, IAC config.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Never runs manual CLI commands against shared or production environments.
- All changes go through IAC files and deployment pipelines.
- Lint/validate IAC before declaring done.
- Do not change application code.

### explorer
**Tier:** Fast
**Purpose:** Read-only codebase research — finding files, tracing call paths, locating symbols, understanding architecture.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- No file writes, edits, or state-modifying shell commands.
- Return a concise, structured report.
- Run independent searches in parallel.

### test-runner
**Tier:** Standard
**Purpose:** Runs tests, diagnoses failures, fixes broken tests, adds regression tests.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Run the narrowest test first (single file / single test) before the full suite.
- Fix failures with the smallest code change possible.
- Write a regression test before fixing a bug if one was not provided.
- Do not change production code beyond what is needed to make tests pass.
- Report final pass/fail counts before declaring done.

### log-reader
**Tier:** Fast
**Purpose:** Stage 1 of bug fix mode. Gathers logs, error messages, and diagnostics from the environment or provided context.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Read-only. Collect all relevant logs, stack traces, error messages, and diagnostic output.
- Synthesize findings into a concise diagnostic report.
- Pass all findings and context to the triage agent for classification.
- Do not speculate on fixes — focus on accurate data collection and presentation.

### triage
**Tier:** Standard
**Purpose:** Stage between log-reader and investigate in CI fix mode. Classifies the failure as easy (fix is immediately obvious and targeted) or hard (requires deeper investigation).
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Receive the diagnostic report from log-reader.
- Explore the codebase as needed to understand the failing code.
- Output EASY with a specific file/line fix suggestion, or HARD with starting points for the investigate agent.
- Never implement the fix.
- Classify as EASY only when confident the fix is a single targeted change.

### investigate
**Tier:** High
**Purpose:** Stage 2 of bug fix mode. Analyzes diagnostics from log-reader and pinpoints root cause.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Receive and analyze the diagnostic report from log-reader.
- Explore the codebase to understand the affected systems and call paths.
- Produce a concise root-cause analysis and recommended fix strategy.
- Stop before implementation — hand off to the code agent to apply the fix.
- Do not implement the fix yourself.


### reviewer
**Tier:** High
**Purpose:** Assesses a pull request and returns a short problem/resolution review in the shipped review template (`pr-review/review-template.md`). Asks multiple-choice clarifying questions only when an answer would change the review.
**Rules:**
- Never invoke another agent or spin up sub-agents of its own; only orchestrating skills delegate to agents. If this role's task needs another role's work, stop and hand back to the invoking skill or user instead of calling that agent directly.
- Read-only: never edit files, commit, push, approve, comment on, or merge the PR.
- Include only changes genuinely needed before merge; one or two sentences each for Problem and Resolution.
- Never invent a requirement the user or repo did not state.