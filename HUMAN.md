# Human Guide

A quick reference for working with the AI agent network in this repository.

## First-time setup

Fastest path — use the `marcos-ai-bootstrap` CLI (no AI turn required, works in any repo, any OS):

```powershell
npx marcos-ai-bootstrap --copilot   # or --claude, --codex, or --all
```

This instantly writes `MARCOS-AI-BOOTSTRAP.md`, `HUMAN.md`, an `@MARCOS-AI-BOOTSTRAP.md` include in
your tool's instruction file, and the fully materialised agent/skill
files for the tool(s) you chose into the current directory. That's it — the agents and
skills are ready to use immediately. See the root `README.md` for all flags (`--force`,
`--dry-run`, `--dest`).

Once the files are written:

1. Confirm `MARCOS-AI-BOOTSTRAP.md`, `HUMAN.md`, and your tool's agent/skill files are present in the repo.
2. Switch to your most capable model at medium effort using **`/model`** (e.g. an Opus-class model, as an interchangeable example — not a requirement)
3. Run the **`/initialize`** skill once to discover and wire MCP servers and choose the model for each agent tier.
4. **`/clear`** — Clear the context window.
5. use **`/model`** to switch your model to your most powerful model @ low effort (to save tokens)

## Basic workflow

1. **`/planner`** — Give a basic outline of what you want to build. The agent confirms where plans live, asks clarifying questions, and writes a short outline file (summary plus key elements with inputs, outputs and constraints) for you to approve. It then writes the execution plan (phases, agents, parallelism) for you to approve, and finally a high-powered reviewer makes one last check: it stops implementation only for critical issues and otherwise asks whether you want minor ones fixed.
2. **`/clear`** — Clear the context window.
3. **`/implement`** — Paste the path to the plan that was created, e.g. `<your-plans-dir>/20260101-plan.md`.
4. **`/pr-review`** — Review a PR (optionally pass a number or URL); answer any multiple-choice questions, then take the exported `pr-review-<number>.md` and choose whether to post it as a review on the PR.
5. **`/pull-request`** — Open a pull request; it works out your repo's branch/commit/PR rules from its docs and history each run (defaulting to Conventional Commits) so the release-please workflow can cut a release once merged.
6. **`/watch-ci`** — Paste the PR or GitHub Actions run. It watches the build to make sure everything passes, fixing bugs in real time if needed.
